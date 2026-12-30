import { rand, clamp, mean, ball, pointIn, distance, fmtMs, fmtTime, HIT_WITH } from '../util.js';

export default {
  id: 'ballsheet',
  name: 'Ballsheet',
  hint: 'Eat balls faster than your score drains.',
  credit: { name: 'BallSheet', by: 'dphdmn', url: 'https://github.com/helloimxtal/ballsheet' },
  thumb: '<path class="l" d="M30 34L68 66" stroke-dasharray="2 5"/><circle class="t" cx="70" cy="68" r="13"/><circle class="c" cx="30" cy="34" r="7"/>',
  usesCursorSize: s => s.hit === 'edge',
  score: () => ({ lower: false, format: fmtTime }),

  settings: [
    'Run',
    { key: 'startScore', label: 'Starting score', type: 'range', min: 10, max: 1000, step: 10, def: 100 },
    { key: 'gain', label: 'Points per ball', type: 'range', min: 1, max: 200, step: 1, def: 35 },
    { key: 'pressure', label: 'Drain pressure', type: 'range', min: 0, max: 300, step: 5, def: 60 },
    { key: 'limit', label: 'Time limit (0 = none)', type: 'range', min: 0, max: 600, step: 5, unit: 's', def: 0 },
    'Ball',
    { key: 'collect', label: 'Eat balls by', type: 'select', def: 'touch', options: [['touch', 'Touching them'], ['click', 'Clicking them']] },
    { ...HIT_WITH, def: 'edge' },
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 200, step: 2, unit: 'px', def: 60 },
    { key: 'jumpMin', label: 'Shortest jump', type: 'range', min: 0, max: 1500, step: 10, unit: 'px', def: 100 },
    { key: 'jumpMax', label: 'Longest jump', type: 'range', min: 0, max: 2000, step: 10, unit: 'px', def: 300 },
    { key: 'arena', label: 'Arena', type: 'range', min: 150, max: 2000, step: 10, unit: 'px', def: 530 },
    { key: 'tint', label: 'Color shows if you are gaining', type: 'toggle', def: false, look: true },
    { key: 'stats', label: 'Show live stats', type: 'toggle', def: true, look: true },
  ],

  play({ s, board, cursorRadius, ...ctx }) {
    const arena = document.createElement('div'), target = ball(s.size);
    arena.className = 'arena';
    arena.style.setProperty('--size', `${s.arena}px`);
    arena.append(target);
    board.append(arena);

    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    const times = [], meals = []; // meals: { at, points } from the last five seconds
    let score = s.startScore, started, lastEaten, lastFrame = 0, eaten = 0, bestRate = 0;

    target.move(arena.clientWidth / 2, arena.clientHeight / 2);
    status(0, 0);
    ctx.note(`${s.collect === 'touch' ? 'Touch' : 'Click'} the ball to start`);

    function status(drain, rate) {
      ctx.hud({ Score: Math.max(0, Math.round(score)) });
      if (s.stats) ctx.hud({ 'Drain/s': Math.round(drain), 'Eaten/s': Math.round(rate), Last: times.length ? fmtMs(times.at(-1)) : '–' });
    }

    function jump() {
      const from = { x: target.x, y: target.y }, w = arena.clientWidth, h = arena.clientHeight;
      const edge = Math.min(s.size * 0.75, w / 2, h / 2);
      const [near, far] = [Math.min(s.jumpMin, s.jumpMax), Math.max(s.jumpMin, s.jumpMax)];
      // Keep the closest match if the arena is too small for the chosen jump lengths.
      let best, bestMiss = Infinity;
      for (let tries = 0; tries < 200 && bestMiss > 0; tries++) {
        const to = { x: rand(edge, w - edge), y: rand(edge, h - edge) }, d = distance(from, to);
        const miss = Math.abs(d - clamp(d, near, far));
        if (miss < bestMiss) [best, bestMiss] = [to, miss];
      }
      target.move(best.x, best.y);
    }

    function eat(now) {
      if (started === undefined) {
        started = now; // the first ball only starts the clock
        ctx.note('');
        ctx.loop(frame);
      } else {
        const ms = now - lastEaten;
        const points = s.gain * Math.min(1, ms / 100); // under 100 ms is luck, so it pays less
        times.push(ms);
        meals.push({ at: now, points });
        score += points;
        eaten += points;
      }
      lastEaten = now;
      ctx.sound('hit');
      jump();
    }

    function frame(t) {
      const now = Math.max(0, (t - started) / 1000);
      const drain = s.pressure * Math.log(1 + now);
      score -= (now - lastFrame) * drain;
      lastFrame = now;
      while (meals.length && meals[0].at < t - 5000) meals.shift();
      const rate = meals.reduce((sum, m) => sum + m.points, 0) / 5;
      bestRate = Math.max(bestRate, rate);
      if (s.tint) target.style.background = `hsl(${clamp(60 + (rate - drain) * 1.2, 0, 130)} 85% 42%)`;
      status(drain, rate);
      if (score < 0 || (s.limit && now >= s.limit)) end(now);
    }

    function end(now) {
      // Drop the fastest and slowest 7% so one slip doesn't skew the average.
      const sorted = [...times].sort((a, b) => a - b), cut = Math.floor(times.length * 0.07);
      const average = times.length ? mean(sorted.slice(cut, sorted.length - cut)) : null;
      ctx.finish({
        value: now * 1000,
        label: 'Survived',
        rows: [
          ['Balls', times.length], ['Average per ball', average ? fmtMs(average) : '–'],
          ['Balls per second', average ? (1000 / average).toFixed(2) : '–'],
          ['Points eaten', Math.round(eaten)], ['Peak eaten/s', Math.round(bestRate)], ['Average eaten/s', (eaten / now).toFixed(1)],
        ],
        series: { name: 'Time per ball', points: times.map((value, i) => ({ label: `Ball ${i + 1}`, value })) },
      });
    }

    const tryEat = e => { if (distance(pointIn(e, arena), target) <= reach) return eat(e.timeStamp), true; };
    if (s.collect === 'touch') ctx.on(window, 'pointermove', tryEat);
    ctx.on(board, 'pointerdown', e => { if (!tryEat(e) && s.collect === 'click' && started !== undefined) ctx.sound('miss'); });
  },
};
