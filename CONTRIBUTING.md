# Making an aiming game

Anyone can add to this. You need a text editor, a browser and basic JavaScript. If you don't code, [open an issue](https://github.com/dhoxh/aim-games/issues) and describe the game you want.

- [What makes a good game](#what-makes-a-good-game)
- [Add an Aimle scenario](#add-an-aimle-scenario) (a few numbers)
- [Build a game](#build-a-game) (about 30 lines)
- [Reference](#reference)
- [Before you share it](#before-you-share-it)

## What makes a good game

**Train one skill.** Reaction, flicking, clicking, tracking or searching. If you need "and" to describe it, it may be two games.

**Explain it in one sentence.** The start card shows a goal and how it's scored. If the goal doesn't fit on one line, simplify the game.

**Let the player start it.** Nothing counts until they click. Start the clock on their first hit, or give them at least a second before the first target.

**Keep the play area clear.** Never put text where a target can appear. Times and scores go in the top bar.

**Make misses count.** Show accuracy at the end, but don't end the run on a miss by default. Offer stricter rules as a setting.

**Make it fair on any screen.** Place targets as a share of the board, keep them fully inside it, and don't let one appear under the cursor or where the last one was.

**Make everything adjustable.** Size, speed, number, time and area should all be settings, with defaults that feel good right away.

**Match the look.** Black targets on light grey, and one red ball for the player. Use the shared colors, so a player's own colors work in your game too.

**Keep it fast.** A game should need about 1 ms per frame. Don't measure the page or rebuild elements while playing.

## Add an Aimle scenario

This is the easiest way to contribute. Each daily challenge picks one scenario from a list in `js/games/aimle.js`. This line adds a new one to the Float list:

```js
floats('Snowfall', 'Lots of small ones, drifting slowly.', () => ({ move: 'drift', count: near(8, 10), size: near(24, 32, 2), speed: near(100, 150, 10) })),
```

That is a title, one sentence about it, and the settings. `near(8, 10)` picks a whole number from 8 to 10, and `near(24, 32, 2)` picks in steps of 2. The date decides the picks, so everyone gets the same game that day.

There is one helper per challenge: `flick`, `floats`, `pills` (tracking) and `attack` (defend). Click challenges are written out in full, because they use several games. Every setting has to exist in that game and stay inside its range.

Adding a scenario changes which ones come up on other days, including today, so it's best merged just after midnight.

## Build a game

This is a complete game: a ball that jumps from side to side. Save it as `js/games/sides.js`.

```js
import { rand, ball, pointIn, distance } from '../util.js';
import { RUSH_SETTINGS, rushScore, rushHow, rush } from '../rush.js';

export default {
  id: 'sides',
  name: 'Side to Side',
  score: rushScore('target'),
  how: rushHow('Click the ball. It jumps to the other side each time.'),

  settings: [
    ...RUSH_SETTINGS,
    'Target',
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 200, step: 2, unit: 'px', def: 40 },
  ],

  play(ctx) {
    const { s, board } = ctx, target = ball(s.size);
    let side = -1;

    function jump() {
      side = -side;
      target.move(board.clientWidth * (0.5 + side * 0.35), board.clientHeight * rand(0.2, 0.8));
    }
    jump();
    board.append(target);

    rush(ctx, 'target', e => distance(pointIn(e, board), target) <= s.size / 2 && target, jump);
  },
};
```

`rush` runs any "hit as many as you can" game: the clock, hits, misses, sounds and results. You give it a way to find the target under the pointer, and a way to move that target once it's hit. For anything else, use `ctx` directly, as in `js/games/tracking.js` or `js/games/defend.js`.

### Put it on the site

1. **`js/catalog.js`:** import your game, add it to the list that starts `for (const game of [`, and add an entry to a section of `CATALOG`:

   ```js
   entry('sides', sides, 'Side to Side', 'Left, right, left', dot(28, 50, 14, 0.2) + dot(132, 50, 14) + red(132, 50)),
   ```

   That is the link (`#sides`), the game, its name, a short hint and a thumbnail. Thumbnails are 160 by 100. Draw bold black shapes that fill the frame, one red ball, and fading copies for movement.

2. **`index.html`:** add your file to the import map and to the `modulepreload` list, like the ones already there.

3. **Run `./stamp.sh`.** It tags every file with a new version, so nobody's browser mixes old cached files with new ones. Do this before every commit that changes a script or the stylesheet.

Then start a local server and open http://localhost:8000/#sides:

```bash
python3 -m http.server
```

### Modes

If a game has several modes, make the mode a `select` setting with `quick: true`, which also puts it in the top bar. To list a mode in the catalog, give it an entry with the mode as the last argument, such as `{ mode: 'frenzy' }`.

If one mode has an entry, every mode needs one. Only use that argument for modes, not for other settings such as a smaller size: the player can change those, and then no entry would match.

## Reference

### What a game exports

| Field | What it is |
| --- | --- |
| `id` | Unique, and never changed later. Settings and records are stored under it. |
| `name` | Shown in the top bar |
| `score(s)` | `{ lower, format }`: whether a lower score is better, and how to write one |
| `how(s)` | `[goal, scoring]`: the two lines on the start card |
| `settings` | The settings list, below |
| `play(ctx)` | Runs the game |
| `crosshair` | Optional: a crosshair to start with, such as `'plus'` |
| `usesCursorSize(s)` | Optional: `true` if a bigger cursor makes the game easier, so its size gets its own record |
| `credit` | Optional: `{ name, by, url }` of the game yours is based on |

### Settings

A string starts a section. An object is a setting:

| Field | What it is |
| --- | --- |
| `key`, `label`, `def` | Its name in code, its name on screen, and its default |
| `type` | `'range'` (with `min`, `max`, `step`, `unit`), `'select'` (with `options: [[value, label], ...]`), `'toggle'` or `'color'` |
| `when(s)` | Optional: only show it when this is true |
| `look: true` | It only changes how things look, so the player keeps their record |
| `quick: true` | Also show it in the top bar (`select` and `range` only) |

Records are kept per set of rules. If you change a default later, old records no longer match it, so choose defaults with care.

### What `play` gets

| `ctx.` | What it does |
| --- | --- |
| `s` | The current settings |
| `board` | The element to draw in. It's emptied for you. |
| `cursorRadius` | Half the cursor's size, or 0 for a plus or arrow |
| `on(target, type, fn)` | Listens for an event until the run ends |
| `loop(fn)` | Calls `fn(time)` every frame until the run ends |
| `wait(ms, fn)` | A timer that stops with the run |
| `hud({ Score: 3 })` | Sets values in the top bar |
| `note(text)` | Sets the line under the board |
| `sound('hit')` | Plays `'hit'` or `'miss'` |
| `finish(result)` | Ends the run and shows the results |

`finish` takes `value` (the score, or `null` for a failed run, with a `title` saying why), `label`, `rows` as `[[name, value], ...]`, and an optional chart as `series: { name, points: [{ label, value }] }`.

If your game should begin on the start card's click, and not on the first hit, return `{ begin }` from `play`.

### Helpers in `js/util.js`

- `ball(size, height, moving)` makes a target. A taller one is a pill. Pass `true` for `moving` if it moves every frame, so the GPU can slide it without redrawing.
- `target.move(x, y)` places its center on the board.
- `pointIn(event, board)` is where the pointer is on the board. `distance` and `distanceTo` (for pills) measure to a target.
- `placeOf(board)` gives the board's size without slowing the game down. Use it inside `loop`.
- `rand`, `pick` and `shuffle` replace `Math.random()`. Aimle needs them to give everyone the same game.

For colors, use the CSS variables `--target`, `--hit`, `--miss`, `--board`, `--ball` and `--ink`.

## Before you share it

- [ ] The start card makes the goal clear to someone who has never played.
- [ ] It works with every setting at its lowest and highest.
- [ ] It works in a small window and a large one, and in both Firefox and Chrome.
- [ ] Restarting with `R`, leaving mid-run and playing again all work.
- [ ] You ran `./stamp.sh`.

Then open a pull request, and say which skill the game trains.

**Only share your own work.** Everything here is under the [MIT License](LICENSE). You're welcome to base a game on another game's rules, but write the code, art and sounds yourself unless their license allows sharing, and credit the original.
