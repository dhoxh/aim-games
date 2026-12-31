import { rand, shuffle, mean, ball, pointIn, distance, fmtMs, fmtTime, HIT_WITH } from '../util.js';

export default {
  id: 'wall',
  name: 'Ballsheet Wall',
  hint: 'Clear a whole wall of balls, fast.',
  thumb: `<g class="t">${[[8, 22], [27, 14], [47, 24], [68, 16], [90, 25], [17, 43], [38, 47], [80, 46], [8, 66], [29, 70], [52, 67], [71, 72], [92, 64], [18, 88], [42, 88], [62, 89], [84, 87]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('')}</g><circle class="c" cx="59" cy="46" r="5"/>`,
  usesCursorSize: s => s.hit === 'edge',
  score: () => ({ lower: true, format: fmtTime }),

  settings: [
    'Wall',
    { key: 'count', label: 'Balls', type: 'range', min: 5, max: 500, step: 5, def: 100 },
    { key: 'size', label: 'Ball size', type: 'range', min: 6, max: 200, step: 2, unit: 'px', def: 48 },
    { key: 'layout', label: 'Layout', type: 'select', def: 'scatter', options: [['scatter', 'Scattered'], ['rows', 'Neat rows']] },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 100 },
    'Clearing',
    { key: 'collect', label: 'Clear balls by', type: 'select', def: 'click', options: [['click', 'Clicking them'], ['touch', 'Touching them']] },
    { ...HIT_WITH, def: 'edge' },
    { key: 'penalty', label: 'A missed click costs', type: 'range', min: 0, max: 5, step: 0.1, unit: 's', def: 0, when: s => s.collect === 'click' },
    { key: 'strict', label: 'A missed click ends the run', type: 'toggle', def: false, when: s => s.collect === 'click' },
  ],

  play({ s, board, cursorRadius, ...ctx }) {
    const W = board.clientWidth, H = board.clientHeight, w = (W - 8) * s.spread / 100, h = (H - 8) * s.spread / 100;
    // One ball per cell of an invisible grid, so they never overlap. Balls shrink if there are too many to fit.
    const cols = Math.min(s.count, Math.ceil(Math.sqrt(s.count * w / h))), rows = Math.ceil(s.count / cols);
    const cellW = w / cols, cellH = h / rows, size = Math.max(2, Math.min(s.size, cellW - 2, cellH - 2));
    const reach = size / 2 + (s.hit === 'edge' ? cursorRadius : 0);

    let spots = Array.from({ length: cols * rows }, (_, i) => ({ col: i % cols, row: Math.floor(i / cols) }));
    if (s.layout === 'scatter') spots = shuffle(spots);
    let balls = spots.slice(0, s.count).map(({ col, row }) => {
      const node = ball(size), scatter = s.layout === 'scatter' ? 0.5 : 0;
      const inRow = s.layout === 'rows' ? Math.min(cols, s.count - row * cols) : cols; // centers a short last row
      node.move(
        W / 2 + (col - (inRow - 1) / 2) * cellW + rand(-scatter, scatter) * (cellW - size),
        H / 2 + (row - (rows - 1) / 2) * cellH + rand(-scatter, scatter) * (cellH - size));
      return node;
    });
    board.append(...balls);

    const times = [];
    let started, last, misses = 0, clock = 0;
    const total = () => clock + misses * s.penalty * 1000;
    const status = () => ctx.hud({ Time: `${(total() / 1000).toFixed(1)} s`, Left: balls.length, ...(s.collect === 'click' && { Missed: misses }) });
    status();
    ctx.note(`${s.collect === 'click' ? 'Click' : 'Touch'} any ball to start`);

    function end(failed) {
      ctx.finish({
        value: failed ? null : total(),
        title: failed ? `${balls.length} left` : undefined,
        label: failed ? 'Missed' : `${s.count} balls`,
        rows: [
          ['Balls per second', times.length ? (1000 / mean(times)).toFixed(2) : '–'], ['Average per ball', times.length ? fmtMs(mean(times)) : '–'],
          ...(s.collect === 'click' ? [['Accuracy', `${Math.round((s.count - balls.length) / (s.count - balls.length + misses) * 100)}%`], ['Missed clicks', misses]] : []),
        ],
        series: { name: 'Time per ball', points: times.map((value, i) => ({ label: `Ball ${i + 2}`, value })) },
      });
    }

    function clear(e) {
      const at = pointIn(e, board), now = e.timeStamp;
      const nearest = balls.reduce((a, b) => distance(at, b) < distance(at, a) ? b : a);
      if (distance(at, nearest) > reach) return false;
      if (started === undefined) {
        started = now;
        ctx.note('');
        ctx.loop(t => { clock = Math.max(0, t - started); status(); });
      } else times.push(now - last);
      last = now;
      nearest.remove();
      balls = balls.filter(b => b !== nearest);
      ctx.sound('hit');
      clock = now - started;
      status();
      if (!balls.length) end();
      return true;
    }

    if (s.collect === 'touch') ctx.on(board, 'pointermove', clear);
    ctx.on(board, 'pointerdown', e => {
      if (e.button !== 0 || clear(e) || started === undefined || s.collect !== 'click') return;
      misses++;
      ctx.sound('miss');
      status();
      if (s.strict) end(true);
    });
  },
};
