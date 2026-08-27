/**
 * Central tunables + the live settings object.
 *
 * Everything gameplay-related that a designer might want to twiddle lives here
 * rather than being scattered through the engine. `CF.settings` is the mutable
 * copy the settings menu writes to; `CF.DEFAULTS` is the pristine baseline used
 * for "reset to defaults".
 */
(function (CF) {
  'use strict';

  // Colour-blind-considerate neon palette. Hues are spread widely and the
  // luminance values differ enough that deuteranopes/protanopes can still tell
  // the curves apart (we deliberately avoid a pure red/green pairing).
  CF.PALETTE = [
    { id: 'cyan',   name: 'Cyan',   hex: '#22d3ee' },
    { id: 'orange', name: 'Orange', hex: '#ff8a3d' },
    { id: 'pink',   name: 'Pink',   hex: '#ff5fa8' },
    { id: 'lime',   name: 'Lime',   hex: '#9ee63a' },
    { id: 'violet', name: 'Violet', hex: '#a78bfa' },
    { id: 'gold',   name: 'Gold',   hex: '#ffd429' }
  ];

  CF.MAX_PLAYERS = 6;

  CF.DEFAULTS = {
    // Arena --------------------------------------------------------------
    arenaSize: 'medium',        // small | medium | large
    arenaShape: 'rect',         // rect | circle
    wrap: false,                // walls teleport instead of killing

    // Match --------------------------------------------------------------
    targetScoreMode: 'auto',    // auto = (players - 1) * 5, else fixed
    targetScore: 10,

    // Curve physics ------------------------------------------------------
    baseSpeed: 108,             // px / second
    turnRate: 3.0,              // radians / second  (turn radius = speed/turnRate)
    trailWidth: 3.6,            // px, full width of the drawn line

    // Trail gaps ---------------------------------------------------------
    gapIntervalMin: 2.0,        // seconds of travel between gaps
    gapIntervalMax: 4.5,
    gapLength: 28,              // px of "hole" punched in the trail

    // Powerups -----------------------------------------------------------
    powerupsOn: true,
    powerupSpawnMin: 2.5,       // seconds between spawn attempts
    powerupSpawnMax: 6.0,
    maxPowerups: 5,             // concurrent pickups on the field
    enabledPowerups: null,      // filled in by the registry (id -> bool)

    // Presentation -------------------------------------------------------
    sound: true,
    countdownSeconds: 3
  };

  CF.ARENA_SIZES = {
    small:  { w: 820,  h: 560 },
    medium: { w: 1080, h: 700 },
    large:  { w: 1320, h: 840 }
  };

  // Live settings (mutated by the settings screen).
  CF.settings = Object.assign({}, CF.DEFAULTS);

  CF.arenaDimensions = function (settings) {
    return CF.ARENA_SIZES[settings.arenaSize] || CF.ARENA_SIZES.medium;
  };

  /** Score needed to win, honouring the "auto" mode. */
  CF.targetScoreFor = function (settings, playerCount) {
    if (settings.targetScoreMode === 'auto') {
      return Math.max(5, (playerCount - 1) * 5);
    }
    return settings.targetScore;
  };

  CF.resetSettings = function () {
    const enabled = CF.settings.enabledPowerups;
    CF.settings = Object.assign({}, CF.DEFAULTS);
    // keep the registry-provided shape, reset every entry to on
    if (enabled) {
      CF.settings.enabledPowerups = {};
      Object.keys(enabled).forEach(function (k) { CF.settings.enabledPowerups[k] = true; });
    }
  };
})(window.CF = window.CF || {});
