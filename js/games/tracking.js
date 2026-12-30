import { rand, pick, clamp, ball, pointIn, distance, HIT_WITH } from '../util.js';

// Rhythmic paths: position at phase p, each axis from -1 to 1.
const PATHS = {
  side: p => [Math.sin(p), 0],
  vertical: p => [0, Math.sin(p)],
  circle: p => [Math.cos(p), Math.sin(p)],
  eight: p => [Math.sin(p), Math.sin(2 * p)],
};
const pct = v => `${v.toFixed(1)}%`;

export default {
  id: 'tracking',
  name: 'Tracking',
  hint: 'Follow the ball as it glides and darts.',
  thumb: '<path class="l" d="M12 62C28 20 42 20 50 50S74 82 88 36"/><circle class="t" cx="50" cy="50" r="13"/><circle class="c" cx="50" cy="50" r="5"/>',
  usesCursorSize: s => s.track === 'cursor' && s.hit === 'edge',
  score: () => ({ lower: false, format: pct }),

  settings: [
    'Run',
    { key: 'time', label: 'Length', type: 'range', min: 5, max: 600, step: 5, unit: 's', def: 30 },
    { key: 'track', label: 'Track with', type: 'select', def: 'cursor', options: [['cursor', 'Cursor (scored)'], ['eyes', 'Eyes only']] },
    { ...HIT_WITH, def: 'center', when: s => s.track === 'cursor' },
    'Movement',
    { key: 'motion', label: 'Style', type: 'select', def: 'mixed', options: [['mixed', 'Both, taking turns'], ['rhythm', 'Rhythmic'], ['sporadic', 'Sporadic']] },
    { key: 'tempo', label: 'Rhythm tempo', type: 'range', min: 10, max: 240, step: 5, unit: 'bpm', def: 60, when: s => s.motion !== 'sporadic' },
    { key: 'path', label: 'Rhythm path', type: 'select', def: 'any', when: s => s.motion !== 'sporadic', options: [['any', 'Changes'], ['side', 'Side to side'], ['vertical', 'Up and down'], ['circle', 'Circle'], ['eight', 'Figure eight']] },
    { key: 'tick', label: 'Sound on the beat', type: 'toggle', def: false, look: true, when: s => s.motion !== 'sporadic' },
    { key: 'speed', label: 'Sporadic speed', type: 'range', min: 50, max: 3000, step: 50, unit: 'px/s', def: 500, when: s => s.motion !== 'rhythm' },
    { key: 'turns', label: 'Sporadic turns', type: 'range', min: 0.5, max: 10, step: 0.5, unit: '/s', def: 2.5, when: s => s.motion !== 'rhythm' },
    { key: 'jumps', label: 'Turns that jump', type: 'range', min: 0, max: 100, step: 5, unit: '%', def: 0, when: s => s.motion !== 'rhythm' },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 70 },
    'Ball',
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 300, step: 2, unit: 'px', def: 70 },
    { key: 'feedback', label: 'Ring while on target', type: 'toggle', def: true, look: true, when: s => s.track === 'cursor' },
  ],

  play({ s, board, cursorRadius, ...ctx }) {
    const target = ball(s.size), scored = s.track === 'cursor';
    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    const beat = 60 / s.tempo;
    let pointer = { x: -1e4, y: -1e4 }, started = false, last, elapsed = 0;
    let onTime = 0, offBy = 0, second = { on: 0, total: 0 };
    const seconds = [];

    board.append(target);
    target.move(board.clientWidth / 2, board.clientHeight / 2);
    ctx.hud({ Time: `${s.time.toFixed(1)} s`, ...(scored && { 'On target': '–' }) });
    ctx.note(scored ? 'Touch the ball to start' : 'Click to start, then follow it with your eyes');

    /* movement: x and y are offsets from the center */
    let x = 0, y = 0, vx = 0, vy = 0, goalX = 0, goalY = 0, turnIn = 0;
    let rhythmic = s.motion !== 'sporadic', path, phase = 0, from, since, segment, beats = 0;

    function startRhythm() {
      path = PATHS[s.path === 'any' ? pick(Object.keys(PATHS).filter(k => PATHS[k] !== path)) : s.path];
      from = { x, y, vx, vy };
      since = 0;
      segment = beat * 8;
    }

    function move(dt) {
      const limitX = Math.max(0, board.clientWidth - s.size) / 2 * s.spread / 100;
      const limitY = Math.max(0, board.clientHeight - s.size) / 2 * s.spread / 100;

      if (path === undefined && rhythmic) startRhythm();
      if (segment === undefined) segment = rand(3, 6);
      segment -= dt;
      if (segment <= 0) {
        if (s.motion === 'mixed') rhythmic = !rhythmic;
        if (rhythmic) startRhythm();
        else { segment = rand(3, 6); turnIn = 0; }
      }

      const oldX = x, oldY = y;
      if (rhythmic) {
        phase += dt / beat * Math.PI / 2; // one full cycle every four beats
        since += dt;
        // Over the first two beats, blend from where the ball was coasting onto the new path.
        const u = Math.min(1, since / (beat * 2)), ease = u * u * (3 - 2 * u), [px, py] = path(phase);
        const coast = beat / 2 * (1 - Math.exp(-since / (beat / 2)));
        x = px * limitX * ease + clamp(from.x + from.vx * coast, -limitX, limitX) * (1 - ease);
        y = py * limitY * ease + clamp(from.y + from.vy * coast, -limitY, limitY) * (1 - ease);
        vx = (x - oldX) / dt;
        vy = (y - oldY) / dt;
        const now = Math.floor(phase / (Math.PI / 2));
        if (now > beats && s.tick) ctx.sound('hit');
        beats = now;
      } else {
        turnIn -= dt;
        if (turnIn <= 0) {
          turnIn = rand(0.4, 1.6) / s.turns;
          if (Math.random() * 100 < s.jumps) { x = rand(-limitX, limitX); y = rand(-limitY, limitY); }
          // Head for a random point, so the ball covers the whole area and never sticks to a wall.
          const angle = Math.atan2(rand(-limitY, limitY) - y, rand(-limitX, limitX) - x), v = s.speed * rand(0.4, 1.6);
          goalX = Math.cos(angle) * v;
          goalY = Math.sin(angle) * v;
        }
        const follow = 1 - Math.exp(-dt / 0.07);
        vx += (goalX - vx) * follow;
        vy += (goalY - vy) * follow;
        x += vx * dt;
        y += vy * dt;
        if (Math.abs(x) > limitX) { x = clamp(x, -limitX, limitX); vx = -vx; goalX = -goalX; }
        if (Math.abs(y) > limitY) { y = clamp(y, -limitY, limitY); vy = -vy; goalY = -goalY; }
      }
      target.move(board.clientWidth / 2 + x, board.clientHeight / 2 + y);
    }

    function begin() {
      if (started) return;
      started = true;
      ctx.note('');
      ctx.loop(frame);
    }

    function frame(t) {
      const dt = Math.min((t - (last ?? t)) / 1000, 0.1);
      last = t;
      if (!dt) return;
      move(dt);
      elapsed += dt;

      if (scored) {
        const gap = distance(pointer, target), on = gap <= reach;
        if (on) { onTime += dt; second.on += dt; }
        offBy += gap * dt;
        second.total += dt;
        if (second.total >= 1) {
          seconds.push(second.on / second.total * 100);
          second = { on: 0, total: 0 };
        }
        target.classList.toggle('on', on && s.feedback);
        ctx.hud({ 'On target': `${Math.round(onTime / elapsed * 100)}%` });
      }
      ctx.hud({ Time: `${Math.max(0, s.time - elapsed).toFixed(1)} s` });
      if (elapsed >= s.time) end();
    }

    function end() {
      if (!scored) return ctx.finish({ title: 'Done', label: 'Eyes warmed up', rows: [['Time', `${s.time} s`]] });
      ctx.finish({
        value: onTime / elapsed * 100,
        label: 'Time on target',
        rows: [['On target', `${onTime.toFixed(1)} s`], ['Average distance', `${Math.round(offBy / elapsed)} px`],
          ...(seconds.length ? [['Best second', pct(Math.max(...seconds))], ['Worst second', pct(Math.min(...seconds))]] : [])],
        series: { name: 'On target, second by second', format: pct, points: seconds.map((value, i) => ({ label: `Second ${i + 1}`, value })) },
      });
    }

    const follow = e => {
      pointer = pointIn(e, board);
      if (scored && distance(pointer, target) <= reach) begin();
    };
    ctx.on(window, 'pointermove', follow);
    ctx.on(board, 'pointerdown', e => { if (scored) follow(e); else begin(); });

    return { begin };
  },
};
