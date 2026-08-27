/** Main menu, solo-vs-bots setup, and the How to Play screen. */
(function (CF) {
  'use strict';

  const h = CF.util.h;
  const W = CF.ui;
  const S = CF.STATES;

  CF.MainMenu = {
    render: function (app) {
      return h('div', { class: 'panel' }, [
        h('h1', { class: 'title', html: 'Curve <span class="accent">Fever</span>' }),
        h('p', { class: 'subtitle', text: 'Turn left, turn right, stay alive. Everything else is a wall.' }),
        h('div', { class: 'stack' }, [
          h('button', { class: 'btn primary block', text: 'Solo vs Bots',
            onclick: () => app.game.setState(S.SOLO_SETUP) }),
          h('button', { class: 'btn block', text: 'Local Multiplayer',
            onclick: () => app.game.setState(S.LOBBY) }),
          h('button', { class: 'btn block', text: 'Settings',
            onclick: () => app.openSettings(S.MENU) }),
          h('button', { class: 'btn ghost block', text: 'How to Play',
            onclick: () => app.game.setState(S.HOWTO) })
        ])
      ]);
    }
  };

  CF.SoloSetup = {
    render: function (app) {
      const cfg = app.soloConfig;

      const keyRow = h('div', { class: 'row' }, [
        W.keyButton('Left', () => cfg.keys.left, c => { cfg.keys.left = c; }),
        W.keyButton('Right', () => cfg.keys.right, c => { cfg.keys.right = c; })
      ]);

      return h('div', { class: 'panel' }, [
        h('h1', { class: 'title', text: 'Solo vs Bots' }),
        h('p', { class: 'subtitle', text: 'Pick your opposition, then go.' }),

        W.field('Bots', W.segmented(
          [1, 2, 3, 4, 5].map(n => ({ value: n, label: String(n) })),
          cfg.bots, v => { cfg.bots = v; })),

        W.field('Difficulty', W.segmented([
          { value: 'easy', label: 'Easy' },
          { value: 'normal', label: 'Normal' },
          { value: 'hard', label: 'Hard' },
          { value: 'mixed', label: 'Mixed' }
        ], cfg.difficulty, v => { cfg.difficulty = v; }), 'Mixed gives every bot its own level.'),

        W.field('Your keys', keyRow),

        h('div', { class: 'row', style: { marginTop: '22px' } }, [
          h('button', { class: 'btn ghost', text: '← Menu', onclick: () => app.game.setState(S.MENU) }),
          h('button', { class: 'btn', text: 'Settings', onclick: () => app.openSettings(S.SOLO_SETUP) }),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn primary', text: 'Start Match', onclick: () => CF.SoloSetup.start(app) })
        ])
      ]);
    },

    start: function (app) {
      const cfg = app.soloConfig;
      const roster = [{
        name: cfg.name, color: CF.PALETTE[0].hex, type: 'human', keys: {
          left: cfg.keys.left, right: cfg.keys.right
        }
      }];
      for (let i = 0; i < cfg.bots; i++) {
        roster.push({
          name: 'Bot ' + (i + 1),
          color: CF.PALETTE[(i + 1) % CF.PALETTE.length].hex,
          type: 'bot',
          difficulty: cfg.difficulty === 'mixed' ? CF.util.pick(CF.Bot.DIFFICULTIES) : cfg.difficulty
        });
      }
      if (CF.Storage) CF.Storage.save();
      app.game.startMatch(roster, 'solo');
    }
  };

  CF.HowTo = {
    render: function (app) {
      const back = app.game.prevState === S.LOBBY ? S.LOBBY : S.MENU;
      return h('div', { class: 'panel' }, [
        h('h1', { class: 'title', text: 'How to Play' }),
        h('ul', { class: 'howto' }, [
          h('li', { html: 'Your curve <b>always moves forward</b>. You only choose left or right.' }),
          h('li', { html: 'Touching <b>any trail</b> — yours or anyone else\'s — ends your round. So does the wall, unless wrap-around is on.' }),
          h('li', { html: 'Every curve briefly <b>stops drawing</b> every few seconds. Those gaps are the only way through a wall of trail.' }),
          h('li', { html: 'Each elimination pays <b>+1 point to everyone still alive</b>. Surviving longer is worth more than getting lucky at the end.' }),
          h('li', { html: 'Grab <b>power-ups</b> for speed, ghosting, invisibility — or to inflict Confusion, Freeze and Forced Turn on everyone else.' }),
          h('li', { html: '<kbd>Esc</kbd> pauses. In local multiplayer, every player gets their own two keys from the lobby.' })
        ]),
        h('div', { class: 'row end', style: { marginTop: '20px' } }, [
          h('button', { class: 'btn primary', text: 'Got it', onclick: () => app.game.setState(back) })
        ])
      ]);
    }
  };
})(window.CF = window.CF || {});
