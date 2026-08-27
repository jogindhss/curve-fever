/**
 * localStorage persistence for settings and lobby bindings.
 *
 * Entirely optional: every read is wrapped, and a private window or a browser
 * with site data disabled simply falls back to in-memory defaults.
 */
(function (CF) {
  'use strict';

  const KEY = 'curvefever.v1';
  const Storage = CF.Storage = {};

  Storage.save = function () {
    try {
      const app = CF.app;
      const payload = {
        settings: CF.settings,
        solo: app && app.soloConfig,
        lobby: app && app.lobbyRoster && app.lobbyRoster.map(e => ({
          type: e.type, name: e.name, color: e.color,
          difficulty: e.difficulty, keys: { left: e.keys.left, right: e.keys.right }
        }))
      };
      localStorage.setItem(KEY, JSON.stringify(payload));
    } catch (e) { /* storage unavailable - not worth bothering the player about */ }
  };

  Storage.load = function () {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch (e) { return; }
    if (!data) return;

    if (data.settings) {
      // Only adopt keys we still know about, so an old save can't inject junk.
      Object.keys(CF.DEFAULTS).forEach(function (k) {
        if (data.settings[k] !== undefined) CF.settings[k] = data.settings[k];
      });
      if (CF.PowerupRegistry) CF.PowerupRegistry.initSettings(CF.settings);
    }
    if (data.solo && CF.app) Object.assign(CF.app.soloConfig, data.solo);
    if (data.lobby && data.lobby.length && CF.app) {
      CF.app.lobbyRoster = data.lobby.map(function (e, i) {
        return {
          id: 'e' + (i + 1), type: e.type === 'bot' ? 'bot' : 'human',
          name: e.name || 'Player ' + (i + 1),
          color: e.color || CF.PALETTE[i % CF.PALETTE.length].hex,
          difficulty: e.difficulty || 'normal',
          keys: { left: e.keys && e.keys.left, right: e.keys && e.keys.right }
        };
      });
    }
  };

  Storage.clear = function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  };
})(window.CF = window.CF || {});
