/**
 * Canvas rendering.
 *
 * Trails are the expensive part, so they live on an offscreen canvas that we
 * only ever *add* to: each frame we stroke the handful of segments produced
 * since the last frame, then blit the whole layer in one drawImage. A full
 * repaint (`redrawAll`) only happens on the rare events that invalidate
 * history - a death dimming a trail, the "clear own trail" powerup, a resize.
 */
(function (CF) {
  'use strict';

  CF.Renderer = class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.trail = document.createElement('canvas');
      this.trailCtx = this.trail.getContext('2d');
      this.particles = [];
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.time = 0;
    }

    setArena(arena) {
      this.arena = arena;
      const dpr = this.dpr;
      [this.canvas, this.trail].forEach(c => {
        c.width = Math.round(arena.width * dpr);
        c.height = Math.round(arena.height * dpr);
      });
      this.canvas.style.aspectRatio = arena.width + ' / ' + arena.height;
      [this.ctx, this.trailCtx].forEach(c => {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.lineCap = 'round';
        c.lineJoin = 'round';
      });
      this.clearTrails();
    }

    clearTrails() {
      this.trailCtx.save();
      this.trailCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.trailCtx.clearRect(0, 0, this.trail.width, this.trail.height);
      this.trailCtx.restore();
    }

    _styleFor(seg, curveAlpha) {
      let alpha = curveAlpha;
      if (seg.faded) alpha *= 0.18;   // trail laid while invisible, revealed later
      return { alpha: alpha, color: seg.color, width: seg.r * 2 };
    }

    /** Stroke a list of segments, batching contiguous same-style runs. */
    _strokeSegments(segs, alphaFor) {
      const ctx = this.trailCtx;
      let open = false, curColor = null, curWidth = -1, curAlpha = -1;
      const flush = () => { if (open) { ctx.stroke(); open = false; } };

      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (seg.hidden) { flush(); continue; }
        const st = this._styleFor(seg, alphaFor ? alphaFor(seg) : 1);
        if (!open || st.color !== curColor || st.width !== curWidth || st.alpha !== curAlpha) {
          flush();
          ctx.beginPath();
          ctx.strokeStyle = st.color;
          ctx.lineWidth = st.width;
          ctx.globalAlpha = st.alpha;
          curColor = st.color; curWidth = st.width; curAlpha = st.alpha;
          open = true;
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
        } else if (seg.joinPrev) {
          ctx.lineTo(seg.x2, seg.y2);
        } else {
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
        }
      }
      flush();
      ctx.globalAlpha = 1;
    }

    /** Commit the segments produced by the last simulation batch. */
    commit(segs, curvesById) {
      if (!segs.length) return;
      this._strokeSegments(segs, seg => {
        const c = curvesById && curvesById[seg.ownerId];
        return c && !c.alive ? 0.55 : 1;
      });
    }

    /** Full repaint of every trail. Rare - see the note at the top of the file. */
    redrawAll(curves) {
      this.clearTrails();
      curves.forEach(c => {
        const alpha = c.alive ? 1 : 0.55;
        this._strokeSegments(c.segments, () => alpha);
      });
    }

    // --- particles --------------------------------------------------------

    burst(x, y, color, count) {
      count = count || 26;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = CF.util.rand(28, 190);
        const life = CF.util.rand(0.35, 0.95);
        this.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: life, maxLife: life,
          size: CF.util.rand(1.2, 3.2), color: color
        });
      }
    }

    pickupPop(x, y, color) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        this.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * 90, vy: Math.sin(a) * 90,
          life: 0.45, maxLife: 0.45, size: 2, color: color
        });
      }
    }

    _updateParticles(dt) {
      const ps = this.particles;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life -= dt;
        if (p.life <= 0) { ps.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;   // drag
      }
    }

    // --- frame ------------------------------------------------------------

    draw(scene, dt) {
      const ctx = this.ctx;
      const arena = this.arena;
      this.time += dt;
      this._updateParticles(dt);

      ctx.clearRect(0, 0, arena.width, arena.height);

      // arena floor + border
      ctx.save();
      if (arena.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(arena.cx, arena.cy, arena.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0a0d16';
        ctx.fill();
        ctx.clip();
      } else {
        ctx.fillStyle = '#0a0d16';
        ctx.fillRect(0, 0, arena.width, arena.height);
      }
      ctx.drawImage(this.trail, 0, 0, arena.width, arena.height);
      ctx.restore();

      this._drawPowerups(scene.powerups || []);
      this._drawHeads(scene.curves || []);
      this._drawParticles();
      this._drawBorder(scene);
    }

    _drawBorder(scene) {
      const ctx = this.ctx, arena = this.arena;
      const wrapping = arena.wrap;
      ctx.save();
      ctx.lineWidth = 2;
      // A dashed border reads as "this wall is passable" when wrap is on.
      ctx.setLineDash(wrapping ? [10, 9] : []);
      ctx.strokeStyle = wrapping ? 'rgba(120,200,255,0.45)' : 'rgba(120,140,200,0.35)';
      ctx.shadowColor = wrapping ? 'rgba(80,180,255,0.5)' : 'rgba(90,120,220,0.35)';
      ctx.shadowBlur = 10;
      if (arena.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(arena.cx, arena.cy, arena.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(1, 1, arena.width - 2, arena.height - 2);
      }
      ctx.restore();
    }

    _drawHeads(curves) {
      const ctx = this.ctx;
      ctx.save();
      curves.forEach(c => {
        if (!c.alive) return;
        const r = c.headRadius();
        const pulse = 1 + Math.sin(this.time * 8 + c.x * 0.05) * 0.08;

        ctx.shadowColor = c.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = c.color;
        ctx.globalAlpha = c.mods.ghost > 0 ? 0.55 : 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r * 1.35 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // bright core
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha *= 0.8;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      ctx.restore();
    }

    _drawPowerups(list) {
      const ctx = this.ctx;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      list.forEach(p => {
        const def = p.def;
        const bob = Math.sin(this.time * 3 + p.phase) * 2;
        const y = p.y + bob;
        ctx.save();
        ctx.translate(p.x, y);

        ctx.shadowColor = def.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(8,12,22,0.92)';
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.font = '600 15px system-ui, sans-serif';
        ctx.fillStyle = def.color;
        ctx.fillText(def.glyph, 0, 1);
        ctx.restore();
      });
      ctx.restore();
    }

    _drawParticles() {
      const ctx = this.ctx;
      ctx.save();
      this.particles.forEach(p => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      });
      ctx.restore();
    }
  };
})(window.CF = window.CF || {});
