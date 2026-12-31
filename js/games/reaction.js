import { rand, mean, median, el, ball, pointIn, distance, fmtMs, HIT_WITH } from '../util.js';

const click = s => s.mode === 'click', flick = s => s.mode === 'flick';

export default {
  id: 'reaction',
  name: 'Reaction',
  hint: 'Click when the screen turns yellow, or flick to a ball.',
  thumb: '<rect x="8" y="22" width="84" height="56" rx="6" fill="#ffd60a"/><circle class="c" cx="50" cy="50" r="5"/>',
  usesCursorSize: s => flick(s) && s.hit === 'edge',
  score: () => ({ lower: true, format: fmtMs }),

  settings: [
    'Run',
    { key: 'mode', label: 'Mode', type: 'select', def: 'click', quick: true, options: [['click', 'Click'], ['flick', 'Flick']] },
    { key: 'balls', label: 'Rounds', type: 'range', min: 1, max: 100, step: 1, def: 10 },
    { key: 'delayMin', label: 'Shortest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 500 },
    { key: 'delayMax', label: 'Longest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 1800 },
    { key: 'vanish', label: 'Too late after (0 = never)', type: 'range', min: 0, max: 5000, step: 50, unit: 'ms', def: 0 },
    { key: 'strict', label: 'A mistake ends the run', type: 'toggle', def: false },
    { key: 'showLast', label: 'Show each time', type: 'toggle', def: true, look: true },
    'Screen',
    { key: 'goColor', label: 'Turns this color', type: 'color', def: '#ffd60a', look: true, when: click },
    'Ball',
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 400, step: 2, unit: 'px', def: 80, when: flick },
    { key: 'position', label: 'Appears', type: 'select', def: 'random', options: [['random', 'Anywhere'], ['center', 'In the center']], when: flick },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 80, when: s => flick(s) && s.position === 'random' },
    { ...HIT_WITH, def: 'edge', when: flick },
  ],

  play({ s, board, stage, cursorRadius, ...ctx }) {
    const flicking = flick(s), waitText = flicking ? 'Wait for the ball' : 'Wait for the color';
    const target = ball(s.size), message = el('p', { className: 'message' }), times = [];
    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    let state = 'ready', shownAt, timer, round = 0, wrong = 0, early = 0, late = 0;
    let pointer = { x: -1e4, y: -1e4 };

    board.append(flicking ? target : message);
    target.move(board.clientWidth / 2, board.clientHeight / 2);
    const say = text => flicking ? ctx.note(text) : message.replaceChildren(text);
    const show = on => { if (flicking) target.hidden = !on; else ctx.lightUp(on, s.goColor); };
    const status = () => ctx.hud({ Round: `${Math.min(round + 1, s.balls)}/${s.balls}`, ...(s.showLast && { Last: times.length ? fmtMs(times.at(-1)) : '–' }) });
    status();
    say('Click to start');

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

    function wait(text = waitText) {
      state = 'waiting';
      say(text);
      show(false);
      clearTimeout(timer);
      timer = ctx.wait(rand(Math.min(s.delayMin, s.delayMax), Math.max(s.delayMin, s.delayMax)), () => {
        place();
        // Start the clock on the frame after the change is drawn, which is when it reaches the screen.
        ctx.raf(() => {
          say(flicking ? '' : 'Click!');
          show(true);
          ctx.raf(t => {
            state = 'shown';
            shownAt = t;
            if (s.vanish) timer = ctx.wait(s.vanish, () => { late++; ctx.sound('miss'); next('Too late'); });
          });
        });
      });
    }

    function next(text) {
      round++;
      if (round === s.balls) return end();
      status();
      wait(text);
    }

    function end(title) {
      const tries = times.length + wrong + early + late;
      ctx.finish({
        value: title || !times.length ? null : mean(times),
        title: title ?? (times.length ? undefined : 'No hits'),
        label: `Average ${flicking ? 'flick' : 'reaction'}`,
        rows: [
          ...(times.length ? [['Median', fmtMs(median(times))], ['Fastest', fmtMs(Math.min(...times))], ['Slowest', fmtMs(Math.max(...times))]] : []),
          ['Accuracy', `${Math.round(times.length / tries * 100)}%`],
          ...(flicking ? [['Missed clicks', wrong]] : []),
          ['Too early', early],
          ...(s.vanish ? [['Too late', late]] : []),
        ],
        series: { name: 'Time per round', points: times.map((value, i) => ({ label: `Round ${i + 1}`, value })) },
      });
    }

    ctx.on(board, 'pointermove', e => { pointer = pointIn(e, board); });
    ctx.on(stage, 'pointerdown', e => {
      if (e.target.closest('#quick')) return;
      pointer = pointIn(e, board);
      if (state === 'ready') return wait();

      const ms = e.timeStamp - shownAt;
      if (state === 'waiting' || ms <= 0) {
        early++;
        ctx.sound('miss');
        return s.strict ? end('Too early') : wait('Too early');
      }
      if (flicking && distance(pointer, target) > reach) {
        wrong++;
        ctx.sound('miss');
        return s.strict ? end('Missed') : undefined;
      }
      clearTimeout(timer);
      times.push(ms);
      ctx.sound('hit');
      next(!flicking && s.showLast ? fmtMs(ms) : undefined);
    });

    return { begin: () => wait() };
  },
};
