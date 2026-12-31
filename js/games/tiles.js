import { pick, shuffle, mean, el, fmtMs } from '../util.js';

export default {
  id: 'tiles',
  name: 'Tile Frenzy',
  hint: 'Tap every tile as fast as you can.',
  thumb: '<path class="t" d="M18 18h18v18H18zM64 41h18v18H64zM41 64h18v18H41z"/><circle class="c" cx="27" cy="27" r="5"/>',
  score: s => ({ lower: false, format: v => `${v} ${s.onMiss === 'point' ? 'point' : 'tile'}${v === 1 ? '' : 's'}` }),

  settings: [
    'Run',
    { key: 'time', label: 'Time', type: 'range', min: 5, max: 300, step: 5, unit: 's', def: 30 },
    { key: 'tiles', label: 'Tiles at once', type: 'range', min: 1, max: 20, step: 1, def: 3 },
    { key: 'onMiss', label: 'A missed click', type: 'select', def: 'count', options: [['count', 'Only counts as a miss'], ['point', 'Costs a point'], ['end', 'Ends the run']] },
    'Tiles',
    { key: 'grid', label: 'Grid', type: 'range', min: 2, max: 10, step: 1, def: 3 },
    { key: 'size', label: 'Size', type: 'range', min: 10, max: 300, step: 5, unit: 'px', def: 110 },
    { key: 'gap', label: 'Space between', type: 'range', min: 0, max: 200, step: 5, unit: '%', def: 40 },
    { key: 'round', label: 'Roundness', type: 'range', min: 0, max: 50, step: 1, unit: '%', def: 0, look: true },
    { key: 'lines', label: 'Show the grid', type: 'toggle', def: false, look: true },
  ],

  play({ s, board, ...ctx }) {
    const cells = Array.from({ length: s.grid ** 2 }, () => el('div', { className: 'cell' }));
    const grid = el('div', { className: `grid${s.lines ? '' : ' bare'}` }, ...cells);
    // The gap is a share of the grid, so everything shrinks together on a small screen.
    const gap = s.gap / 100, span = s.grid + (s.grid - 1) * gap;
    for (const [name, value] of [['size', `${s.size * span}px`], ['n', s.grid], ['gap', `calc(var(--side) * ${gap / span})`], ['round', `${s.round}%`]]) grid.style.setProperty(`--${name}`, value);
    board.append(grid);

    const times = [];
    let started, last, hits = 0, misses = 0, clock = 0;
    const score = () => hits - (s.onMiss === 'point' ? misses : 0);
    const setDark = (cell, on) => { cell.dark = on; cell.classList.toggle('dark', on); };
    // One cell stays empty so a tapped tile always has somewhere new to go.
    shuffle([...cells]).slice(0, Math.min(s.tiles, cells.length - 1)).forEach(c => setDark(c, true));

    const status = () => ctx.hud({ Time: `${Math.max(0, s.time - clock).toFixed(1)} s`, Score: score(), Missed: misses });
    status();
    ctx.note('Tap a tile to start');

    function end() {
      ctx.finish({
        value: score(),
        label: s.onMiss === 'end' && misses ? 'Missed' : 'Time up',
        rows: [
          ['Tiles per second', (hits / Math.max(clock, 0.1)).toFixed(2)], ['Average per tile', times.length ? fmtMs(mean(times)) : '–'],
          ['Accuracy', `${Math.round(hits / (hits + misses) * 100)}%`], ['Missed clicks', misses],
        ],
        series: { name: 'Time per tile', points: times.map((value, i) => ({ label: `Tile ${i + 2}`, value })) },
      });
    }

    ctx.on(board, 'pointerdown', e => {
      if (e.button !== 0) return;
      const now = e.timeStamp;
      if (!e.target.dark) {
        if (started === undefined) return;
        misses++;
        ctx.sound('miss');
        status();
        return s.onMiss === 'end' ? end() : undefined;
      }
      if (started === undefined) {
        started = now;
        ctx.note('');
        ctx.loop(t => {
          clock = Math.max(0, (t - started) / 1000);
          status();
          if (clock >= s.time) end();
        });
      } else times.push(now - last);
      last = now;
      hits++;
      ctx.sound('hit');
      const empty = cells.filter(c => !c.dark); // so it never lands where it just was
      setDark(e.target, false);
      setDark(pick(empty), true);
      status();
    });
  },
};
