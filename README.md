# Aim Games

Quick aim and reaction warm-ups in the browser. Plain HTML, CSS and JavaScript: no build step, no dependencies.

**Play:** https://dhoxh.github.io/aim-games/

## Catalog

| Skill | Entries |
| --- | --- |
| Reaction | **Reaction:** click when the screen turns yellow. **Flick:** snap to a ball and click it. |
| Clicking | **Tiny Targets**, **Tile Frenzy**, **Ballsheet**, **Ballsheet Wall**, **Don't Tap**, **Patterns** |
| Tracking | **Tracking** (mixed), **Rhythmic**, **Sporadic**, **Eyes Only** |
| Numbers | **Schulte**, **Schulte Frenzy** (three numbers at a time), **Schulte Blind** |

Every entry has its own link, such as https://dhoxh.github.io/aim-games/#tiny.

## Controls

`Space` start, continue or restart · `R` restart · `Esc` customize · `H` catalog · `1`–`9` open one of the first nine entries

## Customizing

Open **Customize**. Each game has its own rules. **Look & crosshair** applies everywhere: background, board and target colors, target opacity, sound, and the crosshair (ball, dot, ring, two pluses or the normal arrow, with adjustable size, color, outline and opacity). Any game can also use its own crosshair; Tiny Targets starts with the plus.

Everything is saved in your browser. Personal bests are kept separately for each set of rules, so changing the ball size starts a new record, while changing a color does not.

## Running locally

```bash
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

## Adding a game

1. Create `js/games/yourgame.js`. It exports a name, a list of settings and a `play` function; the page provides the settings panel, crosshair, timers, sounds, results and records. `js/games/tiny.js` is a short example.
2. Add it to `js/catalog.js`: once in the list of games, and once per catalog entry. An entry can preset a mode.

## Credits

Ballsheet, Don't Tap and Schulte are written from scratch, based on the rules of these games:

- [BallSheet](https://github.com/helloimxtal/ballsheet) by dphdmn
- [donttap](https://github.com/donttap/donttap) by Sentero-esp12
- [Schulte Tables](https://github.com/qqwref/schulte) by qqwref, from [drafterleo's version](https://github.com/drafterleo/schulte)
