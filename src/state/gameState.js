/**
 * The central state machine.
 *
 * Every screen transition goes through `setState`, and every screen reacts to
 * the 'state' event - nothing is allowed to flip screens by poking a boolean
 * somewhere. GameState also owns match/round orchestration (roster, scores,
 * round lifecycle) and steps the simulation; rendering reads from it but never
 * writes to it, which keeps the door open for a networked front-end later.
 */
(function (CF) {
  'use strict';

  const S = CF.STATES = {
    MENU:       'menu',
    SETTINGS:   'settings',
    HOWTO:      'howto',
    SOLO_SETUP: 'soloSetup',
    LOBBY:      'lobby',
    COUNTDOWN:  'countdown',
    PLAYING:    'playing',
    PAUSED:     'paused',
    ROUND_END:  'roundEnd',
    MATCH_END:  'matchEnd'
  };

  const ROUND_END_PAUSE = 2.4; // seconds of scoreboard before the next countdown

  CF.GameState = class GameState extends CF.util.Emitter {
    constructor(renderer) {
      super();
      this.renderer = renderer;
      this.state = S.MENU;
      this.prevState = null;
      this.curves = [];
      this.curvesById = {};
      this.powerups = null;
      this.settings = CF.settings;
      this.roundNumber = 0;
      this.targetScore = 10;
      this.history = [];        // [{ round, winnerName, winnerColor }]
      this.countdown = 0;
      this.roundEndTimer = 0;
      this.matchMode = 'solo';
      this._newSegments = [];
    }

    // --- screen transitions ----------------------------------------------

    setState(next, data) {
      if (this.state === next) return;
      this.prevState = this.state;
      this.state = next;
      this.emit('state', { state: next, prev: this.prevState, data: data || null });
    }

    isSimulating() { return this.state === S.PLAYING; }

    // --- match lifecycle ---------------------------------------------------

    /**
     * roster: [{ name, color, type:'human'|'bot', difficulty, keys:{left,right} }]
     */
    startMatch(roster, mode) {
      this.matchMode = mode || 'solo';
      this.roster = roster;   // kept so Rematch can rebuild the same line-up
      this.settings = CF.settings;
      this.roundNumber = 0;
      this.history = [];
      this.curves = roster.map((r, i) => new CF.Curve({
        id: 'c' + i,
        name: r.name || ('Player ' + (i + 1)),
        color: r.color,
        isBot: r.type === 'bot',
        difficulty: r.difficulty,
        keys: r.keys || { left: null, right: null }
      }));
      this.curvesById = {};
      this.curves.forEach(c => { this.curvesById[c.id] = c; });
      this.targetScore = CF.targetScoreFor(this.settings, this.curves.length);
      this.emit('matchStart', this);
      this.beginRound();
    }

    beginRound() {
      const dims = CF.arenaDimensions(this.settings);
      this.arena = new CF.Arena(dims.w, dims.h, {
        wrap: this.settings.wrap,
        shape: this.settings.arenaShape
      });
      this.baseWrap = this.settings.wrap; // powerups may flip this temporarily
      this.grid = new CF.SpatialGrid(dims.w, dims.h);
      this.roundNumber++;

      this.curves.forEach(c => {
        c.resetForRound();
        c.spawn(this.arena, this.settings);
      });
      this._placeSpawns();

      if (CF.PowerupManager) {
        this.powerups = this.powerups || new CF.PowerupManager(this);
        this.powerups.reset();
      }
      if (CF.Bot) this.curves.forEach(c => { if (c.isBot) CF.Bot.attach(c); });

      this.renderer.setArena(this.arena);
      this.renderer.particles.length = 0;
      this.countdown = this.settings.countdownSeconds + 0.9; // includes the "Go!" beat
      this.emit('roundStart', this);
      this.setState(S.COUNTDOWN);
    }

    /**
     * Deal spawn points around a jittered ring, each curve facing roughly
     * tangentially. Purely random spawns look fine but play badly: headings
     * that all point at the middle send everyone into a pile-up in the first
     * two seconds, which is a miserable way to lose a round.
     */
    _placeSpawns() {
      const a = this.arena;
      const n = this.curves.length;
      const maxR = (a.shape === 'circle' ? a.radius : Math.min(a.width, a.height) / 2) * 0.62;
      const offset = Math.random() * Math.PI * 2;

      CF.util.shuffle(this.curves.slice()).forEach((c, i) => {
        const angle = offset + (i / n) * Math.PI * 2 + CF.util.rand(-0.18, 0.18);
        const r = maxR * CF.util.rand(0.7, 1);
        c.x = a.cx + Math.cos(angle) * r;
        c.y = a.cy + Math.sin(angle) * r;
        // Tangential heading (either way round the ring) keeps curves circling
        // the arena rather than converging on its centre.
        const spin = Math.random() < 0.5 ? 1 : -1;
        c.heading = angle + spin * Math.PI / 2 + CF.util.rand(-0.35, 0.35);
      });
    }

    // --- per-frame ---------------------------------------------------------

    update(dt) {
      switch (this.state) {
        case S.COUNTDOWN:
          this.countdown -= dt;
          if (this.countdown <= 0) this.setState(S.PLAYING);
          break;
        case S.PLAYING:
          this._stepRound(dt);
          break;
        case S.ROUND_END:
          this.roundEndTimer -= dt;
          if (this.roundEndTimer <= 0) this._afterRoundEnd();
          break;
      }
    }

    _stepRound(dt) {
      const ctx = {
        arena: this.arena,
        grid: this.grid,
        settings: this.settings,
        newSegments: this._newSegments
      };

      if (CF.Bot) {
        this.curves.forEach(c => { if (c.isBot && c.alive) CF.Bot.think(c, this, dt); });
      }
      if (this.powerups) this.powerups.update(dt);
      this._expireEffects();

      const wasAlive = [];
      for (let i = 0; i < this.curves.length; i++) {
        const c = this.curves[i];
        if (c.alive) wasAlive.push(c);
        c.step(dt, ctx);
      }
      if (this.powerups) this.powerups.checkPickups();

      const justDied = wasAlive.filter(c => !c.alive);
      if (justDied.length) this._handleDeaths(justDied);

      // A solo practice match (one curve) only ends when that curve dies.
      const endAt = this.curves.length > 1 ? 1 : 0;
      const alive = this.curves.filter(c => c.alive);
      if (alive.length <= endAt && this.state === S.PLAYING) this._endRound(alive[0] || null);
    }

    /**
     * Rebuild the collision grid from scratch. Only needed when trail history is
     * *removed* (the "clear own trail" power-up) - normal play only appends.
     */
    rebuildGrid() {
      this.grid.clear();
      this.curves.forEach(c => {
        for (let i = 0; i < c.segments.length; i++) this.grid.insert(c.segments[i]);
      });
    }

    /** Drain the segments produced since the last frame, for incremental drawing. */
    takeNewSegments() {
      const segs = this._newSegments;
      this._newSegments = [];
      return segs;
    }

    _handleDeaths(dead) {
      const survivors = this.curves.filter(c => c.alive);
      // Classic Achtung scoring: every death is worth +1 to everyone still alive.
      dead.forEach(d => {
        d.place = survivors.length + 1;
        d.deathAt = performance.now();
        survivors.forEach(s => { s.score += 1; });
        this.renderer.burst(d.x, d.y, d.color, 34);
        this.emit('death', { curve: d, cause: d.deathCause });
      });
      // Dead trails dim but stay solid - other curves still crash into them.
      this.renderer.redrawAll(this.curves);
      this.emit('score', this);
    }

    /**
     * Expire every remaining effect through its own `remove`, so a round can
     * never end leaving a modifier (or a flipped wrap flag) applied.
     */
    _clearAllEffects() {
      this.curves.forEach(c => {
        while (c.effects.length) {
          const eff = c.effects.pop();
          if (CF.PowerupRegistry) CF.PowerupRegistry.expire(eff, c, this);
        }
      });
    }

    _endRound(winner) {
      this._clearAllEffects();
      if (winner) {
        winner.place = 1;
        winner.roundsWon += 1;
      }
      this.history.push({
        round: this.roundNumber,
        winnerName: winner ? winner.name : 'Nobody',
        winnerColor: winner ? winner.color : '#8a93a8'
      });
      this.roundEndTimer = ROUND_END_PAUSE;
      this.lastWinner = winner;
      this.setState(S.ROUND_END);
    }

    _afterRoundEnd() {
      const sorted = this.standings();
      const top = sorted[0], second = sorted[1];
      // Must reach the target AND lead outright, otherwise we play on.
      const decided = top && top.score >= this.targetScore &&
                      (!second || top.score > second.score);
      if (decided) {
        this.champion = top;
        this.setState(S.MATCH_END);
      } else {
        this.beginRound();
      }
    }

    standings() {
      return this.curves.slice().sort((a, b) =>
        b.score - a.score || b.roundsWon - a.roundsWon || a.name.localeCompare(b.name));
    }

    // --- powerup effect bookkeeping ---------------------------------------

    _expireEffects() {
      const now = performance.now();
      this.curves.forEach(c => {
        for (let i = c.effects.length - 1; i >= 0; i--) {
          if (c.effects[i].expiresAt <= now) {
            const eff = c.effects[i];
            c.effects.splice(i, 1);
            if (CF.PowerupRegistry) CF.PowerupRegistry.expire(eff, c, this);
          }
        }
      });
    }

    // --- pause -------------------------------------------------------------

    togglePause() {
      if (this.state === S.PLAYING || this.state === S.COUNTDOWN) {
        this._pausedFrom = this.state;
        this.setState(S.PAUSED);
      } else if (this.state === S.PAUSED) {
        this.setState(this._pausedFrom || S.PLAYING);
      }
    }

    inMatch() {
      return [S.COUNTDOWN, S.PLAYING, S.PAUSED, S.ROUND_END, S.MATCH_END].indexOf(this.state) >= 0;
    }

    quitMatch(to) {
      this.curves.forEach(c => { c.alive = false; });
      this.setState(to || S.MENU);
    }
  };
})(window.CF = window.CF || {});
