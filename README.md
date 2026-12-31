# Aim Games

**Aiming games for everyone.** Free, quick to open, and easy to add to.

**Play now:** https://dhoxh.github.io/aim-games/

The goal is to share aiming games with everyone: nothing to install, no account, no ads, and every game adjustable to how you play. Anyone can make one too. [CONTRIBUTING.md](CONTRIBUTING.md) shows how.

## What's here

**Aimle** is the daily game: five challenges, about two minutes. The scenarios are built from the date, so everyone gets the same ones, and they change at midnight in your time zone. Your first run counts, up to 500 points. Each challenge earns a rank, from Bronze to Diamond, and **Share** turns the day into a line of emoji.

The **catalog** has everything else:

| Skill | Games |
| --- | --- |
| Reaction | **Reaction**, **Flick** |
| Moving targets | **Float**, **Defend** |
| Numbers | **Schulte**, **Schulte Frenzy**, **Schulte Blind** |
| Clicking | **Tiny Targets**, **Tile Frenzy**, **Ballsheet**, **Ballsheet Wall**, **Don't Tap**, **Patterns** |
| Tracking | **Smooth**, **Jump**, **Flick Track**, **Rhythmic**, **Sporadic**, **Mixed**, **Eyes Only** |

Every game has its own link to share, such as https://dhoxh.github.io/aim-games/#tiny.

**Controls:** `Space` start, continue or restart · `R` restart · `Esc` customize · `H` catalog

**Customize** changes a game's rules, plus the look, crosshair and sound for the whole site. Personal bests are kept separately for each set of rules. There is no server: scores and settings stay in your browser.

## Make a game

You can help at any size:

- **Have an idea?** [Open an issue](https://github.com/dhoxh/aim-games/issues) and describe it. No code needed.
- **Tune a scenario.** An Aimle scenario is a few numbers on one line.
- **Build a game.** A small one is about 30 lines of JavaScript. The page already handles the start card, settings, crosshair, sound, results and records.

The full guide, with a complete example, is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Where this is going

The website is the first step. The plan is a standalone app written in Rust, with thousands of scenarios.

That app hasn't been started yet. Until then, this site is the place to try ideas quickly and find out which games are worth keeping.

## Run it locally

The site is plain HTML, CSS and JavaScript, with no build step and no dependencies.

```bash
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

## Credits

The code is under the [MIT License](LICENSE). The typeface is [Jost](https://github.com/indestructible-type/Jost), under the SIL Open Font License (`fonts/LICENSE`).

Ballsheet, Don't Tap and Schulte are written from scratch, based on the rules of these games:

- [BallSheet](https://github.com/helloimxtal/ballsheet) by dphdmn
- [donttap](https://github.com/donttap/donttap) by Sentero-esp12
- [Schulte Tables](https://github.com/qqwref/schulte) by qqwref, from [drafterleo's version](https://github.com/drafterleo/schulte)
