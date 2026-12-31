import { rand, ball, pointIn, distance } from '../util.js';
import { RUSH_SETTINGS, rushScore, rushHow, rush } from '../rush.js';

export default {
  id: 'tiny',
  name: 'Tiny Targets',
  crosshair: 'plus',
  score: rushScore('target'),
  how: rushHow('Click the tiny dots. Precision first, then speed.'),

  settings: [
    ...RUSH_SETTINGS,
    'Targets',
    { key: 'count', label: 'Targets at once', type: 'range', min: 1, max: 30, step: 1, def: 3 },
    { key: 'size', label: 'Size', type: 'range', min: 2, max: 60, step: 1, unit: 'px', def: 12 },
    { key: 'spread', label: 'Area used', type: 'range', min: 5, max: 100, step: 5, unit: '%', def: 60 },
  ],

  play(ctx) {
    const { s, board } = ctx;
    const targets = Array.from({ length: s.count }, () => ball(s.size));

    function place(target) {
      const w = board.clientWidth, h = board.clientHeight;
      const spanX = Math.max(0, w - s.size) * s.spread / 100, spanY = Math.max(0, h - s.size) * s.spread / 100;
      const from = { x: target.x, y: target.y };
      // Keep clear of the other targets and of where it just was, as far as the area allows.
      for (let tries = 0, room = 60; tries < 100; tries++, room *= 0.97) {
        target.move(w / 2 + rand(-0.5, 0.5) * spanX, h / 2 + rand(-0.5, 0.5) * spanY);
        const clear = p => p === target || p.x === undefined || distance(p, target) > s.size + room;
        if (clear(from) && targets.every(clear)) break;
      }
    }
    targets.forEach(place);
    board.append(...targets);

    rush(ctx, 'target', e => {
      const at = pointIn(e, board);
      return targets.find(t => distance(at, t) <= s.size / 2);
    }, place);
  },
};
