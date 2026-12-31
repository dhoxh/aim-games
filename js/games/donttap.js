import { pick, shuffle, clamp, mean, el, fmtMs, fmtTime } from '../util.js';

const frenzy = s => s.mode === 'frenzy', patterns = s => s.mode === 'patterns';

export default {
  id: 'donttap',
  name: "Don't Tap",
  hint: 'Tap the dark tiles. Only the dark tiles.',
  credit: { name: 'donttap', by: 'Sentero-esp12', url: 'https://github.com/donttap/donttap' },
  thumb: '<rect class="b" x="18" y="18" width="64" height="64"/><path class="t" d="M34 18h16v16H34zM66 34h16v16H66zM18 66h16v16H18z"/><path class="g" d="M18 18h64v64H18zM34 18v64M50 18v64M66 18v64M18 34h64M18 50h64M18 66h64"/><circle class="c" cx="42" cy="26" r="5"/>',
  score: s => frenzy(s) ? { lower: false, format: v => `${v} ${v === 1 ? 'point' : 'points'}` } : { lower: true, format: fmtTime },

  settings: [
    'Run',
    { key: 'mode', label: 'Mode', type: 'select', def: 'frenzy', quick: true, options: [['frenzy', 'Frenzy'], ['patterns', 'Patterns']] },
    { key: 'time', label: 'Time', type: 'range', min: 5, max: 300, step: 5, unit: 's', def: 30, when: frenzy },
    { key: 'tiles', label: 'Dark tiles', type: 'range', min: 1, max: 20, step: 1, def: 3, when: frenzy },
    { key: 'count', label: 'Patterns', type: 'range', min: 1, max: 200, step: 1, def: 15, when: patterns },
    { key: 'patternTiles', label: 'Tiles per pattern', type: 'range', min: 1, max: 20, step: 1, def: 4, when: patterns },
    { key: 'grid', label: 'Grid', type: 'range', min: 2, max: 12, step: 1, def: 4 },
    { key: 'strict', label: 'A wrong tap ends the run', type: 'toggle', def: true },
    { key: 'combo', label: 'Speed bonus (up to 5 points a tap)', type: 'toggle', def: true, when: frenzy },
    { key: 'comboGain', label: 'Bonus gained per tap', type: 'range', min: 1, max: 50, step: 1, unit: '%', def: 8, when: s => frenzy(s) && s.combo },
    { key: 'comboDrain', label: 'Bonus lost per second', type: 'range', min: 0, max: 100, step: 1, unit: '%', def: 30, when: s => frenzy(s) && s.combo },
    'Board',
    { key: 'zoom', label: 'Zoom', type: 'range', min: 10, max: 100, step: 2, unit: '%', def: 80, look: true, quick: true },
    { key: 'gap', label: 'Gap', type: 'range', min: 0, max: 30, step: 1, unit: 'px', def: 0, look: true },
    { key: 'round', label: 'Roundness', type: 'range', min: 0, max: 50, step: 1, unit: '%', def: 0, look: true },
  ],

  play({ s, board, ...ctx }) {
    const cells = Array.from({ length: s.grid ** 2 }, () => el('div', { className: 'cell' }));
    const grid = el('div', { className: 'grid' }, ...cells);
    for (const [name, value] of [['size', `calc(min(100cqw - 8px, 100cqh - 2px) * ${s.zoom / 100})`], ['n', s.grid], ['gap', `${s.gap}px`], ['round', `${s.round}%`]]) grid.style.setProperty(`--${name}`, value);
    board.append(grid);

    const timed = frenzy(s), taps = [];
    let started, lastTap, lastFrame, score = 0, bonus = 0, misses = 0, left = s.count, patternStart, clock = 0;

    const dark = () => cells.filter(c => c.dark);
    const setDark = (cell, on) => { cell.dark = on; cell.classList.toggle('dark', on); };
    const deal = n => shuffle([...cells]).slice(0, clamp(n, 1, cells.length)).forEach(c => setDark(c, true));
    const points = () => s.combo ? clamp(Math.ceil(bonus / 20), 1, 5) : 1;

    // Frenzy needs one empty cell for a tapped tile to move to.
    deal(timed ? Math.min(s.tiles, cells.length - 1) : s.patternTiles);
    status();
    ctx.note('Tap a dark tile to start');

    function status() {
      ctx.hud(timed
        ? { Time: `${Math.max(0, s.time - clock).toFixed(1)} s`, Score: score, ...(s.combo && { 'Per tap': points() }) }
        : { Time: `${clock.toFixed(1)} s`, Left: left });
    }

    function frame(t) {
      clock = Math.max(0, (t - started) / 1000);
      bonus = Math.max(0, bonus - s.comboDrain * Math.max(0, t - lastFrame) / 1000);
      lastFrame = t;
      status();
      if (timed && clock >= s.time) end();
    }

    function tap(cell, now) {
      if (!cell.dark) {
        if (started === undefined) return;
        misses++;
        ctx.sound('miss');
        cell.animate([{ background: 'var(--miss)' }, {}], 400);
        return s.strict ? end(true) : undefined;
      }
      if (started === undefined) {
        started = lastFrame = patternStart = now;
        ctx.note('');
        ctx.loop(frame);
      } else if (timed) taps.push(now - lastTap);
      lastTap = now;
      ctx.sound('hit');

      if (timed) {
        const empty = cells.filter(c => !c.dark); // so it never lands where it just was
        setDark(cell, false);
        setDark(pick(empty), true);
        bonus = Math.min(100, bonus + s.comboGain);
        score += points();
      } else {
        setDark(cell, false);
        if (!dark().length) {
          taps.push(now - patternStart);
          patternStart = now;
          clock = (now - started) / 1000;
          if (--left === 0) return end();
          deal(s.patternTiles);
        }
      }
      status();
    }

    function end(missed) {
      const speed = taps.length ? mean(taps) : null, done = s.count - left;
      if (timed) {
        ctx.finish({
          value: score,
          label: missed ? 'Wrong tile' : 'Time up',
          rows: [['Tiles', taps.length + 1], ['Average per tile', speed ? fmtMs(speed) : '–'], ['Points per tile', (score / (taps.length + 1)).toFixed(1)], ['Wrong taps', misses]],
          series: { name: 'Time per tile', points: taps.map((value, i) => ({ label: `Tile ${i + 2}`, value })) },
        });
      } else {
        ctx.finish({
          value: missed ? null : clock * 1000,
          title: missed ? `${left} left` : undefined,
          label: missed ? 'Wrong tile' : `${s.count} patterns`,
          rows: [['Patterns', done], ['Average per pattern', speed ? fmtMs(speed) : '–'], ['Wrong taps', misses]],
          series: { name: 'Time per pattern', points: taps.map((value, i) => ({ label: `Pattern ${i + 1}`, value })) },
        });
      }
    }

    ctx.on(grid, 'pointerdown', e => { if (e.button === 0 && e.target.matches('.cell')) tap(e.target, e.timeStamp); });
  },
};
