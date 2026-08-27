/** Small reusable controls shared by the menu, solo setup and lobby screens. */
(function (CF) {
  'use strict';

  const h = CF.util.h;
  const W = CF.ui = CF.ui || {};

  /** Segmented control. options: [{value,label}] */
  W.segmented = function (options, value, onChange) {
    const wrap = h('div', { class: 'seg' });
    options.forEach(function (o) {
      const b = h('button', {
        class: o.value === value ? 'on' : '',
        text: o.label,
        onclick: function () {
          wrap.querySelectorAll('button').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          onChange(o.value);
        }
      });
      wrap.appendChild(b);
    });
    return wrap;
  };

  W.toggle = function (value, onChange) {
    return W.segmented([{ value: true, label: 'On' }, { value: false, label: 'Off' }], !!value, onChange);
  };

  W.field = function (label, control, hint) {
    return h('div', { class: 'field' }, [
      h('div', {}, [h('span', { class: 'field-label', text: label }),
                    hint ? h('span', { class: 'field-hint', text: hint }) : null]),
      control
    ]);
  };

  W.slider = function (opts) {
    const out = h('span', { class: 'num', text: opts.format(opts.value) });
    const input = h('input', {
      type: 'range', min: opts.min, max: opts.max, step: opts.step, value: opts.value,
      oninput: function (e) {
        const v = parseFloat(e.target.value);
        out.textContent = opts.format(v);
        opts.onChange(v);
      }
    });
    return h('div', { class: 'row' }, [input, out]);
  };

  /**
   * "Set Left Key" style button. Clicking arms a one-shot capture; the very
   * next keydown becomes the binding. Reserved keys (Escape, Enter...) are
   * rejected so a player can't bind away their own pause key.
   */
  W.keyButton = function (label, getCode, setCode, onDone) {
    let cancel = null;
    const btn = h('button', { class: 'btn small keybtn' });

    function paint(state) {
      const code = getCode();
      if (state === 'listening') {
        btn.classList.add('listening');
        btn.textContent = 'press a key…';
      } else {
        btn.classList.remove('listening');
        btn.textContent = label + ': ' + CF.Keys.displayName(code);
      }
    }

    btn.addEventListener('click', function () {
      if (cancel) { cancel(); cancel = null; paint(); return; }
      paint('listening');
      cancel = CF.Keys.capture(function (code) {
        cancel = null;
        if (CF.Keys.isReserved(code)) {
          paint();
          onDone && onDone({ rejected: code });
          return;
        }
        setCode(code);
        paint();
        onDone && onDone({ code: code });
      });
    });

    paint();
    btn.refresh = paint;
    return btn;
  };

  /** Colour swatch picker: click cycles to the next unused palette colour. */
  W.colorPicker = function (getColor, setColor, usedColors) {
    const dot = h('button', {
      class: 'color-dot',
      title: 'Change colour',
      style: { background: getColor(), boxShadow: '0 0 10px ' + getColor() },
      onclick: function () {
        const used = usedColors();
        const all = CF.PALETTE.map(p => p.hex);
        const start = all.indexOf(getColor());
        for (let i = 1; i <= all.length; i++) {
          const next = all[(start + i) % all.length];
          if (used.indexOf(next) < 0 || next === getColor()) {
            setColor(next);
            dot.style.background = next;
            dot.style.boxShadow = '0 0 10px ' + next;
            break;
          }
        }
      }
    });
    return dot;
  };
})(window.CF = window.CF || {});
