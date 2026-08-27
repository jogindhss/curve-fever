/**
 * Sound effects, synthesised with the Web Audio API.
 *
 * No audio files: a handful of oscillator blips cover everything the game
 * needs, which keeps the repo asset-free, the page instant to load, and the
 * whole thing genuinely offline. Browsers block audio until the user
 * interacts, so the context is resumed on the first key or click.
 */
(function (CF) {
  'use strict';

  const Sound = CF.Sound = { enabled: true, ctx: null };

  const VOICES = {
    beep:    { freq: 520,  to: 520,  dur: 0.09, type: 'square',   gain: 0.05 },
    go:      { freq: 760,  to: 1180, dur: 0.20, type: 'square',   gain: 0.07 },
    crash:   { freq: 190,  to: 46,   dur: 0.30, type: 'sawtooth', gain: 0.09 },
    pickup:  { freq: 700,  to: 1320, dur: 0.13, type: 'triangle', gain: 0.07 },
    win:     { freq: 520,  to: 1040, dur: 0.45, type: 'triangle', gain: 0.08 }
  };

  Sound.init = function (enabled) {
    Sound.enabled = enabled !== false;
    const resume = function () {
      if (!Sound.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) Sound.ctx = new Ctx();
      }
      if (Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume();
    };
    window.addEventListener('keydown', resume);
    window.addEventListener('pointerdown', resume);
  };

  Sound.setEnabled = function (on) { Sound.enabled = !!on; };

  Sound.play = function (name) {
    if (!Sound.enabled || !Sound.ctx) return;
    const v = VOICES[name];
    if (!v) return;

    const ctx = Sound.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = v.type;
    osc.frequency.setValueAtTime(v.freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, v.to), t + v.dur);

    // Quick attack, exponential decay - a linear fade sounds like a click.
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(v.gain, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);

    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + v.dur + 0.02);
  };
})(window.CF = window.CF || {});
