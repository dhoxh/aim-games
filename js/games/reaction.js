import { rand, mean, median, el, ball, pointIn, distance, fmtMs, HIT_WITH } from '../util.js';

const click = s => s.mode === 'click', flick = s => s.mode === 'flick';

export default {
  id: 'reaction',
  name: 'Reaction',
  usesCursorSize: s => flick(s) && s.hit === 'edge',
  score: () => ({ lower: true, format: fmtMs }),
  how: s => flick(s)
    ? ['A ball appears. Flick to it and click.', `${s.balls} balls. Your average time counts.`]
    : ['Click anywhere the moment the screen changes color.', `${s.balls} rounds. Your average time counts.`],

  settings: [
    'Run',
    { key: 'mode', label: 'Mode', type: 'select', def: 'click', quick: true, options: [['click', 'Click'], ['flick', 'Flick']] },
    { key: 'balls', label: 'Rounds', type: 'range', min: 1, max: 100, step: 1, def: 10 },
    { key: 'delayMin', label: 'Shortest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 1000, look: true },
    { key: 'delayMax', label: 'Longest wait', type: 'range', min: 0, max: 10000, step: 50, unit: 'ms', def: 3000, look: true },
    { key: 'vanish', label: 'Too late after (0 = never)', type: 'range', min: 0, max: 5000, step: 50, unit: 'ms', def: 0 },
    { key: 'strict', label: 'A mistake ends the run', type: 'toggle', def: false },
    { key: 'confirm', label: 'Wait for a click between rounds', type: 'toggle', def: true, look: true },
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
    const target = ball(s.size), message = el('div', { className: 'message' }), times = [];
    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    let state = 'ready', shownAt, pausedAt, timer, round = 0, wrong = 0, early = 0, late = 0;
    let pointer = { x: -1e4, y: -1e4 };

    if (flicking) board.append(target);
    board.append(message);
    target.move(board.clientWidth / 2, board.clientHeight / 2);
    const say = (text, detail = '') => message.replaceChildren(el('strong', { textContent: text }), el('span', { textContent: detail }));
    const show = on => { if (flicking) target.hidden = !on; else ctx.lightUp(on, s.goColor); };
    const status = () => ctx.hud({ Round: `${Math.min(round + 1, s.balls)}/${s.balls}`, ...(!s.confirm && { Last: times.length ? fmtMs(times.at(-1)) : '–' }) });
    status();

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
      ctx.setNext(null);
      status();
      if (flicking) { say(''); ctx.note(round ? '' : waitText); } else say(waitText);
      show(false);
      clearTimeout(timer);
      // Whatever the settings, never spring the first round on someone who has just started.
      const pause = rand(Math.min(s.delayMin, s.delayMax), Math.max(s.delayMin, s.delayMax));
      timer = ctx.wait(round || early ? pause : Math.max(1000, pause), () => {
        place();
        // Start the clock on the frame after the change is drawn, which is when it reaches the screen.
        ctx.raf(() => {
          if (flicking) ctx.note(''); else say('Click!');
          show(true);
          ctx.raf(t => {
            state = 'shown';
            shownAt = t;
            if (s.vanish) timer = ctx.wait(s.vanish, () => { late++; ctx.sound('miss'); round++; settle('Too late'); });
          });
        });
      });
    }

    // Shows how the round went, then waits for a click (or carries on, if set to).
    function settle(text) {
      clearTimeout(timer);
      if (round === s.balls) return end();
      show(false);
      if (!s.confirm) {
        wait();
        // Without a pause, Flick keeps the middle clear: the next ball could be there. Times are in the top bar.
        if (!flicking) say(text); else if (text.startsWith('Too')) ctx.note(text);
        return;
      }
      state = 'paused';
      pausedAt = performance.now();
      ctx.note('');
      say(text, 'Click to continue');
      ctx.setNext(wait);
    }

    function end(title) {
      const tries = times.length + wrong + early + late;
      ctx.finish({
        value: title || !times.length ? null : mean(times),
        title: title ?? (times.length ? undefined : 'No hits'),
        share: times.length / s.balls,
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
      pointer = pointIn(e, board);
      if (state === 'ready') return wait();
      if (state === 'paused') return e.timeStamp - pausedAt > 200 ? wait() : undefined; // ignore a double click

      const ms = e.timeStamp - shownAt;
      if (state === 'waiting' || ms <= 0) {
        early++;
        ctx.sound('miss');
        return s.strict ? end('Too early') : settle('Too early');
      }
      if (flicking && distance(pointer, target) > reach) {
        wrong++;
        ctx.sound('miss');
        return s.strict ? end('Missed') : undefined;
      }
      times.push(ms);
      ctx.sound('hit');
      round++;
      settle(fmtMs(ms));
    });

    return { begin: wait };
  },
};
