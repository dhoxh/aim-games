# Aim Games

Quick aim and reaction warm-ups in the browser. Plain HTML, CSS and JavaScript: no build step, no dependencies.

**Play:** https://dhoxh.github.io/aim-games/

## Aimle, the daily game

Five challenges a day, about two minutes: flick, click, float, track and defend. The scenarios are built from the date, so everyone gets the same ones, and they change at midnight in your time zone. Your first run counts, up to 500 points. Each challenge earns a rank, from Bronze to Diamond, and **Share** turns the day into a line of emoji. After that you can replay it for practice.

There is no server. Scores and streaks live in your browser.

## Catalog

| Skill | Entries |
| --- | --- |
| Reaction | **Reaction:** click when the screen turns yellow. **Flick:** snap to a ball and click it. |
| Clicking | **Tiny Targets**, **Tile Frenzy**, **Ballsheet**, **Ballsheet Wall**, **Don't Tap**, **Patterns** |
| Moving | **Float:** targets drift, hop or zigzag while you click them. **Defend:** stop attackers before they reach the blob. |
| Tracking | Keep the crosshair on a pill: **Smooth**, **Jump**, **Flick Track**, **Rhythmic**, **Sporadic**, **Mixed**, **Eyes Only** |
| Numbers | **Schulte**, **Schulte Frenzy** (three numbers at a time), **Schulte Blind** |

Every entry has its own link, such as https://dhoxh.github.io/aim-games/#tiny.

## Controls

`Space` start, continue or restart · `R` restart · `Esc` customize · `H` catalog · `1`–`9` open one of the first nine entries

## Customizing

Open **Customize**. Each game has its own rules. **Mouse & look** applies everywhere: background, board and target colors, target opacity, sound, the FPS counter, and the crosshair (ball, dot, ring, two pluses or the normal arrow, with adjustable size, color, outline and opacity). Any game can also use its own crosshair; Tiny Targets starts with the plus.

### cm/360

Under **Mouse & look**, set Sensitivity to cm/360 and enter your DPI and cm/360. The mouse is locked while you play, and Esc frees it.

The games are flat, so there is no real 360. A short flick moves the crosshair as far as it would near the middle of the screen in a shooter with a 103° field of view.

Everything is saved in your browser. Personal bests are kept separately for each set of rules, so changing the ball size starts a new record, while changing a color does not.

## Running locally

```bash
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

## Adding a game

1. Create `js/games/yourgame.js`. It exports a name, a list of settings and a `play` function; the page provides the settings panel, crosshair, timers, sounds, results and records. `js/games/tiny.js` is a short example.
2. Add it to `js/catalog.js`: once in the list of games, and once per catalog entry. An entry can preset a mode.
3. To use it in Aimle, add scenarios for it in `js/games/aimle.js`.

## Credits

The typeface is [Jost](https://github.com/indestructible-type/Jost), under the SIL Open Font License (`fonts/LICENSE`).

Ballsheet, Don't Tap and Schulte are written from scratch, based on the rules of these games:

- [BallSheet](https://github.com/helloimxtal/ballsheet) by dphdmn
- [donttap](https://github.com/donttap/donttap) by Sentero-esp12
- [Schulte Tables](https://github.com/qqwref/schulte) by qqwref, from [drafterleo's version](https://github.com/drafterleo/schulte)
