/** Small shared helpers. No game logic lives here. */
(function (CF) {
  'use strict';

  const U = CF.util = {};

  U.rand = function (min, max) { return min + Math.random() * (max - min); };
  U.randInt = function (min, max) { return Math.floor(U.rand(min, max + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };

  U.shuffle = function (arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };

  /** Squared distance from point (px,py) to segment (x1,y1)-(x2,y2). */
  U.pointSegDistSq = function (px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
    }
    const cx = x1 + t * dx - px;
    const cy = y1 + t * dy - py;
    return cx * cx + cy * cy;
  };

  /** '#22d3ee' -> 'rgba(34,211,238,alpha)' */
  U.rgba = function (hex, alpha) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  };

  /**
   * Minimal hyperscript helper so the UI modules can build DOM without a
   * template engine. h('div', {class:'x', onclick:fn}, [child, 'text'])
   */
  U.h = function (tag, props, children) {
    const el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      const v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') Object.assign(el.style, v);
      else if (k.indexOf('on') === 0 && typeof v === 'function') {
        el.addEventListener(k.slice(2).toLowerCase(), v);
      } else el.setAttribute(k, v === true ? '' : v);
    });
    U.append(el, children);
    return el;
  };

  U.append = function (el, children) {
    if (children === null || children === undefined || children === false) return el;
    if (Array.isArray(children)) {
      children.forEach(function (c) { U.append(el, c); });
    } else if (children instanceof Node) {
      el.appendChild(children);
    } else {
      el.appendChild(document.createTextNode(String(children)));
    }
    return el;
  };

  /** Tiny pub/sub used by the state machine and UI screens. */
  U.Emitter = class Emitter {
    constructor() { this._handlers = {}; }
    on(evt, fn) {
      (this._handlers[evt] = this._handlers[evt] || []).push(fn);
      return () => this.off(evt, fn);
    }
    off(evt, fn) {
      const list = this._handlers[evt];
      if (!list) return;
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    }
    emit(evt, payload) {
      const list = this._handlers[evt];
      if (!list) return;
      list.slice().forEach(fn => fn(payload));
    }
  };
})(window.CF = window.CF || {});
