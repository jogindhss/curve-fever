/**
 * Keyboard handling and per-player bindings.
 *
 * We key everything off `event.code` (physical key position) rather than
 * `event.key`, because `event.key` changes with keyboard layout and with
 * modifier state - "A" vs "a" would otherwise be two different bindings, and a
 * French player's AZERTY board would fight the defaults.
 */
(function (CF) {
  'use strict';

  const Keys = CF.Keys = {
    down: Object.create(null),
    _captureCb: null,
    // Never let a player bind these away from their UI duties.
    RESERVED: ['Escape', 'Enter', 'NumpadEnter', 'Tab', 'F5', 'F11', 'F12']
  };

  /** Suggested pairs, handed out in order as players are added to the lobby. */
  Keys.PRESETS = [
    { left: 'KeyA',       right: 'KeyD' },
    { left: 'ArrowLeft',  right: 'ArrowRight' },
    { left: 'KeyJ',       right: 'KeyL' },
    { left: 'Numpad4',    right: 'Numpad6' },
    { left: 'KeyV',       right: 'KeyN' },
    { left: 'Digit1',     right: 'Digit2' }
  ];

  const NAMES = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
    Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift',
    ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
    Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'",
    BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
    NumpadDivide: 'Num /', NumpadMultiply: 'Num *', NumpadSubtract: 'Num -',
    NumpadAdd: 'Num +', NumpadDecimal: 'Num .', CapsLock: 'Caps'
  };

  Keys.displayName = function (code) {
    if (!code) return '—';
    if (NAMES[code]) return NAMES[code];
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code.indexOf('Numpad') === 0) return 'Num ' + code.slice(6);
    return code;
  };

  Keys.isReserved = function (code) { return Keys.RESERVED.indexOf(code) >= 0; };

  Keys.init = function () {
    window.addEventListener('keydown', function (e) {
      // One-shot binding capture swallows the key entirely.
      if (Keys._captureCb) {
        e.preventDefault();
        // Some IME/synthetic events arrive with no physical key. Binding "" would
        // silently produce a control that can never fire, so keep listening.
        if (!e.code) return;
        const cb = Keys._captureCb;
        Keys._captureCb = null;
        cb(e.code);
        return;
      }
      if (!e.repeat) Keys.down[e.code] = true;
      // Stop the page scrolling out from under a match.
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      Keys.onKeyDown && Keys.onKeyDown(e);
    });

    window.addEventListener('keyup', function (e) { Keys.down[e.code] = false; });
    // A lost focus mid-turn would otherwise leave a key stuck down forever.
    window.addEventListener('blur', function () { Keys.down = Object.create(null); });
  };

  /** Listen for the next keypress and hand its code to `cb`. Returns a canceller. */
  Keys.capture = function (cb) {
    Keys._captureCb = cb;
    return function cancel() { if (Keys._captureCb === cb) Keys._captureCb = null; };
  };

  Keys.capturing = function () { return !!Keys._captureCb; };

  /** Copy the live keyboard state onto each human curve. */
  Keys.applyTo = function (curves) {
    for (let i = 0; i < curves.length; i++) {
      const c = curves[i];
      if (c.isBot) continue;
      c.input.left = !!(c.keys.left && Keys.down[c.keys.left]);
      c.input.right = !!(c.keys.right && Keys.down[c.keys.right]);
    }
  };

  /**
   * Which roster entries clash?
   * Returns a map of entryId -> ['left'|'right'] for every binding that is
   * either duplicated across players or duplicated within one player.
   */
  Keys.findConflicts = function (roster) {
    const seen = Object.create(null);
    const conflicts = Object.create(null);
    const mark = (entry, side) => {
      (conflicts[entry.id] = conflicts[entry.id] || []).push(side);
    };

    roster.forEach(entry => {
      if (entry.type !== 'human') return;
      ['left', 'right'].forEach(side => {
        const code = entry.keys && entry.keys[side];
        if (!code) return;
        if (seen[code]) {
          mark(entry, side);
          mark(seen[code].entry, seen[code].side);
        } else {
          seen[code] = { entry: entry, side: side };
        }
      });
    });
    return conflicts;
  };

  /** True when every human has both keys bound. */
  Keys.rosterFullyBound = function (roster) {
    return roster.every(e => e.type !== 'human' || (e.keys && e.keys.left && e.keys.right));
  };

  /** First preset whose keys are still free, else the first preset. */
  Keys.suggestPreset = function (roster) {
    const used = Object.create(null);
    roster.forEach(e => {
      if (e.type !== 'human' || !e.keys) return;
      if (e.keys.left) used[e.keys.left] = true;
      if (e.keys.right) used[e.keys.right] = true;
    });
    for (let i = 0; i < Keys.PRESETS.length; i++) {
      const p = Keys.PRESETS[i];
      if (!used[p.left] && !used[p.right]) return { left: p.left, right: p.right };
    }
    return { left: null, right: null };
  };
})(window.CF = window.CF || {});
