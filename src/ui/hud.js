/**
 * Live scoreboard panel.
 *
 * Rows are built once per match and then mutated in place - rebuilding the DOM
 * every frame while six curves are racing is exactly the kind of thing that
 * shows up as a stutter. Text updates are throttled to ~12Hz, which is far
 * faster than anyone can read a score anyway.
 */
(function (CF) {
  'use strict';

  CF.Hud = class Hud {
    constructor(el, game) {
      this.el = el;
      this.game = game;
      this.rows = {};
      this._acc = 0;

      game.on('matchStart', () => this.build());
      game.on('roundStart', () => this.build());
    }

    build() {
      const game = this.game;
      this.el.innerHTML = '';
      this.rows = {};

      const head = document.createElement('div');
      head.className = 'hud-head';
      head.innerHTML = '<div class="hud-round"></div>' +
                       '<div class="hud-target">first to <b>' + game.targetScore + '</b></div>';
      this.el.appendChild(head);
      this.roundEl = head.querySelector('.hud-round');

      const list = document.createElement('ul');
      list.className = 'score-list';
      game.curves.forEach(c => {
        const li = document.createElement('li');
        li.className = 'score-row';
        li.innerHTML =
          '<span class="swatch" style="background:' + c.color + ';box-shadow:0 0 10px ' + c.color + '"></span>' +
          '<span class="score-main">' +
            '<span class="score-name"></span>' +
            '<span class="score-sub"></span>' +
            '<span class="effects"></span>' +
          '</span>' +
          '<span class="score-value">0</span>';
        list.appendChild(li);
        this.rows[c.id] = {
          li: li,
          name: li.querySelector('.score-name'),
          sub: li.querySelector('.score-sub'),
          value: li.querySelector('.score-value'),
          effects: li.querySelector('.effects'),
          effectKey: ''
        };
        this.rows[c.id].name.textContent = c.name;
        this.rows[c.id].sub.textContent = c.isBot
          ? 'Bot · ' + c.difficulty
          : CF.Keys.displayName(c.keys.left) + ' / ' + CF.Keys.displayName(c.keys.right);
      });
      this.el.appendChild(list);

      const foot = document.createElement('div');
      foot.className = 'hud-foot';
      foot.innerHTML = '<kbd>Esc</kbd> pause &amp; menu';
      this.el.appendChild(foot);
    }

    tick(dt) {
      this._acc += dt;
      if (this._acc < 0.08) return;
      this._acc = 0;

      const game = this.game;
      if (!game.curves.length || !this.roundEl) return;
      this.roundEl.textContent = 'Round ' + game.roundNumber;

      const order = game.standings();
      order.forEach((c, i) => {
        const row = this.rows[c.id];
        if (!row) return;
        row.value.textContent = c.score;
        row.li.classList.toggle('dead', !c.alive);
        row.li.classList.toggle('leader', i === 0 && c.score > 0);
        row.li.style.order = i;
        this._renderEffects(c, row);
      });
    }

    /** Effect chips: icon + remaining seconds, rebuilt only when the set changes. */
    _renderEffects(curve, row) {
      const now = performance.now();
      const key = curve.effects.map(e => e.defId).join(',');
      if (key !== row.effectKey) {
        row.effectKey = key;
        row.effects.innerHTML = '';
        curve.effects.forEach(e => {
          const def = CF.PowerupRegistry && CF.PowerupRegistry.byId[e.defId];
          if (!def) return;
          const chip = document.createElement('span');
          chip.className = 'effect-chip';
          chip.style.borderColor = def.color;
          chip.style.color = def.color;
          chip.title = def.name;
          chip.innerHTML = '<b>' + def.glyph + '</b><i></i>';
          e._chip = chip.querySelector('i');
          row.effects.appendChild(chip);
        });
      }
      curve.effects.forEach(e => {
        if (e._chip) e._chip.textContent = Math.max(0, (e.expiresAt - now) / 1000).toFixed(1);
      });
    }
  };
})(window.CF = window.CF || {});
