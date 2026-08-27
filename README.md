# Curve Fever — local clone

An offline, browser-playable clone of the classic curve game (*Achtung, die Kurve!* / *Zatacka* /
*Curve Fever*). Your curve moves forward on its own, you only choose **left** or **right**, and
everything you have already drawn is a wall.

Two modes, both entirely local:

- **Solo vs Bots** — one to five AI opponents, three difficulty levels.
- **Local Multiplayer** — up to six curves on one keyboard, each with their own turn keys,
  configured in a lobby that never starts a match on its own.

No backend, no build step, no dependencies. Vanilla HTML/CSS/JS on the Canvas 2D API.

**▶ Play it live:** https://jogindhss.github.io/curve-fever/ — _live once GitHub Pages is enabled, see [Deploying](#deploying-to-github-pages)_

![Six curves mid-round, trails filling the arena, with Freeze, Invisible Trail, Jump and Forced Turn power-ups on the field](docs/screenshot.png)

<sub>Six bots, one round, four power-ups on the field. The bright curve is the last one alive; dimmed trails belong to the fallen and are still very much solid.</sub>

---

## Running it locally

Either works — there is nothing to install and nothing to compile.

**Just open it.** Double-click `index.html`. The scripts are plain `<script>` tags on a single
`CF` namespace rather than ES modules, specifically so the game runs from `file://` as well as
over HTTP.

**Or serve the folder,** if you prefer a real origin (needed if you want `localStorage` to persist
reliably in some browsers):

```bash
python3 -m http.server 8000
```

```bash
npx serve .
```

Then visit `http://localhost:8000`.

---

## Controls

| | |
|---|---|
| Steer | Your two assigned keys — that's the whole game |
| `Esc` | Pause / resume, with restart, settings and quit |

Default key presets, handed out in order as players are added to the lobby (all overridable):

| Player | Left | Right |
|---|---|---|
| 1 | `A` | `D` |
| 2 | `←` | `→` |
| 3 | `J` | `L` |
| 4 | `Numpad 4` | `Numpad 6` |
| 5 | `V` | `N` |
| 6 | `1` | `2` |

Bindings use the **physical key position** (`KeyboardEvent.code`), so they behave the same on
QWERTY, AZERTY and Dvorak layouts. `Esc`, `Enter`, `Tab` and the function keys are reserved by the
game and cannot be bound.

---

## The local multiplayer lobby

Everything about a local match is set up here, and **only the Start Match button starts a match** —
nothing auto-starts on load, on adding a player, or on binding the last key.

- **Add Player / Add Bot** up to six competitors total, humans and bots freely mixed. Any row can be
  flipped between Human and Bot; bots get a difficulty picker where humans get key bindings.
- **Names** are editable (default `Player N`), **colours** are auto-assigned distinct and cycle
  through the palette when you click the swatch.
- **Key capture:** click `Left:` or `Right:`, then press the key you want. The button shows what it
  captured. Pressing a reserved key refuses the binding and says why.
- **Live conflict detection:** if a key is already taken by anyone — including the same player's
  other hand — both offending buttons turn red and the reason is spelled out under the roster.
- **Start Match is disabled** until there are at least two competitors, every human has both keys
  bound, and no key is used twice.
- **Settings** and **How to Play** are reachable from the lobby, not just the main menu, and
  **← Main Menu** is always available.

Your roster, names, colours and bindings are remembered between visits via `localStorage`.

---

## Scoring

Classic *Achtung* rules: **every elimination pays +1 point to each curve still alive at that
moment.** Surviving to fourth place out of six is worth real points; the round winner takes
`players − 1` points for a clean sweep.

The match ends when someone reaches the target score **and** leads outright — a tie at the top plays
on. The default target is automatic, `(players − 1) × 5`, and can be pinned to 5/10/15/25 in
settings.

---

## Power-ups

Individually toggleable in settings, and defined in one data-driven registry
(`src/powerups/powerupRegistry.js`) — adding another is one object in that array.

| | Power-up | Hits | Effect |
|---|---|---|---|
| `»` | Speed Up | You | Move much faster |
| `«` | Slow Down | You | Move slower, and steer far more precisely |
| `│` | Thin Trail | You | Thin trail, easier to thread gaps |
| `▊` | Fat Trail | You | Fat trail, walls off more of the arena |
| `◌` | Invisible Trail | You | Trail stops being drawn — still solid |
| `☁` | Ghost Mode | You | Pass straight through every trail |
| `⤴` | Jump | You | Punch an extra-long gap in your trail, instantly |
| `⌫` | Clear My Trail | You | Erase everything you've drawn this round |
| `⇄` | Wall Warp | The arena | Flips wrap-around walls, whichever way they were |
| `⇋` | Confusion | Everyone else | Their left and right keys swap |
| `❄` | Freeze | Everyone else | Locked dead straight, no steering |
| `↻` | Forced Turn | Everyone else | Stuck turning one way |
| `⇘` | Slow Everyone Else | Everyone else | Everyone else crawls |
| `↰` | Sharp Turn | You | Tighter turning circle — carve corners nobody can follow |
| `↝` | Wide Turn | Everyone else | They steer like a truck: huge, sloppy turning circles |
| `∟` | Right Angles | You | Tron mode — tap to snap exactly 90°, no smooth steering |
| `★` | Bonus Points | You | Two free points |

Active effects appear as a chip with a live countdown next to that player's scoreboard row.
Invisible trails reveal as a faint ghost when the effect ends, rather than staying invisible for the
rest of the round — permanent invisibility makes the arena unreadable for everyone.

---

## Settings

Arena size and shape (rectangle or circle), wrap-around walls, target score, curve speed, turn rate
(shown as the resulting turning-circle radius), trail width, trail-gap frequency, power-up spawn
rate and per-power-up on/off, and sound. Reachable from the main menu, the solo setup screen, the
lobby and the pause menu. Arena and speed changes take effect from the next round.

---

## Project layout

```
index.html                  script tags, in load order
src/
  config.js                 tunables, palette, live settings object
  util.js                   maths, hyperscript helper, event emitter
  main.js                   game loop, screen manager, global keys
  engine/
    gameLoop.js             rAF loop with a fixed-timestep accumulator
    curve.js                curve physics, trail segments, gap timing
    collision.js            uniform spatial grid + head/trail hit test
    arena.js                boundaries, shapes, wrap-around
  input/keyBindings.js      key capture, presets, conflict detection
  ai/bot.js                 bot steering and difficulty
  powerups/
    powerupRegistry.js      all power-up definitions
    powerupSpawner.js       spawn placement and pickup detection
  render/renderer.js        layered canvas drawing, particles
  state/
    gameState.js            state machine, rounds, scoring
    storage.js              localStorage persistence
  audio/sound.js            synthesised sound effects
  ui/                       menus, lobby, HUD, overlays, styles.css
```

### Design notes

**Fixed timestep.** Simulation runs at a constant 1/120s step inside an accumulator, decoupled from
rendering, so a 144Hz machine plays identically to a 60Hz one. Frame deltas are clamped to 250ms, so
returning from a stall never fast-forwards the round.

**Trail rendering is incremental.** Committed trails live on an offscreen canvas that is only ever
appended to — each frame strokes just the segments produced since the last one, then blits the layer
in a single `drawImage`. Full repaints are reserved for the rare events that actually invalidate
history: a death dimming a trail, the clear-trail power-up, a resize. Measured at **0.076 ms/frame**
of update + draw with 6 curves and ~14,000 trail segments.

**Collision uses a uniform grid.** Segments are bucketed by position so a head only ever tests
against nearby geometry. A curve's own freshly-laid segments are exempted by *travelled distance*
rather than index count, which keeps the exemption correct when speed or trail width changes
mid-round.

**Bots steer like players.** They dead-reckon three options (left / straight / right) forward and
take the one that survives furthest, then write to the same `input` flags a human keyboard does —
so Confusion, Freeze and Forced Turn affect them exactly as they affect you. Difficulty changes
perception (lookahead, reaction interval, mistake rate), never physics.

**No files, no fetches.** Sound is synthesised with the Web Audio API and there are no image assets,
so the game works from `file://`, offline, with nothing to load.

**Networking is out of scope but not designed out.** Game state lives in `GameState` and is only
read by the renderer and UI; nothing outside the engine mutates simulation state.

---

## Deploying to GitHub Pages

The site is served straight from the repository root — `index.html` is already in the right place,
there is no build step, and no GitHub Actions workflow is needed.

1. Push the repository to GitHub (see below).
2. On GitHub: **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*.
4. Choose branch **`main`** and folder **`/ (root)`**, then **Save**.
5. Wait a minute, then open https://jogindhss.github.io/curve-fever/ — the *Play it live* link at the
   top of this file already points there.

A `.nojekyll` file is included so Pages serves the folder verbatim.

### Pushing this repository

```bash
git remote add origin https://github.com/jogindhss/curve-fever.git
```

```bash
git push -u origin main
```

---

## License

MIT — see [LICENSE](LICENSE).
