/** In-match overlays: countdown, round result banner, match end, pause menu. */
(function (CF) {
  'use strict';

  const h = CF.util.h;
  const S = CF.STATES;

  CF.Countdown = {
    blocking: false,
    render: function (app) {
      const el = h('div', { class: 'countdown' });
      let shown = null;
      // Non-blocking on purpose: players need to see the arena and their spawn
      // position while the count runs down.
      el.update = function () {
        const t = app.game.countdown - 0.9;   // last 0.9s is the "Go!" beat
        const label = t > 0 ? String(Math.ceil(t)) : 'Go!';
        if (label !== shown) {
          shown = label;
          el.textContent = label;
          el.classList.toggle('go', label === 'Go!');
          // restart the pop animation
          el.style.animation = 'none';
          void el.offsetWidth;
          el.style.animation = '';
          if (CF.Sound) CF.Sound.play(label === 'Go!' ? 'go' : 'beep');
        }
      };
      el.update();
      return el;
    }
  };

  CF.RoundEnd = {
    blocking: false,
    render: function (app) {
      const w = app.game.lastWinner;
      const text = w ? w.name + ' takes the round' : 'Everybody crashed';
      return h('div', { class: 'banner', style: w ? { borderColor: w.color, color: w.color } : {} }, text);
    }
  };

  CF.MatchEnd = {
    blocking: true,
    render: function (app) {
      const game = app.game;
      const standings = game.standings();

      const rows = standings.map((c, i) => h('li', { class: 'standing' + (i === 0 ? ' first' : '') }, [
        h('span', { class: 'place', text: '#' + (i + 1) }),
        h('span', { class: 'swatch', style: { background: c.color, boxShadow: '0 0 10px ' + c.color } }),
        h('span', { class: 'standing-name', text: c.name }),
        h('span', { class: 'standing-sub', text: c.roundsWon + ' round' + (c.roundsWon === 1 ? '' : 's') + ' won' }),
        h('span', { class: 'score-value', text: c.score })
      ]));

      const history = game.history.length
        ? h('div', { class: 'history' }, [
            h('h2', { class: 'section', text: 'This session' }),
            h('div', { class: 'row' }, game.history.map(r =>
              h('span', { class: 'hist-chip', style: { borderColor: r.winnerColor, color: r.winnerColor },
                          title: 'Round ' + r.round + ': ' + r.winnerName, text: r.winnerName })))
          ])
        : null;

      return h('div', { class: 'panel wide' }, [
        h('h1', { class: 'title', text: (standings[0] ? standings[0].name : 'Nobody') + ' wins the match' }),
        h('p', { class: 'subtitle', text: 'First to ' + game.targetScore + ' · ' + game.roundNumber + ' round' + (game.roundNumber === 1 ? '' : 's') + ' played' }),
        h('ul', { class: 'standings' }, rows),
        history,
        h('div', { class: 'row', style: { marginTop: '22px' } }, [
          h('button', { class: 'btn ghost', text: 'Main Menu', onclick: () => game.quitMatch(S.MENU) }),
          h('button', {
            class: 'btn', text: game.matchMode === 'local' ? 'Back to Lobby' : 'Change Setup',
            onclick: () => game.quitMatch(game.matchMode === 'local' ? S.LOBBY : S.SOLO_SETUP)
          }),
          h('span', { class: 'spacer' }),
          h('button', { class: 'btn primary', text: 'Rematch', onclick: () => app.rematch() })
        ])
      ]);
    }
  };

  CF.PauseMenu = {
    blocking: true,
    render: function (app) {
      const game = app.game;
      return h('div', { class: 'panel' }, [
        h('h1', { class: 'title', text: 'Paused' }),
        h('p', { class: 'subtitle', text: 'Round ' + game.roundNumber + ' · first to ' + game.targetScore }),
        h('div', { class: 'stack' }, [
          h('button', { class: 'btn primary block', text: 'Resume', onclick: () => game.togglePause() }),
          h('button', { class: 'btn block', text: 'Restart Match', onclick: () => app.rematch() }),
          h('button', { class: 'btn block', text: 'Settings', onclick: () => app.openSettings(S.PAUSED) }),
          h('button', {
            class: 'btn ghost block danger',
            text: game.matchMode === 'local' ? 'Quit to Lobby' : 'Quit to Menu',
            onclick: () => game.quitMatch(game.matchMode === 'local' ? S.LOBBY : S.MENU)
          })
        ])
      ]);
    }
  };
})(window.CF = window.CF || {});
