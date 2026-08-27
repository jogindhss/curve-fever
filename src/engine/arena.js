/**
 * Arena boundaries.
 *
 * Two shapes are supported: a rectangle (default) and a circle (settings
 * stretch option). Both understand the wrap-around toggle, which teleports a
 * curve to the opposite side instead of killing it. Wrapping must also tell the
 * caller to break the trail, otherwise we'd draw a segment straight across the
 * whole arena.
 */
(function (CF) {
  'use strict';

  CF.Arena = class Arena {
    constructor(width, height, opts) {
      opts = opts || {};
      this.width = width;
      this.height = height;
      this.shape = opts.shape === 'circle' ? 'circle' : 'rect';
      this.wrap = !!opts.wrap;
      this.cx = width / 2;
      this.cy = height / 2;
      // Inset a little so the circle never touches the canvas edge.
      this.radius = Math.min(width, height) / 2 - 6;
    }

    /**
     * True when a curve head of the given radius has left the playfield.
     * Only meaningful when wrapping is off - with wrap on we teleport instead.
     */
    outOfBounds(x, y, r) {
      if (this.shape === 'circle') {
        const dx = x - this.cx, dy = y - this.cy;
        return Math.sqrt(dx * dx + dy * dy) + r >= this.radius;
      }
      return x - r <= 0 || y - r <= 0 || x + r >= this.width || y + r >= this.height;
    }

    /**
     * Teleport `p` (an object with x/y) to the opposite side if it has crossed
     * the boundary. Returns true when a teleport happened so the caller can
     * start a fresh trail stroke.
     */
    applyWrap(p) {
      if (this.shape === 'circle') {
        const dx = p.x - this.cx, dy = p.y - this.cy;
        if (Math.sqrt(dx * dx + dy * dy) < this.radius) return false;
        // Come back in through the diametrically opposite point.
        p.x = this.cx - dx;
        p.y = this.cy - dy;
        return true;
      }
      let wrapped = false;
      if (p.x < 0)            { p.x += this.width;  wrapped = true; }
      else if (p.x > this.width)  { p.x -= this.width;  wrapped = true; }
      if (p.y < 0)            { p.y += this.height; wrapped = true; }
      else if (p.y > this.height) { p.y -= this.height; wrapped = true; }
      return wrapped;
    }

    /** Random point inside the arena, kept `margin` away from the wall. */
    randomPoint(margin) {
      margin = margin || 40;
      if (this.shape === 'circle') {
        // sqrt() keeps the distribution uniform over the disc area
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * Math.max(0, this.radius - margin);
        return { x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r };
      }
      return {
        x: CF.util.rand(margin, this.width - margin),
        y: CF.util.rand(margin, this.height - margin)
      };
    }

    /**
     * A spawn point plus a heading that points roughly inwards, so nobody
     * starts by immediately driving into a wall.
     */
    randomSpawn(margin) {
      const p = this.randomPoint(margin || Math.min(this.width, this.height) * 0.18);
      const towardCentre = Math.atan2(this.cy - p.y, this.cx - p.x);
      p.heading = towardCentre + CF.util.rand(-Math.PI / 3, Math.PI / 3);
      return p;
    }
  };
})(window.CF = window.CF || {});
