/**
 * A single curve (player or bot).
 *
 * Physics is deliberately tiny: constant forward speed, angular velocity while
 * a turn key is held, and a trail of short segments left behind. Everything
 * exotic (powerups) works by nudging the `mods` bag below rather than by
 * special-casing the movement code.
 */
(function (CF) {
  'use strict';

  let nextId = 1;

  CF.Curve = class Curve {
    constructor(opts) {
      this.id = opts.id || ('p' + (nextId++));
      this.name = opts.name || 'Player';
      this.color = opts.color || '#ffffff';
      this.isBot = !!opts.isBot;
      this.difficulty = opts.difficulty || 'normal';
      this.keys = opts.keys || { left: null, right: null };
      this.score = 0;
      this.roundsWon = 0;
      this.input = { left: false, right: false };
      this.resetForRound();
    }

    /** Wipe all per-round state. Score survives; everything else does not. */
    resetForRound() {
      this.x = 0; this.y = 0; this.heading = 0;
      this.alive = true;
      this.distance = 0;          // total px travelled, used for self-immunity
      this.segments = [];
      this.strokeOpen = false;    // are we mid-stroke (vs. just after a gap)?
      this.drawing = true;
      this.gapTimer = CF.util.rand(1.2, 3.0);
      this.gapDistLeft = 0;
      this.effects = [];          // [{ defId, expiresAt, sourceId }]
      this.place = 0;             // finishing position, filled in on death
      this.deathAt = 0;
      this.deathCause = null;
      this.input.left = false;
      this.input.right = false;
      this._lastSteer = 0;   // rising-edge tracking for right-angle mode
      this.resetMods();
    }

    resetMods() {
      this.mods = {
        speedMul: 1,
        widthMul: 1,
        invisible: 0,
        ghost: 0,
        confused: 0,
        frozen: 0,         // cannot steer at all
        rightAngle: 0,     // steer in 90 degree snaps instead of smoothly
        forcedTurn: [],    // stack of -1 / +1; last one wins
        turnMul: 1
      };
    }

    spawn(arena, settings) {
      const s = arena.randomSpawn();
      this.x = s.x; this.y = s.y; this.heading = s.heading;
      this.baseSpeed = settings.baseSpeed;
      this.baseTurnRate = settings.turnRate;
      this.baseWidth = settings.trailWidth;
      // Head start before the trail begins, so nobody is boxed in at t=0.
      this.drawing = false;
      this.gapDistLeft = 10;
    }

    speed()      { return this.baseSpeed * this.mods.speedMul; }
    turnRate()   { return this.baseTurnRate * this.mods.turnMul; }
    trailRadius(){ return (this.baseWidth * this.mods.widthMul) / 2; }
    headRadius() { return this.trailRadius(); }

    /** Which way are we steering this tick, after powerups have had their say? */
    steerDirection() {
      if (this.mods.frozen > 0) return 0;
      const forced = this.mods.forcedTurn;
      if (forced.length) return forced[forced.length - 1];
      let left = this.input.left, right = this.input.right;
      if (this.mods.confused > 0) { const t = left; left = right; right = t; }
      return (right ? 1 : 0) - (left ? 1 : 0);
    }

    /**
     * Advance one fixed timestep.
     * `ctx` carries { arena, grid, settings, newSegments } - new trail segments
     * are pushed onto `newSegments` so the renderer can commit only what changed.
     */
    step(dt, ctx) {
      if (!this.alive) return;

      const dir = this.steerDirection();
      if (this.mods.rightAngle > 0) {
        // Tron mode: one tap = one 90 degree snap. Holding the key must not
        // spin you, so this triggers on the rising edge, not every tick.
        if (dir !== 0 && this._lastSteer === 0) this.heading += dir * Math.PI / 2;
      } else if (dir !== 0) {
        this.heading += dir * this.turnRate() * dt;
      }
      this._lastSteer = dir;

      const dist = this.speed() * dt;
      const px = this.x, py = this.y;
      this.x += Math.cos(this.heading) * dist;
      this.y += Math.sin(this.heading) * dist;
      this.distance += dist;

      // --- boundary -----------------------------------------------------
      const wrapping = ctx.arena.wrap;
      let teleported = false;
      if (wrapping) {
        teleported = ctx.arena.applyWrap(this);
      } else if (ctx.arena.outOfBounds(this.x, this.y, this.headRadius())) {
        this.kill('wall');
        return;
      }

      // --- trail gaps ---------------------------------------------------
      if (this.drawing) {
        this.gapTimer -= dt;
        if (this.gapTimer <= 0) {
          this.drawing = false;
          this.gapDistLeft = ctx.settings.gapLength;
        }
      } else {
        this.gapDistLeft -= dist;
        if (this.gapDistLeft <= 0) {
          this.drawing = true;
          this.strokeOpen = false;
          this.gapTimer = CF.util.rand(ctx.settings.gapIntervalMin, ctx.settings.gapIntervalMax);
        }
      }

      // --- lay trail ----------------------------------------------------
      if (this.drawing && !teleported) {
        const seg = {
          x1: px, y1: py, x2: this.x, y2: this.y,
          r: this.trailRadius(),
          d: this.distance,
          ownerId: this.id,
          color: this.color,
          hidden: this.mods.invisible > 0,
          faded: false,
          joinPrev: this.strokeOpen
        };
        this.segments.push(seg);
        ctx.grid.insert(seg);
        ctx.newSegments.push(seg);
        this.strokeOpen = true;
      } else if (teleported) {
        this.strokeOpen = false; // never draw a segment across the whole arena
      }

      // --- trail collision ----------------------------------------------
      if (CF.hitsTrail(this, ctx.grid)) this.kill('trail');
    }

    kill(cause) {
      if (!this.alive) return;
      this.alive = false;
      this.deathCause = cause || 'trail';
    }

    /** Drop every segment this curve has laid (the "clear own trail" powerup). */
    clearTrail() {
      this.segments.length = 0;
      this.strokeOpen = false;
    }

    hasEffect(defId) {
      return this.effects.some(e => e.defId === defId);
    }
  };
})(window.CF = window.CF || {});
