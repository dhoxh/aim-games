import { ball, pointIn, placeOf, distanceTo, HIT_WITH } from '../util.js';
import { mover } from '../motion.js';

const pct = v => `${v.toFixed(1)}%`;
const moves = (...styles) => s => styles.includes(s.motion);

export default {
  id: 'tracking',
  name: 'Tracking',
  usesCursorSize: s => s.track === 'cursor' && s.hit === 'edge',
  score: () => ({ lower: false, format: pct }),
  how: s => s.track === 'eyes'
    ? [`Follow the ${s.shape} with your eyes only.`, `${s.time} seconds, no score.`]
    : [`Keep your crosshair on the ${s.shape}.`, `${s.time} seconds, from when you first touch it. Time on target counts.`],

  settings: [
    'Run',
    { key: 'time', label: 'Length', type: 'range', min: 5, max: 600, step: 5, unit: 's', def: 30 },
    { key: 'track', label: 'Track with', type: 'select', def: 'cursor', options: [['cursor', 'Cursor (scored)'], ['eyes', 'Eyes only']] },
    { ...HIT_WITH, def: 'center', when: s => s.track === 'cursor' },
    'Movement',
    { key: 'motion', label: 'Style', type: 'select', def: 'mixed', quick: true, options: [['smooth', 'Smooth'], ['jump', 'Jump'], ['flick', 'Flick'], ['rhythm', 'Rhythmic'], ['sporadic', 'Sporadic'], ['mixed', 'Mixed']] },
    { key: 'tempo', label: 'Rhythm tempo', type: 'range', min: 10, max: 240, step: 5, unit: 'bpm', def: 60, when: moves('rhythm', 'mixed') },
    { key: 'path', label: 'Rhythm path', type: 'select', def: 'any', when: moves('rhythm', 'mixed'), options: [['any', 'Changes'], ['side', 'Side to side'], ['vertical', 'Up and down'], ['circle', 'Circle'], ['eight', 'Figure eight']] },
    { key: 'tick', label: 'Sound on the beat', type: 'toggle', def: false, look: true, when: moves('rhythm', 'mixed') },
    { key: 'speed', label: 'Speed', type: 'range', min: 50, max: 3000, step: 50, unit: 'px/s', def: 500, when: s => s.motion !== 'rhythm' },
    { key: 'turns', label: 'Turns', type: 'range', min: 0.5, max: 10, step: 0.5, unit: '/s', def: 2.5, when: moves('sporadic', 'mixed', 'jump') },
    { key: 'jumps', label: 'Turns that teleport', type: 'range', min: 0, max: 100, step: 5, unit: '%', def: 0, when: moves('sporadic', 'mixed') },
    { key: 'jumpHeight', label: 'Jump height', type: 'range', min: 5, max: 100, step: 5, unit: '%', def: 40, when: moves('jump') },
    { key: 'stay', label: 'Time between flicks', type: 'range', min: 0.2, max: 5, step: 0.1, unit: 's', def: 1, when: moves('flick') },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 70 },
    'Target',
    { key: 'shape', label: 'Shape', type: 'select', def: 'pill', options: [['pill', 'Pill'], ['ball', 'Ball']] },
    { key: 'tall', label: 'Pill height', type: 'range', min: 1.2, max: 5, step: 0.1, unit: '×', def: 2.4, when: s => s.shape === 'pill' },
    { key: 'size', label: 'Width', type: 'range', min: 6, max: 300, step: 2, unit: 'px', def: 44 },
    { key: 'feedback', label: 'Ring while on target', type: 'toggle', def: true, look: true, when: s => s.track === 'cursor' },
  ],

  play({ s, board, cursorRadius, ...ctx }) {
    const height = s.shape === 'pill' ? s.size * s.tall : s.size;
    const target = ball(s.size, height, true), scored = s.track === 'cursor';
    const reach = s.size / 2 + (s.hit === 'edge' ? cursorRadius : 0);
    const at = { x: 0, y: 0, vx: 0, vy: 0 }, move = mover(s, at, () => ctx.sound('hit'));
    let pointer = { x: -1e4, y: -1e4 }, started = false, last, elapsed = 0;
    let onTime = 0, offBy = 0, second = { on: 0, total: 0 };
    const seconds = [];

    board.append(target);
    target.move(board.clientWidth / 2, board.clientHeight / 2);
    ctx.hud({ Time: `${s.time.toFixed(1)} s`, ...(scored && { 'On target': '–' }) });
    if (scored) ctx.note(`The clock starts when you touch the ${s.shape}`);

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
      const { width: w, height: h } = placeOf(board);
      move(dt, Math.max(0, w - s.size) / 2 * s.spread / 100, Math.max(0, h - height) / 2 * s.spread / 100);
      target.move(w / 2 + at.x, h / 2 + at.y);
      elapsed += dt;

      if (scored) {
        const gap = distanceTo(pointer, target), on = gap <= reach;
        if (on) { onTime += dt; second.on += dt; }
        offBy += Math.max(0, gap - s.size / 2) * dt;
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
        rows: [['On target', `${onTime.toFixed(1)} s`], ['Average miss', `${Math.round(offBy / elapsed)} px`],
          ...(seconds.length ? [['Best second', pct(Math.max(...seconds))], ['Worst second', pct(Math.min(...seconds))]] : [])],
        series: { name: 'On target, second by second', format: pct, points: seconds.map((value, i) => ({ label: `Second ${i + 1}`, value })) },
      });
    }

    const follow = e => {
      pointer = pointIn(e, board);
      if (scored && distanceTo(pointer, target) <= reach) begin();
    };
    ctx.on(window, 'pointermove', follow);
    ctx.on(board, 'pointerdown', e => { if (scored) follow(e); else begin(); });

    return scored ? {} : { begin };
  },
};
