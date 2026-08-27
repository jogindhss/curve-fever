/**
 * requestAnimationFrame loop with a fixed-timestep accumulator.
 *
 * Simulation runs at a constant STEP regardless of the display refresh rate, so
 * a 144Hz machine plays exactly like a 60Hz one. Rendering happens once per
 * animation frame with whatever state the last update produced.
 */
(function (CF) {
  'use strict';

  CF.GameLoop = class GameLoop {
    constructor(opts) {
      this.step = opts.step || (1 / 120);
      this.update = opts.update;
      this.render = opts.render;
      this.maxFrame = 0.25;      // never simulate more than 250ms of catch-up
      this.running = false;
      this.accumulator = 0;
      this.last = 0;
      this._frame = this._frame.bind(this);

      // rolling FPS estimate for the debug readout
      this.fps = 0;
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.last = performance.now();
      this.accumulator = 0;
      requestAnimationFrame(this._frame);
    }

    stop() { this.running = false; }

    _frame(now) {
      if (!this.running) return;
      let delta = (now - this.last) / 1000;
      this.last = now;
      if (delta > this.maxFrame) delta = this.maxFrame;

      this.accumulator += delta;
      let steps = 0;
      while (this.accumulator >= this.step && steps < 240) {
        this.update(this.step);
        this.accumulator -= this.step;
        steps++;
      }

      this._fpsAccum += delta;
      this._fpsFrames++;
      if (this._fpsAccum >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsAccum);
        this._fpsAccum = 0;
        this._fpsFrames = 0;
      }

      this.render(delta);
      requestAnimationFrame(this._frame);
    }
  };
})(window.CF = window.CF || {});
