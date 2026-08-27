/**
 * Settings screen.
 *
 * Writes straight into CF.settings. Anything arena-shaped only takes effect at
 * the start of the next round, which is called out in the UI so nobody thinks
 * a slider is broken mid-match.
 */
(function (CF) {
  'use strict';

  const h = CF.util.h;
  const W = CF.ui;
  const S = CF.STATES;

  CF.SettingsMenu = {
    blocking: true,
    render: function (app) {
      const s = CF.settings;
      const back = app.settingsReturnTo || S.MENU;

      const gapMid = (s.gapIntervalMin + s.gapIntervalMax) / 2;

      const panel = h('div', { class: 'panel wide' }, [
        h('h1', { class: 'title', text: 'Settings' }),
        h('p', { class: 'subtitle', text: 'Arena and speed changes apply from the next round.' }),

        h('h2', { class: 'section', text: 'Arena' }),
        W.field('Size', W.segmented([
          { value: 'small', label: 'Small' },
          { value: 'medium', label: 'Medium' },
          { value: 'large', label: 'Large' }
        ], s.arenaSize, v => { s.arenaSize = v; app.refreshIdleArena(); })),

        W.field('Shape', W.segmented([
          { value: 'rect', label: 'Rectangle' },
          { value: 'circle', label: 'Circle' }
        ], s.arenaShape, v => { s.arenaShape = v; app.refreshIdleArena(); })),

        W.field('Wrap-around walls', W.toggle(s.wrap, v => { s.wrap = v; app.refreshIdleArena(); }),
          'Off: walls kill. On: you come out the other side.'),

        h('h2', { class: 'section', text: 'Match' }),
        W.field('Target score', W.segmented([
          { value: 'auto', label: 'Auto' },
          { value: 5, label: '5' }, { value: 10, label: '10' },
          { value: 15, label: '15' }, { value: 25, label: '25' }
        ], s.targetScoreMode === 'auto' ? 'auto' : s.targetScore, v => {
          if (v === 'auto') { s.targetScoreMode = 'auto'; }
          else { s.targetScoreMode = 'fixed'; s.targetScore = v; }
        }), 'Auto scales with the number of players: (players − 1) × 5.'),

        h('h2', { class: 'section', text: 'Curves' }),
        W.field('Speed', W.slider({
          min: 70, max: 170, step: 2, value: s.baseSpeed,
          format: v => Math.round(v) + ' px/s',
          onChange: v => { s.baseSpeed = v; }
        })),
        W.field('Turn rate', W.slider({
          min: 1.8, max: 4.5, step: 0.1, value: s.turnRate,
          format: v => 'r ≈ ' + Math.round(s.baseSpeed / v) + ' px',
          onChange: v => { s.turnRate = v; }
        }), 'Shown as the resulting turning circle radius.'),
        W.field('Trail width', W.slider({
          min: 2, max: 8, step: 0.2, value: s.trailWidth,
          format: v => v.toFixed(1) + ' px',
          onChange: v => { s.trailWidth = v; }
        })),
        W.field('Gap frequency', W.slider({
          min: 1.2, max: 7, step: 0.1, value: gapMid,
          format: v => 'every ~' + v.toFixed(1) + ' s',
          onChange: v => { s.gapIntervalMin = v * 0.7; s.gapIntervalMax = v * 1.4; }
        }), 'How often a curve stops drawing and leaves a hole.'),

        CF.SettingsMenu._powerupSection(app),

        h('h2', { class: 'section', text: 'Presentation' }),
        W.field('Sound', W.toggle(s.sound, v => {
          s.sound = v;
          if (CF.Sound) CF.Sound.setEnabled(v);
        })),

        h('div', { class: 'row', style: { marginTop: '24px' } }, [
          h('button', {
            class: 'btn ghost danger', text: 'Reset to defaults',
            onclick: function () {
              CF.resetSettings();
              app.refreshIdleArena();
              app.showScreen(S.SETTINGS, true);
            }
          }),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn primary', text: 'Done', onclick: () => app.closeSettings() })
        ])
      ]);
      return panel;
    },

    /** Per-powerup checkboxes; only rendered once the registry module exists. */
    _powerupSection: function (app) {
      const s = CF.settings;
      if (!CF.PowerupRegistry) return null;

      const grid = h('div', { class: 'pu-grid' }, CF.PowerupRegistry.all.map(def => {
        const on = s.enabledPowerups[def.id] !== false;
        const cell = h('label', { class: 'pu-cell' + (on ? ' on' : ''), title: def.description }, [
          h('input', {
            type: 'checkbox', checked: on ? true : null,
            onchange: function (e) {
              s.enabledPowerups[def.id] = e.target.checked;
              cell.classList.toggle('on', e.target.checked);
            }
          }),
          h('span', { class: 'pu-glyph', style: { color: def.color, borderColor: def.color }, text: def.glyph }),
          h('span', {}, [
            h('span', { class: 'pu-name', text: def.name }),
            h('span', { class: 'pu-target', text: CF.PowerupRegistry.targetLabel(def) })
          ])
        ]);
        return cell;
      }));

      return h('div', {}, [
        h('h2', { class: 'section', text: 'Power-ups' }),
        W.field('Power-ups', W.toggle(s.powerupsOn, v => { s.powerupsOn = v; })),
        W.field('Spawn rate', W.slider({
          min: 1.5, max: 12, step: 0.5, value: (s.powerupSpawnMin + s.powerupSpawnMax) / 2,
          format: v => 'every ~' + v.toFixed(1) + ' s',
          onChange: v => { s.powerupSpawnMin = v * 0.6; s.powerupSpawnMax = v * 1.4; }
        })),
        h('div', { class: 'row', style: { margin: '4px 0 8px' } }, [
          h('button', { class: 'btn small ghost', text: 'All on', onclick: function () {
            CF.PowerupRegistry.all.forEach(d => { s.enabledPowerups[d.id] = true; });
            app.showScreen(S.SETTINGS, true);
          } }),
          h('button', { class: 'btn small ghost', text: 'All off', onclick: function () {
            CF.PowerupRegistry.all.forEach(d => { s.enabledPowerups[d.id] = false; });
            app.showScreen(S.SETTINGS, true);
          } })
        ]),
        grid
      ]);
    }
  };
})(window.CF = window.CF || {});
