/**
 * Entry point.
 *
 * Owns the game loop, maps state-machine states to screen modules, and pumps
 * keyboard state into the curves. Screens are plain modules with a
 * `render(app)` function returning a DOM node; a node may expose `update(dt)`
 * if it needs per-frame refreshing (the countdown does).
 */
(function (CF) {
  'use strict';

  const S = CF.STATES;
  const app = CF.app = {};

  // state -> screen module name on the CF namespace. `null` means "no overlay".
  const SCREENS = {
    menu: 'MainMenu',
    settings: 'SettingsMenu',
    howto: 'HowTo',
    soloSetup: 'SoloSetup',
    lobby: 'Lobby',
    countdown: 'Countdown',
    playing: null,
    paused: 'PauseMenu',
    roundEnd: 'RoundEnd',
    matchEnd: 'MatchEnd'
  };

  app.soloConfig = {
    name: 'You',
    bots: 3,
    difficulty: 'normal',
    keys: { left: 'ArrowLeft', right: 'ArrowRight' }
  };

  function boot() {
    app.canvas = document.getElementById('game');
    app.overlay = document.getElementById('overlay');
    app.hudEl = document.getElementById('hud');

    app.renderer = new CF.Renderer(app.canvas);
    app.game = new CF.GameState(app.renderer);
    app.hud = new CF.Hud(app.hudEl, app.game);

    if (CF.PowerupRegistry) CF.PowerupRegistry.initSettings(CF.settings);
    if (CF.Storage) CF.Storage.load();
    if (CF.Sound) CF.Sound.init(CF.settings.sound);

    CF.Keys.init();
    CF.Keys.onKeyDown = onGlobalKey;

    app.refreshIdleArena();
    app.game.on('state', onStateChange);
    app.game.on('death', function () { if (CF.Sound) CF.Sound.play('crash'); });
    app.game.on('state', function (e) {
      if (e.state === S.MATCH_END && CF.Sound) CF.Sound.play('win');
    });

    app.loop = new CF.GameLoop({ update: update, render: render });
    app.loop.start();

    app.showScreen(app.game.state, true);
  }

  // --- loop --------------------------------------------------------------

  function update(dt) {
    CF.Keys.applyTo(app.game.curves);
    app.game.update(dt);
  }

  function render(delta) {
    const game = app.game;
    if (game.inMatch() && game.arena) {
      app.renderer.commit(game.takeNewSegments(), game.curvesById);
      app.renderer.draw({
        curves: game.curves,
        powerups: game.powerups ? game.powerups.items : []
      }, game.state === S.PAUSED ? 0 : delta);
      app.hud.tick(delta);
    } else {
      app.renderer.draw({ curves: [], powerups: [] }, delta);
    }
    if (app.screenNode && app.screenNode.update) app.screenNode.update(delta);
  }

  // --- screens -----------------------------------------------------------

  app.showScreen = function (state, force) {
    const name = SCREENS[state];
    const mod = name ? CF[name] : null;
    if (!force && app.screenState === state) return;
    app.screenState = state;

    app.overlay.innerHTML = '';
    app.screenNode = null;

    if (mod && mod.render) {
      const node = mod.render(app);
      app.screenNode = node;
      app.overlay.appendChild(node);
    }
    app.overlay.classList.toggle('blocking', !!(mod && mod.blocking));
    app.hudEl.classList.toggle('hidden', !app.game.inMatch());
  };

  function onStateChange(e) {
    // Leaving a match: hand the canvas back to the idle backdrop.
    if (!app.game.inMatch() && app.renderer.arena !== app.idleArena) {
      app.refreshIdleArena(true);
    }
    app.showScreen(e.state, true);
  }

  app.refreshIdleArena = function (apply) {
    const dims = CF.arenaDimensions(CF.settings);
    app.idleArena = new CF.Arena(dims.w, dims.h, {
      wrap: CF.settings.wrap, shape: CF.settings.arenaShape
    });
    if (apply !== false && !app.game.inMatch()) app.renderer.setArena(app.idleArena);
  };

  app.openSettings = function (returnTo) {
    app.settingsReturnTo = returnTo || app.game.state;
    app.game.setState(S.SETTINGS);
  };

  app.closeSettings = function () {
    if (CF.Storage) CF.Storage.save();
    app.game.setState(app.settingsReturnTo || S.MENU);
  };

  app.rematch = function () {
    if (app.game.roster) app.game.startMatch(app.game.roster, app.game.matchMode);
  };

  // --- global keys -------------------------------------------------------

  function onGlobalKey(e) {
    if (e.code !== 'Escape') return;
    const game = app.game;
    if (game.state === S.SETTINGS) app.closeSettings();
    else if (game.inMatch()) game.togglePause();
    else if (game.state !== S.MENU) game.setState(S.MENU);
  }

  // Browsers suspend requestAnimationFrame on a hidden tab. Without this the
  // round would silently freeze and then resume the instant you came back,
  // which is a great way to lose a match while alt-tabbed.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && app.game && app.game.state === S.PLAYING) app.game.togglePause();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.CF = window.CF || {});
