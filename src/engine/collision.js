/**
 * Trail collision.
 *
 * Every committed trail segment is bucketed into a uniform grid so a head only
 * ever tests against the handful of segments physically near it. Naive O(n^2)
 * point checks are fine for one short round but fall over with 6 curves x
 * ~10k segments each, so we pay the (small) bucketing cost up front.
 *
 * Segments are short (roughly one fixed-timestep of travel, ~1px) so each one
 * lands in one or two cells and insertion stays cheap.
 */
(function (CF) {
  'use strict';

  const CELL = 24; // px - a little larger than the biggest plausible trail width

  CF.SpatialGrid = class SpatialGrid {
    constructor(width, height, cell) {
      this.cell = cell || CELL;
      this.cols = Math.ceil(width / this.cell) + 1;
      this.rows = Math.ceil(height / this.cell) + 1;
      this.buckets = new Array(this.cols * this.rows);
    }

    clear() { this.buckets = new Array(this.cols * this.rows); }

    _index(cx, cy) { return cy * this.cols + cx; }

    _cellRange(minX, minY, maxX, maxY) {
      return {
        x0: CF.util.clamp(Math.floor(minX / this.cell), 0, this.cols - 1),
        y0: CF.util.clamp(Math.floor(minY / this.cell), 0, this.rows - 1),
        x1: CF.util.clamp(Math.floor(maxX / this.cell), 0, this.cols - 1),
        y1: CF.util.clamp(Math.floor(maxY / this.cell), 0, this.rows - 1)
      };
    }

    insert(seg) {
      const pad = seg.r;
      const r = this._cellRange(
        Math.min(seg.x1, seg.x2) - pad, Math.min(seg.y1, seg.y2) - pad,
        Math.max(seg.x1, seg.x2) + pad, Math.max(seg.y1, seg.y2) + pad
      );
      for (let cy = r.y0; cy <= r.y1; cy++) {
        for (let cx = r.x0; cx <= r.x1; cx++) {
          const i = this._index(cx, cy);
          const b = this.buckets[i];
          if (b) b.push(seg); else this.buckets[i] = [seg];
        }
      }
    }

    /** Invoke cb(seg) for every segment in cells overlapping the circle. */
    query(x, y, radius, cb) {
      const r = this._cellRange(x - radius, y - radius, x + radius, y + radius);
      for (let cy = r.y0; cy <= r.y1; cy++) {
        for (let cx = r.x0; cx <= r.x1; cx++) {
          const b = this.buckets[this._index(cx, cy)];
          if (!b) continue;
          for (let i = 0; i < b.length; i++) {
            if (cb(b[i]) === false) return; // early-out on a hit
          }
        }
      }
    }
  };

  /**
   * Does this curve's head overlap any solid trail?
   *
   * Two exemptions matter:
   *  - the curve's own freshly-laid segments (its head is *touching* them by
   *    construction), skipped by comparing travelled distance
   *  - everything, while ghost mode is active
   */
  CF.hitsTrail = function (curve, grid) {
    if (curve.mods.ghost > 0) return false;

    const hr = curve.headRadius();
    // Ignore own segments laid within this many px of travel behind the head.
    const immuneDist = hr * 2 + 4;
    let hit = false;

    grid.query(curve.x, curve.y, hr + 6, function (seg) {
      if (seg.ownerId === curve.id && curve.distance - seg.d < immuneDist) return;
      const reach = hr + seg.r - 0.65; // slightly forgiving, avoids "phantom" deaths
      if (CF.util.pointSegDistSq(curve.x, curve.y, seg.x1, seg.y1, seg.x2, seg.y2) <= reach * reach) {
        hit = true;
        return false;
      }
    });
    return hit;
  };
})(window.CF = window.CF || {});
