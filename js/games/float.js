import { rand, pick, clamp, ball, pointIn, placeOf, distance } from '../util.js';
import { RUSH_SETTINGS, rushScore, rushHow, rush } from '../rush.js';

export default {
  id: 'float',
  name: 'Float',
  score: rushScore('target'),
  how: rushHow('Click the balls while they move.'),

  settings: [
    ...RUSH_SETTINGS,
    'Targets',
    { key: 'move', label: 'Movement', type: 'select', def: 'drift', quick: true, options: [['drift', 'Drift'], ['hop', 'Hop'], ['zigzag', 'Zigzag']] },
    { key: 'count', label: 'Targets at once', type: 'range', min: 1, max: 30, step: 1, def: 5 },
    { key: 'size', label: 'Size', type: 'range', min: 6, max: 200, step: 2, unit: 'px', def: 44 },
    { key: 'speed', label: 'Speed', type: 'range', min: 20, max: 1500, step: 10, unit: 'px/s', def: 220 },
    { key: 'spread', label: 'Area used', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 70 },
  ],

  play(ctx) {
    const { s, board } = ctx;
    const targets = Array.from({ length: s.count }, () => ball(s.size, s.size, true));
    const reach = span => Math.max(0, span - s.size) / 2 * s.spread / 100;
    const limits = () => [reach(placeOf(board).width), reach(placeOf(board).height)];

    // px and py are measured from the center of the board.
    function spawn(t) {
      const [limitX, limitY] = limits(), from = { px: t.px, py: t.py };
      for (let tries = 0, room = s.size * 2.5; tries < 60; tries++, room *= 0.95) {
        t.px = rand(-limitX, limitX);
        t.py = rand(-limitY, limitY);
        const clear = o => o === t || o.px === undefined || Math.hypot(o.px - t.px, o.py - t.py) > room;
        if (clear(from) && targets.every(clear)) break;
      }
      t.heading = rand(0, 2 * Math.PI);
      t.pace = s.speed * rand(0.7, 1.3);
      t.bend = rand(-1.5, 1.5);
      t.turnIn = rand(0.2, 0.8);
      hop(t, limitY, rand(0, 1));
    }

    function hop(t, limitY, u = 0) {
      t.u = u; // how far through the hop, 0 to 1
      t.hopHeight = 2 * limitY * rand(0.35, 1);
      t.hopTime = rand(1, 1.5) * 220 / s.speed;
    }

    function step(t, dt, limitX, limitY) {
      if (s.move === 'hop') {
        t.px += Math.sign(Math.cos(t.heading)) * t.pace * 0.7 * dt;
        t.u += dt / t.hopTime;
        if (t.u >= 1) hop(t, limitY);
        t.py = limitY - t.hopHeight * 4 * t.u * (1 - t.u);
      } else {
        if (s.move === 'zigzag') {
          t.turnIn -= dt;
          if (t.turnIn <= 0) { t.turnIn = rand(0.3, 0.9); t.heading += pick([-1, 1]) * rand(0.8, 2.4); }
        } else t.heading += t.bend * dt;
        t.px += Math.cos(t.heading) * t.pace * dt;
        t.py += Math.sin(t.heading) * t.pace * dt;
        if (Math.abs(t.py) > limitY) { t.py = clamp(t.py, -limitY, limitY); t.heading = -t.heading; t.bend = -t.bend; }
      }
      if (Math.abs(t.px) > limitX) { t.px = clamp(t.px, -limitX, limitX); t.heading = Math.PI - t.heading; t.bend = -t.bend; }
    }

    const draw = t => t.move(placeOf(board).width / 2 + t.px, placeOf(board).height / 2 + t.py);
    board.append(...targets);
    targets.forEach(t => { spawn(t); draw(t); });

    let last;
    ctx.loop(now => {
      const dt = Math.min((now - (last ?? now)) / 1000, 0.1), area = limits();
      last = now;
      for (const t of targets) { step(t, dt, ...area); draw(t); }
    });

    rush(ctx, 'target', e => {
      const at = pointIn(e, board), nearest = targets.reduce((a, b) => distance(at, b) < distance(at, a) ? b : a);
      return distance(at, nearest) <= s.size / 2 && nearest;
    }, t => { spawn(t); draw(t); });
  },
};
