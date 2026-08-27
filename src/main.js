/**
 * Entry point: builds the renderer + state machine, owns the game loop, and
 * pumps keyboard state into the curves each tick.
 */
(function (CF) {
  'use strict';

  const app = {};
  CF.app = app;

  function boot() {
    const canvas = document.getElementById('game');
    app.renderer = new CF.Renderer(canvas);
    app.game = new CF.GameState(app.renderer);
    CF.Keys.init();

    app.loop = new CF.GameLoop({
      update: function (dt) {
        CF.Keys.applyTo(app.game.curves);
        app.game.update(dt);
      },
      render: function (delta) {
        const game = app.game;
        if (game.arena) {
          app.renderer.commit(game.takeNewSegments(), game.curvesById);
          app.renderer.draw({
            curves: game.curves,
            powerups: game.powerups ? game.powerups.items : []
          }, delta);
        }
        if (app.onRender) app.onRender(delta);
      }
    });
    app.loop.start();

    // Phase 1 harness: one curve, arrow keys, dies on wall or on its own trail.
    app.game.startMatch([{
      name: 'You',
      color: CF.PALETTE[0].hex,
      type: 'human',
      keys: { left: 'ArrowLeft', right: 'ArrowRight' }
    }], 'solo');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.CF = window.CF || {});
