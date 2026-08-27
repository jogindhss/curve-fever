/**
 * Data-driven power-up definitions.
 *
 * Every power-up is one entry in `all`. A definition declares who it hits
 * (`target`), how long it lasts (`duration`, 0 = instant) and how it changes
 * the world (`apply` / `remove`). Adding a new power-up means adding an object
 * here - the spawner, the HUD chips and the settings checkboxes all read from
 * this list, so nothing else needs to change.
 *
 * Timed effects mutate the `mods` bag on a curve using symmetric operations
 * (multiply/divide, increment/decrement) so overlapping effects stack and
 * unwind cleanly in any order.
 */
(function (CF) {
  'use strict';

  const R = CF.PowerupRegistry = {};

  const TARGET_LABELS = {
    self: 'You',
    others: 'Everyone else',
    all: 'Everyone',
    global: 'The arena'
  };

  R.all = [
    {
      id: 'speed_up', name: 'Speed Up', glyph: '»', color: '#9ee63a', target: 'self', duration: 5,
      description: 'You move much faster.',
      apply:  c => { c.mods.speedMul *= 1.65; },
      remove: c => { c.mods.speedMul /= 1.65; }
    },
    {
      id: 'speed_down', name: 'Slow Down', glyph: '«', color: '#5ec8ff', target: 'self', duration: 5,
      description: 'You move slower - which makes you far easier to steer.',
      apply:  c => { c.mods.speedMul *= 0.6; },
      remove: c => { c.mods.speedMul /= 0.6; }
    },
    {
      id: 'thin_trail', name: 'Thin Trail', glyph: '│', color: '#22d3ee', target: 'self', duration: 8,
      description: 'Your trail gets thin, so gaps get easier to thread.',
      apply:  c => { c.mods.widthMul *= 0.45; },
      remove: c => { c.mods.widthMul /= 0.45; }
    },
    {
      id: 'fat_trail', name: 'Fat Trail', glyph: '▊', color: '#ff8a3d', target: 'self', duration: 8,
      description: 'Your trail gets fat, walling off more of the arena.',
      apply:  c => { c.mods.widthMul *= 2.4; },
      remove: c => { c.mods.widthMul /= 2.4; }
    },
    {
      id: 'invisible', name: 'Invisible Trail', glyph: '◌', color: '#a78bfa', target: 'self', duration: 6,
      description: 'Your trail stops being drawn. It is still solid.',
      apply: function (c, game, effect) {
        c.mods.invisible += 1;
        effect._from = c.segments.length;
      },
      remove: function (c, game, effect) {
        c.mods.invisible -= 1;
        // Reveal what was laid while invisible, but only as a ghost: totally
        // permanent invisibility makes the round unreadable for everyone else.
        const revealed = c.segments.slice(effect._from);
        revealed.forEach(s => { s.hidden = false; s.faded = true; });
        game.renderer.commit(revealed, game.curvesById);
      }
    },
    {
      id: 'ghost', name: 'Ghost Mode', glyph: '☁', color: '#dfe7ff', target: 'self', duration: 4,
      description: 'Pass straight through every trail.',
      apply:  c => { c.mods.ghost += 1; },
      remove: c => { c.mods.ghost -= 1; }
    },
    {
      id: 'jump', name: 'Jump', glyph: '⤴', color: '#ffd429', target: 'self', duration: 0,
      description: 'Punch an extra-long gap in your trail, right now.',
      apply: function (c, game) {
        c.drawing = false;
        c.strokeOpen = false;
        c.gapDistLeft = Math.max(c.gapDistLeft, game.settings.gapLength * 3.2);
      }
    },
    {
      id: 'clear_own', name: 'Clear My Trail', glyph: '⌫', color: '#5ec8ff', target: 'self', duration: 0,
      description: 'Erase everything you have drawn this round.',
      apply: function (c, game) {
        c.clearTrail();
        game.rebuildGrid();
        game.renderer.redrawAll(game.curves);
      }
    },
    {
      id: 'wrap_toggle', name: 'Wall Warp', glyph: '⇄', color: '#22d3ee', target: 'global', duration: 8,
      description: 'Flips wrap-around walls for everyone, whichever way they were.',
      apply:  (c, game) => { game.arena.wrap = !game.arena.wrap; },
      remove: (c, game) => { game.arena.wrap = !game.arena.wrap; }
    },
    {
      id: 'confusion', name: 'Confusion', glyph: '⇋', color: '#ff5fa8', target: 'others', duration: 5,
      description: 'Everyone else has their left and right keys swapped.',
      apply:  c => { c.mods.confused += 1; },
      remove: c => { c.mods.confused -= 1; }
    },
    {
      id: 'freeze', name: 'Freeze', glyph: '❄', color: '#5ec8ff', target: 'others', duration: 2.2,
      description: 'Everyone else is locked dead straight - no steering at all.',
      apply:  c => { c.mods.frozen += 1; },
      remove: c => { c.mods.frozen -= 1; }
    },
    {
      id: 'forced_turn', name: 'Forced Turn', glyph: '↻', color: '#ff8a3d', target: 'others', duration: 3,
      description: 'Everyone else is stuck turning one way.',
      apply: function (c, game, effect) {
        effect._dir = Math.random() < 0.5 ? -1 : 1;
        c.mods.forcedTurn.push(effect._dir);
      },
      remove: function (c, game, effect) {
        const i = c.mods.forcedTurn.lastIndexOf(effect._dir);
        if (i >= 0) c.mods.forcedTurn.splice(i, 1);
      }
    },
    {
      id: 'slow_others', name: 'Slow Everyone Else', glyph: '⇘', color: '#a78bfa', target: 'others', duration: 5,
      description: 'Everyone else crawls.',
      apply:  c => { c.mods.speedMul *= 0.6; },
      remove: c => { c.mods.speedMul /= 0.6; }
    },
    {
      id: 'sharp_turn', name: 'Sharp Turn', glyph: '↰', color: '#9ee63a', target: 'self', duration: 7,
      description: 'Your turning circle tightens - carve corners nobody can follow.',
      apply:  c => { c.mods.turnMul *= 1.8; },
      remove: c => { c.mods.turnMul /= 1.8; }
    },
    {
      id: 'wide_turn', name: 'Wide Turn', glyph: '↝', color: '#ff5fa8', target: 'others', duration: 6,
      description: 'Everyone else steers like a truck - huge, sloppy turning circles.',
      apply:  c => { c.mods.turnMul *= 0.45; },
      remove: c => { c.mods.turnMul /= 0.45; }
    },
    {
      id: 'right_angle', name: 'Right Angles', glyph: '∟', color: '#22d3ee', target: 'self', duration: 7,
      description: 'Tron mode: tap to snap exactly 90°. No smooth steering at all.',
      apply: function (c) {
        c.mods.rightAngle += 1;
        // Seed the edge tracker with whatever is held right now, so grabbing
        // this mid-turn doesn't fire a snap the player never asked for.
        c._lastSteer = c.steerDirection();
      },
      remove: c => { c.mods.rightAngle -= 1; }
    },
    {
      id: 'bonus_points', name: 'Bonus Points', glyph: '★', color: '#ffd429', target: 'self', duration: 0,
      description: 'Two free points. No strings.',
      apply: function (c, game) {
        c.score += 2;
        game.emit('score', game);
      }
    }
  ];

  R.byId = {};
  R.all.forEach(function (d) { R.byId[d.id] = d; });

  R.targetLabel = function (def) { return TARGET_LABELS[def.target] || ''; };

  /** Make sure settings has an on/off flag for every definition. */
  R.initSettings = function (settings) {
    const map = settings.enabledPowerups || {};
    R.all.forEach(function (d) { if (map[d.id] === undefined) map[d.id] = true; });
    settings.enabledPowerups = map;
    CF.DEFAULTS.enabledPowerups = Object.assign({}, map);
  };

  R.enabledDefs = function (settings) {
    return R.all.filter(function (d) { return settings.enabledPowerups[d.id] !== false; });
  };

  /** Who does this power-up land on when `picker` grabs it? */
  R.targetsFor = function (def, picker, game) {
    const alive = game.curves.filter(c => c.alive);
    switch (def.target) {
      case 'others': return alive.filter(c => c !== picker);
      case 'all':    return alive;
      case 'global': return [picker];   // the picker carries the timer in the HUD
      default:       return [picker];
    }
  };

  /** Grant `def` to everyone it targets. Returns the curves actually affected. */
  R.grant = function (def, picker, game) {
    const targets = R.targetsFor(def, picker, game);
    targets.forEach(function (c) {
      if (def.duration > 0) {
        const effect = {
          defId: def.id,
          sourceId: picker.id,
          expiresAt: performance.now() + def.duration * 1000
        };
        c.effects.push(effect);
        def.apply(c, game, effect);
      } else {
        def.apply(c, game, null);
      }
    });
    return targets;
  };

  /** Called by the state machine when a timed effect runs out. */
  R.expire = function (effect, curve, game) {
    const def = R.byId[effect.defId];
    if (def && def.remove) def.remove(curve, game, effect);
  };
})(window.CF = window.CF || {});
