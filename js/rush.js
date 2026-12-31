// Shared by the "hit as many as you can before time runs out" games.
import { mean, fmtMs } from './util.js';

export const RUSH_SETTINGS = [
  'Run',
  { key: 'time', label: 'Time', type: 'range', min: 5, max: 300, step: 5, unit: 's', def: 30 },
  { key: 'onMiss', label: 'A missed click', type: 'select', def: 'count', options: [['count', 'Only counts as a miss'], ['point', 'Costs a point'], ['end', 'Ends the run']] },
];

export const rushScore = noun => s => ({ lower: false, format: v => `${v} ${s.onMiss === 'point' ? 'point' : noun}${v === 1 ? '' : 's'}` });

export const rushHow = goal => s => [goal, `Hit as many as you can in ${s.time} seconds.${{ point: ' A miss costs a point.', end: ' One miss ends it.', count: '' }[s.onMiss]}`];

// find(e) returns the target under the pointer, if any. replace(target) puts it somewhere new.
export function rush({ s, board, ...ctx }, noun, find, replace) {
  const times = [], Noun = noun[0].toUpperCase() + noun.slice(1);
  let started, last, hits = 0, misses = 0, clock = 0;
  const score = () => hits - (s.onMiss === 'point' ? misses : 0);
  const status = () => ctx.hud({ Time: `${Math.max(0, s.time - clock).toFixed(1)} s`, Score: score() });
  status();
  ctx.note('The clock starts on your first hit');

  function end() {
    ctx.finish({
      value: score(),
      label: s.onMiss === 'end' && misses ? 'Missed' : 'Time up',
      rows: [
        [`${Noun}s per second`, (hits / Math.max(clock, 0.1)).toFixed(2)], [`Average per ${noun}`, times.length ? fmtMs(mean(times)) : '–'],
        ['Accuracy', `${Math.round(hits / (hits + misses) * 100)}%`], ['Missed clicks', misses],
      ],
      series: { name: `Time per ${noun}`, points: times.map((value, i) => ({ label: `${Noun} ${i + 2}`, value })) },
    });
  }

  ctx.on(board, 'pointerdown', e => {
    if (e.button !== 0) return;
    const target = find(e), now = e.timeStamp;
    if (!target) {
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
    replace(target);
    status();
  });
}
