import { rand, mean, median, ball, pointIn, distance, fmtMs, HIT_WITH } from '../util.js';

export default {
  id: 'reaction',
  name: 'Reaction',
  hint: 'A ball appears. Click it.',
  thumb: '<circle class="t" cx="60" cy="40" r="15"/><circle class="c" cx="35" cy="66" r="5"/>',
  usesCursorSize: s => s.target === 'ball' && s.hit === 'edge',
  score: () => ({ lower: true, format: fmtMs }),

  settings: [
    'Run',
    { key: 'balls', label: 'Balls per run', type: 'range', min: 1, max: 100, step: 1, def: 10 },
    { key: 'delayMin', label: 'Shortest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 500 },
    { key: 'delayMax', label: 'Longest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 1800 },
    { key: 'vanish', label: 'Ball disappears after (0 = never)', type: 'range', min: 0, max: 5000, step: 50, unit: 'ms', def: 0 },
    { key: 'strict', label: 'A miss ends the run', type: 'toggle', def: false },
    'Ball',
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 400, step: 2, unit: 'px', def: 80 },
    { key: 'position', label: 'Appears', type: 'select', def: 'random', options: [['random', 'Anywhere'], ['center', 'In the center']] },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 80, when: s => s.position === 'random' },
    { key: 'target', label: 'Click', type: 'select', def: 'ball', options: [['ball', 'On the ball'], ['anywhere', 'Anywhere']] },
    { ...HIT_WITH, def: 'edge', when: s => s.target === 'ball' },
    { key: 'showLast', label: 'Show each time', type: 'toggle', def: true, look: true },
  ],

  play({ s, board, cursorRadius, ...ctx }) {
    const target = ball(s.size), times = [];
    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    let state = 'ready', shownAt, timer, round = 0, wrong = 0, early = 0, late = 0;
    let pointer = { x: -1e4, y: -1e4 };

    board.append(target);
    target.move(board.clientWidth / 2, board.clientHeight / 2);
    const status = () => ctx.hud({ Ball: `${Math.min(round + 1, s.balls)}/${s.balls}`, ...(s.showLast && { Last: times.length ? fmtMs(times.at(-1)) : '–' }) });
    status();
    ctx.note('Click to start');

    function place() {
      const w = board.clientWidth, h = board.clientHeight;
      if (s.position === 'center') return target.move(w / 2, h / 2);
      const spanX = Math.max(0, w - s.size) * s.spread / 100, spanY = Math.max(0, h - s.size) * s.spread / 100;
      // Avoid appearing under the cursor, unless the ball is too big to dodge it.
      for (let tries = 0; tries < 30; tries++) {
        target.move(w / 2 + rand(-0.5, 0.5) * spanX, h / 2 + rand(-0.5, 0.5) * spanY);
        if (distance(pointer, target) > s.size / 2 + cursorRadius + 20) break;
      }
    }

    function wait() {
      state = 'waiting';
      target.hidden = true;
      clearTimeout(timer);
      timer = ctx.wait(rand(Math.min(s.delayMin, s.delayMax), Math.max(s.delayMin, s.delayMax)), () => {
        place();
        // Start the clock on the frame after the ball is drawn, which is when it reaches the screen.
        ctx.raf(() => {
          target.hidden = false;
          ctx.raf(t => {
            state = 'shown';
            shownAt = t;
            ctx.note('');
            if (s.vanish) timer = ctx.wait(s.vanish, () => { late++; ctx.sound('miss'); next(); });
          });
        });
      });
    }

    function next() {
      round++;
      if (round === s.balls) return end();
      status();
      wait();
    }

    function end(title) {
      const tries = times.length + wrong + early + late;
      ctx.finish({
        value: title || !times.length ? null : mean(times),
        title: title ?? (times.length ? undefined : 'No hits'),
        label: 'Average reaction',
        rows: [
          ...(times.length ? [['Median', fmtMs(median(times))], ['Fastest', fmtMs(Math.min(...times))], ['Slowest', fmtMs(Math.max(...times))]] : []),
          ['Accuracy', `${Math.round(times.length / tries * 100)}%`],
          ['Missed clicks', wrong], ['Too early', early],
          ...(s.vanish ? [['Too late', late]] : []),
        ],
        series: { name: 'Reaction per ball', points: times.map((value, i) => ({ label: `Ball ${i + 1}`, value })) },
      });
    }

    ctx.on(board, 'pointermove', e => { pointer = pointIn(e, board); });
    ctx.on(board, 'pointerdown', e => {
      pointer = pointIn(e, board);
      if (state === 'ready') { ctx.note('Wait for the ball'); return wait(); }

      const ms = e.timeStamp - shownAt;
      if (state === 'waiting' || ms <= 0) {
        early++;
        ctx.sound('miss');
        if (s.strict) return end('Too early');
        ctx.note('Too early');
        return wait();
      }
      if (s.target === 'ball' && distance(pointer, target) > reach) {
        wrong++;
        ctx.sound('miss');
        return s.strict ? end('Missed') : undefined;
      }
      clearTimeout(timer);
      times.push(ms);
      ctx.sound('hit');
      next();
    });

    return { begin() { ctx.note('Wait for the ball'); wait(); } };
  },
};
