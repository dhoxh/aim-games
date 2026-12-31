import { rand, pick, mean, el, ball, pointIn, placeOf, distance, fmtMs, fmtTime } from '../util.js';

// Attackers: size and speed are multiples of the settings, hits is how many clicks they take.
const KINDS = {
  regular: { size: 1, speed: 1, hits: 1 },
  sprinter: { size: 0.75, speed: 1.8, hits: 1 },
  heavy: { size: 1.7, speed: 0.6, hits: 3 },
};
const WAVES = {
  mixed: ['regular', 'regular', 'regular', 'regular', 'sprinter', 'sprinter', 'heavy'],
  regular: ['regular'],
  sprinters: ['sprinter', 'sprinter', 'sprinter', 'regular'],
  heavies: ['heavy', 'heavy', 'regular'],
};
const BLOB = 90;

export default {
  id: 'defend',
  name: 'Defend',
  score: () => ({ lower: false, format: v => `${v} stopped` }),
  how: s => ['Click the attackers before they reach the blob.', `${s.wave === 'mixed' || s.wave === 'heavies' ? 'Big ones take three clicks. ' : ''}${s.time ? `Hold out for ${s.time} seconds.` : 'It gets harder until the blob falls.'}`],

  settings: [
    'Blob',
    { key: 'health', label: 'Health', type: 'range', min: 1, max: 20, step: 1, def: 5 },
    { key: 'time', label: 'Attack lasts (0 = until it falls)', type: 'range', min: 0, max: 300, step: 5, unit: 's', def: 0 },
    { key: 'missHurts', label: 'A missed click costs health', type: 'toggle', def: false },
    'Attackers',
    { key: 'wave', label: 'Who attacks', type: 'select', def: 'mixed', options: [['mixed', 'Everyone'], ['regular', 'Regulars'], ['sprinters', 'Mostly sprinters'], ['heavies', 'Mostly heavies']] },
    { key: 'path', label: 'They come in', type: 'select', def: 'straight', options: [['straight', 'Straight'], ['weave', 'Weaving'], ['spiral', 'Spiraling']] },
    { key: 'rate', label: 'How many', type: 'range', min: 0.2, max: 5, step: 0.1, unit: '/s', def: 1.2 },
    { key: 'speed', label: 'Speed', type: 'range', min: 20, max: 800, step: 10, unit: 'px/s', def: 130 },
    { key: 'ramp', label: 'Harder every 10 s', type: 'range', min: 0, max: 100, step: 5, unit: '%', def: 20 },
    { key: 'size', label: 'Size', type: 'range', min: 10, max: 120, step: 2, unit: 'px', def: 44 },
  ],

  play({ s, board, ...ctx }) {
    const blob = el('div', { className: 'blob' }, el('i'), el('i'));
    board.append(blob);
    let attackers = [], started, last, clock = 0, due = 0.6, spawned = 0, stopped = 0, leaked = 0, health = s.health, misses = 0, clicks = 0;
    const times = [];

    const status = () => {
      ctx.hud({ Health: health, Stopped: stopped, ...(s.time && { Time: `${Math.max(0, s.time - clock).toFixed(1)} s` }) });
      blob.style.scale = 0.55 + 0.45 * Math.max(0, health) / s.health;
    };
    status();

    const harder = () => 1 + s.ramp / 100 * clock / 10;

    function spawn(now) {
      const kind = KINDS[pick(WAVES[s.wave])], size = s.size * kind.size, a = ball(size, size, true), { width, height } = placeOf(board);
      a.angle = rand(0, 2 * Math.PI);
      // Start just outside whichever edge lies in that direction.
      a.far = Math.min(width / 2 / Math.abs(Math.cos(a.angle)), height / 2 / Math.abs(Math.sin(a.angle))) + size / 2;
      // Scaled so the short way in from the top takes as long as the long way in from the side.
      const fair = a.far / ((width + height) / 4);
      Object.assign(a, { size, hits: kind.hits, pace: s.speed * kind.speed * fair * (1 + (harder() - 1) / 2), born: now, swing: rand(0, 6), side: pick([-1, 1]) });
      attackers.push(a);
      board.append(a);
      place(a, 0, 0);
      spawned++;
    }

    function place(a, dt, now) {
      const { width, height } = placeOf(board);
      a.far -= a.pace * dt;
      if (s.path === 'spiral') a.angle += a.side * a.pace * dt / Math.max(a.far, 60) * 0.8;
      const angle = a.angle + (s.path === 'weave' ? Math.sin(now / 260 + a.swing) * 55 / Math.max(a.far, 90) : 0);
      a.move(width / 2 + Math.cos(angle) * a.far, height / 2 + Math.sin(angle) * a.far);
    }

    const remove = a => { a.remove(); attackers = attackers.filter(b => b !== a); };

    function hurt() {
      health--;
      ctx.sound('miss');
      blob.animate([{ background: 'var(--miss)' }, {}], { duration: 350, pseudoElement: '::before' });
      status();
      if (health <= 0) end();
    }

    function frame(t) {
      const dt = Math.min((t - (last ?? t)) / 1000, 0.1);
      last = t;
      clock += dt;
      if (!s.time || clock < s.time) {
        due -= dt * s.rate * harder();
        while (due <= 0) { due += 1; spawn(t); }
      } else if (!attackers.length) return end();
      for (const a of attackers) {
        place(a, dt, t);
        if (a.far < BLOB / 2 + a.size * 0.3) { leaked++; remove(a); hurt(); if (health <= 0) return; }
      }
      status();
    }

    // How many the whole attack would send, so falling early still counts the ones that never came.
    function planned() {
      if (!s.time) return spawned;
      const total = s.rate * (s.time + s.ramp / 100 * s.time * s.time / 20);
      return Math.max(spawned, Math.floor(total + 0.4));
    }

    function end() {
      ctx.finish({
        value: stopped,
        share: stopped / Math.max(1, planned()),
        label: health > 0 ? 'The blob is safe' : `The blob fell after ${fmtTime(clock * 1000)}`,
        rows: [
          ['Got through', leaked], ['Accuracy', clicks ? `${Math.round((clicks - misses) / clicks * 100)}%` : '–'],
          ['Average time to stop', times.length ? fmtMs(mean(times)) : '–'],
        ],
        series: { name: 'Time to stop each attacker', points: times.map((value, i) => ({ label: `Attacker ${i + 1}`, value })) },
      });
    }

    function begin() {
      if (started) return;
      started = true;
      ctx.note('');
      ctx.loop(frame);
    }

    ctx.on(board, 'pointerdown', e => {
      if (!started) return begin();
      if (e.button !== 0) return;
      clicks++;
      const at = pointIn(e, board), hit = attackers.filter(a => distance(at, a) <= a.size / 2).sort((a, b) => a.far - b.far)[0];
      if (!hit) { misses++; if (s.missHurts) hurt(); else ctx.sound('miss'); return; }
      ctx.sound('hit');
      if (--hit.hits > 0) {
        const hole = hit.hits === 1 ? 50 : 28; // each hit hollows a heavy out
        hit.style.background = `radial-gradient(circle closest-side, var(--board) ${hole}%, var(--target) ${hole + 3}%)`;
        return;
      }
      times.push(e.timeStamp - hit.born);
      stopped++;
      remove(hit);
      status();
    });

    return { begin };
  },
};
