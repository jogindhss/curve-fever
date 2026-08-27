/**
 * Local multiplayer lobby.
 *
 * The one screen that must never start a match on its own: every path into
 * Countdown from here runs through the Start Match button, and that button is
 * disabled until the roster is genuinely playable (two or more competitors,
 * every human fully bound, no key used twice).
 *
 * Re-render strategy: structural changes (add/remove/type switch) rebuild the
 * whole screen; key captures and typing only run `refreshValidity`, so a name
 * field never loses focus mid-word.
 */
(function (CF) {
  'use strict';

  const h = CF.util.h;
  const W = CF.ui;
  const S = CF.STATES;

  let nextEntryId = 1;

  const Lobby = CF.Lobby = {
    blocking: true,

    /** Roster survives leaving and re-entering the lobby within a session. */
    ensureRoster: function (app) {
      if (app.lobbyRoster) return app.lobbyRoster;
      app.lobbyRoster = [];
      Lobby.addEntry(app, 'human');
      Lobby.addEntry(app, 'human');
      return app.lobbyRoster;
    },

    usedColors: function (app) {
      return app.lobbyRoster.map(e => e.color);
    },

    freeColor: function (app) {
      const used = Lobby.usedColors(app);
      const free = CF.PALETTE.find(p => used.indexOf(p.hex) < 0);
      return (free || CF.util.pick(CF.PALETTE)).hex;
    },

    addEntry: function (app, type) {
      const roster = app.lobbyRoster;
      if (roster.length >= CF.MAX_PLAYERS) return;
      const entry = {
        id: 'e' + (nextEntryId++),
        type: type,
        name: type === 'bot' ? 'Bot ' + (roster.filter(e => e.type === 'bot').length + 1)
                             : 'Player ' + (roster.filter(e => e.type === 'human').length + 1),
        color: Lobby.freeColor(app),
        difficulty: 'normal',
        // Hand out the first preset whose keys nobody has taken yet.
        keys: type === 'human' ? CF.Keys.suggestPreset(roster) : { left: null, right: null }
      };
      roster.push(entry);
      return entry;
    },

    // --- rendering --------------------------------------------------------

    render: function (app) {
      const roster = Lobby.ensureRoster(app);
      Lobby._app = app;

      const list = h('ul', { class: 'roster' }, roster.map(e => Lobby._row(app, e)));

      const addRow = h('div', { class: 'row', style: { marginTop: '12px' } }, [
        h('button', {
          class: 'btn', text: '+ Add Player',
          disabled: roster.length >= CF.MAX_PLAYERS ? true : null,
          onclick: () => { Lobby.addEntry(app, 'human'); Lobby.rerender(app); }
        }),
        h('button', {
          class: 'btn', text: '+ Add Bot',
          disabled: roster.length >= CF.MAX_PLAYERS ? true : null,
          onclick: () => { Lobby.addEntry(app, 'bot'); Lobby.rerender(app); }
        }),
        h('span', { class: 'spacer' }),
        h('span', { class: 'field-hint', text: roster.length + ' / ' + CF.MAX_PLAYERS + ' competitors' })
      ]);

      Lobby._warning = h('p', { class: 'lobby-warning' });
      Lobby._startBtn = h('button', {
        class: 'btn primary', text: 'Start Match',
        onclick: function () {
          if (Lobby.validate(app).ok) Lobby.start(app);
        }
      });

      const panel = h('div', { class: 'panel wide' }, [
        h('h1', { class: 'title', text: 'Local Multiplayer' }),
        h('p', { class: 'subtitle', text: 'One keyboard, up to six curves. Set everyone\'s keys, then start.' }),
        list,
        addRow,
        Lobby._warning,
        h('div', { class: 'row', style: { marginTop: '18px' } }, [
          h('button', { class: 'btn ghost', text: '← Main Menu', onclick: () => app.game.setState(S.MENU) }),
          h('button', { class: 'btn', text: 'Settings', onclick: () => app.openSettings(S.LOBBY) }),
          h('button', { class: 'btn', text: 'How to Play', onclick: () => app.game.setState(S.HOWTO) }),
          h('span', { class: 'spacer' }),
          Lobby._startBtn
        ])
      ]);

      // Defer so the elements are in the document before we paint validity.
      setTimeout(() => Lobby.refreshValidity(app), 0);
      return panel;
    },

    _row: function (app, entry) {
      const roster = app.lobbyRoster;
      const isHuman = entry.type === 'human';

      const swatch = W.colorPicker(
        () => entry.color,
        c => { entry.color = c; },
        () => Lobby.usedColors(app)
      );

      const nameInput = h('input', {
        type: 'text', value: entry.name, maxlength: 14, class: 'name-input',
        oninput: e => { entry.name = e.target.value || 'Player'; }
      });

      const typeSwitch = W.segmented(
        [{ value: 'human', label: 'Human' }, { value: 'bot', label: 'Bot' }],
        entry.type,
        v => {
          entry.type = v;
          if (v === 'human' && !entry.keys.left && !entry.keys.right) {
            entry.keys = CF.Keys.suggestPreset(roster.filter(e => e !== entry));
          }
          Lobby.rerender(app);
        }
      );

      let controls;
      if (isHuman) {
        const onCaptured = function (res) {
          if (res && res.rejected) {
            Lobby.flash(app, CF.Keys.displayName(res.rejected) + ' is reserved by the game.');
          }
          Lobby.refreshValidity(app);
        };
        entry._leftBtn = W.keyButton('Left', () => entry.keys.left, c => { entry.keys.left = c; }, onCaptured);
        entry._rightBtn = W.keyButton('Right', () => entry.keys.right, c => { entry.keys.right = c; }, onCaptured);
        controls = h('div', { class: 'row' }, [entry._leftBtn, entry._rightBtn]);
      } else {
        entry._leftBtn = entry._rightBtn = null;
        controls = W.segmented(
          CF.Bot.DIFFICULTIES.map(d => ({ value: d, label: d[0].toUpperCase() + d.slice(1) })),
          entry.difficulty,
          v => { entry.difficulty = v; }
        );
      }

      return h('li', { class: 'roster-row' }, [
        swatch,
        nameInput,
        typeSwitch,
        h('span', { class: 'spacer' }),
        controls,
        h('button', {
          class: 'btn small ghost danger remove', text: '✕', title: 'Remove',
          onclick: function () {
            app.lobbyRoster = roster.filter(e => e !== entry);
            Lobby.rerender(app);
          }
        })
      ]);
    },

    rerender: function (app) {
      if (CF.Storage) CF.Storage.save();
      app.showScreen(S.LOBBY, true);
    },

    // --- validation -------------------------------------------------------

    /** Everything that can stop a match starting, in one place. */
    validate: function (app) {
      const roster = app.lobbyRoster || [];
      const conflicts = CF.Keys.findConflicts(roster);
      const unbound = roster.filter(e => e.type === 'human' && (!e.keys.left || !e.keys.right));
      const problems = [];

      if (roster.length < 2) problems.push('Add at least two competitors.');
      if (Object.keys(conflicts).length) {
        problems.push('Two players share a key — every binding must be unique.');
      }
      if (unbound.length) {
        problems.push(unbound.map(e => e.name).join(', ') +
          (unbound.length > 1 ? ' still need both keys.' : ' still needs both keys.'));
      }
      return { ok: problems.length === 0, problems: problems, conflicts: conflicts };
    },

    /** Repaint conflict highlighting + the Start button without rebuilding. */
    refreshValidity: function (app) {
      if (!Lobby._startBtn) return;
      const v = Lobby.validate(app);

      (app.lobbyRoster || []).forEach(entry => {
        const bad = v.conflicts[entry.id] || [];
        [['left', entry._leftBtn], ['right', entry._rightBtn]].forEach(([side, btn]) => {
          if (!btn) return;
          if (btn.refresh) btn.refresh();
          btn.classList.toggle('conflict', bad.indexOf(side) >= 0);
        });
      });

      Lobby._startBtn.disabled = !v.ok;
      if (!Lobby._flashing) {
        Lobby._warning.textContent = v.problems[0] || '';
        Lobby._warning.classList.toggle('visible', !!v.problems.length);
      }
    },

    /** Transient message (e.g. a rejected reserved key). */
    flash: function (app, msg) {
      Lobby._flashing = true;
      Lobby._warning.textContent = msg;
      Lobby._warning.classList.add('visible');
      clearTimeout(Lobby._flashTimer);
      Lobby._flashTimer = setTimeout(function () {
        Lobby._flashing = false;
        Lobby.refreshValidity(app);
      }, 2200);
    },

    // --- go ---------------------------------------------------------------

    start: function (app) {
      const roster = app.lobbyRoster.map(e => ({
        name: e.name,
        color: e.color,
        type: e.type,
        difficulty: e.difficulty,
        keys: { left: e.keys.left, right: e.keys.right }
      }));
      if (CF.Storage) CF.Storage.save();
      app.game.startMatch(roster, 'local');
    }
  };
})(window.CF = window.CF || {});
