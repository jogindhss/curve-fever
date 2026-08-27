/**
 * Spawns pickups and hands them out on contact.
 *
 * Placement avoids walls, existing pickups and the curve heads - a power-up
 * that materialises directly under someone is a coin flip, not a decision.
 */
(function (CF) {
  'use strict';

  const PICKUP_RADIUS = 15;

  CF.PowerupManager = class PowerupManager {
    constructor(game) {
      this.game = game;
      this.items = [];
      this.timer = 0;
    }

    reset() {
      this.items.length = 0;
      this.timer = CF.util.rand(2, 4);
    }

    settings() { return this.game.settings; }

    update(dt) {
      const s = this.settings();
      if (!s.powerupsOn) { this.items.length = 0; return; }

      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = CF.util.rand(s.powerupSpawnMin, s.powerupSpawnMax);
        if (this.items.length < s.maxPowerups) this.spawn();
      }
    }

    spawn() {
      const defs = CF.PowerupRegistry.enabledDefs(this.settings());
      if (!defs.length) return;
      const spot = this.findSpot();
      if (!spot) return;
      this.items.push({
        x: spot.x, y: spot.y,
        radius: PICKUP_RADIUS,
        def: CF.util.pick(defs),
        phase: Math.random() * Math.PI * 2
      });
    }

    /** A few random darts; give up rather than spawn somewhere unfair. */
    findSpot() {
      const arena = this.game.arena;
      for (let attempt = 0; attempt < 24; attempt++) {
        const p = arena.randomPoint(PICKUP_RADIUS + 26);
        let ok = true;
        for (let i = 0; i < this.items.length && ok; i++) {
          if (Math.hypot(this.items[i].x - p.x, this.items[i].y - p.y) < PICKUP_RADIUS * 4) ok = false;
        }
        for (let i = 0; i < this.game.curves.length && ok; i++) {
          const c = this.game.curves[i];
          if (c.alive && Math.hypot(c.x - p.x, c.y - p.y) < 70) ok = false;
        }
        if (ok) return p;
      }
      return null;
    }

    checkPickups() {
      if (!this.items.length) return;
      const game = this.game;

      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        for (let j = 0; j < game.curves.length; j++) {
          const c = game.curves[j];
          if (!c.alive) continue;
          const reach = item.radius + c.headRadius();
          if (Math.hypot(c.x - item.x, c.y - item.y) > reach) continue;

          this.items.splice(i, 1);
          const affected = CF.PowerupRegistry.grant(item.def, c, game);
          game.renderer.pickupPop(item.x, item.y, item.def.color);
          if (CF.Sound) CF.Sound.play('pickup');
          game.emit('powerup', { def: item.def, picker: c, affected: affected });
          break;
        }
      }
    }
  };
})(window.CF = window.CF || {});
