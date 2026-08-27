/**
 * Bot steering.
 *
 * Deliberately simple and readable: for each of the three things a curve can
 * do (turn left, go straight, turn right) we dead-reckon the path forward a
 * short distance and measure how far it gets before hitting something. The
 * furthest-surviving option wins. That's it - no pathfinding, no search tree.
 *
 * Difficulty is expressed as *perception* rather than *reflexes cheating*:
 * easier bots look a shorter distance ahead, re-decide less often, and
 * occasionally pick a non-optimal option. They steer through `curve.input`
 * exactly like a human, so Confusion/Freeze/Forced-turn hit them too.
 */
(function (CF) {
  'use strict';

  const LEVELS = {
    easy:   { lookahead: 58,  interval: 0.20, mistake: 0.22, wander: 0.30, sampleStep: 8 },
    normal: { lookahead: 95,  interval: 0.11, mistake: 0.08, wander: 0.16, sampleStep: 7 },
    hard:   { lookahead: 150, interval: 0.055, mistake: 0.015, wander: 0.06, sampleStep: 6 }
  };

  const Bot = CF.Bot = {};

  Bot.DIFFICULTIES = ['easy', 'normal', 'hard'];

  Bot.attach = function (curve) {
    curve.bot = {
      timer: CF.util.rand(0, 0.1),
      dir: 0,
      params: LEVELS[curve.difficulty] || LEVELS.normal
    };
  };

  /** Is this point solid for `curve` right now? */
  function blocked(curve, game, x, y, r) {
    let hit = false;
    // Same distance-based exemption the real collision uses, with a little
    // extra slack so the bot doesn't panic about the trail under its own head.
    const immune = curve.headRadius() * 2 + 8;
    game.grid.query(x, y, r, function (seg) {
      if (seg.ownerId === curve.id && curve.distance - seg.d < immune) return;
      const reach = r + seg.r;
      if (CF.util.pointSegDistSq(x, y, seg.x1, seg.y1, seg.x2, seg.y2) <= reach * reach) {
        hit = true;
        return false;
      }
    });
    return hit;
  }

  /** How far can we travel turning `dir` before something stops us? */
  function survivalDistance(curve, game, dir, params) {
    const step = params.sampleStep;
    const count = Math.ceil(params.lookahead / step);
    const speed = curve.speed();
    const dt = step / speed;              // time to cover one sample step
    const turn = curve.turnRate() * dt;
    const probe = curve.headRadius() + 1.2;
    const arena = game.arena;

    // Under Right Angles the turn happens instantly and only once, so the
    // bot has to plan against a snapped heading rather than an arc.
    const snap = curve.mods.rightAngle > 0;
    let x = curve.x, y = curve.y, h = curve.heading, travelled = 0;
    if (snap) h += dir * Math.PI / 2;
    const p = { x: 0, y: 0 };

    for (let i = 0; i < count; i++) {
      if (!snap) h += dir * turn;
      x += Math.cos(h) * step;
      y += Math.sin(h) * step;

      if (arena.wrap) {
        p.x = x; p.y = y;
        if (arena.applyWrap(p)) { x = p.x; y = p.y; }
      } else if (arena.outOfBounds(x, y, probe)) {
        break;
      }
      if (curve.mods.ghost <= 0 && blocked(curve, game, x, y, probe)) break;
      travelled += step;
    }
    return travelled;
  }

  /** Bonus for heading towards a pickup, so bots opportunistically grab them. */
  function powerupBias(curve, game, dir, params) {
    if (!game.powerups || !game.powerups.items.length) return 0;
    const reach = params.lookahead;
    const ahead = {
      x: curve.x + Math.cos(curve.heading + dir * 0.55) * reach,
      y: curve.y + Math.sin(curve.heading + dir * 0.55) * reach
    };
    let best = 0;
    game.powerups.items.forEach(function (pu) {
      const d = Math.hypot(pu.x - ahead.x, pu.y - ahead.y);
      if (d < reach) best = Math.max(best, (reach - d) * 0.3);
    });
    return best;
  }

  Bot.think = function (curve, game, dt) {
    const bot = curve.bot || (Bot.attach(curve), curve.bot);
    bot.timer -= dt;

    if (bot.timer <= 0) {
      const p = bot.params;
      bot.timer = p.interval * CF.util.rand(0.8, 1.25);

      const dirs = [-1, 0, 1];
      const scores = dirs.map(function (d) {
        let s = survivalDistance(curve, game, d, p);
        s += powerupBias(curve, game, d, p);
        // Mild preference for holding a straight line: stops the jitter you get
        // when two options are within a hair of each other.
        if (d === 0) s += p.lookahead * 0.05;
        if (d === bot.dir) s += p.lookahead * 0.03;
        s *= CF.util.rand(1 - p.wander * 0.25, 1 + p.wander * 0.25);
        return s;
      });

      let best = 0;
      for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;

      // Human-ish fallibility: sometimes commit to a worse option.
      if (Math.random() < p.mistake) best = CF.util.randInt(0, 2);

      // If nothing is safe, take the least-bad option and keep turning - a
      // cornered bot that jitters looks broken, one that commits looks doomed.
      bot.dir = dirs[best];
    }

    curve.input.left = bot.dir < 0;
    curve.input.right = bot.dir > 0;
  };
})(window.CF = window.CF || {});
