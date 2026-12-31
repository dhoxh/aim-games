# Aim Games

Quick aim and reaction warm-ups in the browser. Plain HTML, CSS and JavaScript: no build step, no dependencies.

**Play:** https://dhoxh.github.io/aim-games/

| Game | What you do |
| --- | --- |
| Reaction | **Click:** click when the screen turns yellow. **Flick:** a ball appears, flick to it and click. |
| Tracking | Follow a ball that glides to a rhythm, darts around, or takes turns doing both. Track with the cursor for a score, or with your eyes only. |
| Ballsheet | Eat balls faster than your score drains. |
| Ballsheet Wall | A wall full of balls. Clear it as fast as you can. |
| Don't Tap | Tap the dark tiles and nothing else. Frenzy (30 seconds) or Patterns (clear them all). |
| Tile Frenzy | Three tiles at a time on an invisible 3 × 3 grid. Tap as many as you can. |
| Schulte | Find the numbers in order. Classic, Frenzy (three numbers at a time) or Blind, plus dozens of settings. |

## Controls

`1`–`7` pick a game · `H` home · `Space` start or restart · `R` restart · `Esc` customize

## Customizing

Modes are at the top of each game. For everything else, open **Customize**. Each game has its own rules, and **Look & cursor** applies everywhere: background, board and target colors, target opacity, cursor shape, size, color and opacity, and sound.

Everything is saved in your browser. Personal bests are kept separately for each set of rules, so changing the ball size starts a new record, while changing a color does not.

## Running locally

```bash
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

## Adding a game

Create `js/games/yourgame.js` and add it to `GAMES` in `js/app.js`. A game exports its name, a list of settings and a `play` function; the page provides the settings panel, cursor, timers, sounds, results and records. `js/games/tiles.js` is a short example.

## Credits

Ballsheet, Don't Tap and Schulte are written from scratch, based on the rules of these games:

- [BallSheet](https://github.com/helloimxtal/ballsheet) by dphdmn
- [donttap](https://github.com/donttap/donttap) by Sentero-esp12
- [Schulte Tables](https://github.com/qqwref/schulte) by qqwref, from [drafterleo's version](https://github.com/drafterleo/schulte)
