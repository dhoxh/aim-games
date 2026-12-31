// How a tracking target moves. Each style gets { s, at, tick } and returns { step(dt, limitX, limitY), lasts }.
// `at` is the shared position and velocity, measured from the center of the play area.
import { rand, pick, clamp } from './util.js';

// Rhythmic paths: position at phase p, each axis from -1 to 1.
const PATHS = {
  side: p => [Math.sin(p), 0],
  vertical: p => [0, Math.sin(p)],
  circle: p => [Math.cos(p), Math.sin(p)],
  eight: p => [Math.sin(p), Math.sin(2 * p)],
};

function bounce(at, limitX, limitY, flip) {
  if (Math.abs(at.x) > limitX) { at.x = clamp(at.x, -limitX, limitX); at.vx = -at.vx; flip?.('x'); }
  if (Math.abs(at.y) > limitY) { at.y = clamp(at.y, -limitY, limitY); at.vy = -at.vy; flip?.('y'); }
}

function rhythm(o) {
  const { s, at } = o, beat = 60 / s.tempo;
  const path = o.path = s.path === 'any' ? pick(Object.values(PATHS).filter(p => p !== o.path)) : PATHS[s.path];
  const from = { ...at };
  let since = 0;
  o.phase ??= 0;
  return {
    lasts: beat * 8,
    step(dt, limitX, limitY) {
      const { x, y } = at, beats = Math.floor(o.phase / (Math.PI / 2));
      o.phase += dt / beat * Math.PI / 2; // one full cycle every four beats
      since += dt;
      // Over the first two beats, blend from where the target was coasting onto the new path.
      const u = Math.min(1, since / (beat * 2)), ease = u * u * (3 - 2 * u), [px, py] = path(o.phase);
      const coast = beat / 2 * (1 - Math.exp(-since / (beat / 2)));
      at.x = px * limitX * ease + clamp(from.x + from.vx * coast, -limitX, limitX) * (1 - ease);
      at.y = py * limitY * ease + clamp(from.y + from.vy * coast, -limitY, limitY) * (1 - ease);
      at.vx = (at.x - x) / dt;
      at.vy = (at.y - y) / dt;
      if (s.tick && Math.floor(o.phase / (Math.PI / 2)) > beats) o.tick();
    },
  };
}

function sporadic({ s, at }) {
  const goal = { x: 0, y: 0 };
  let turnIn = 0;
  return {
    lasts: rand(3, 6),
    step(dt, limitX, limitY) {
      turnIn -= dt;
      if (turnIn <= 0) {
        turnIn = rand(0.4, 1.6) / s.turns;
        if (rand(0, 100) < s.jumps) { at.x = rand(-limitX, limitX); at.y = rand(-limitY, limitY); }
        // Head for a random point, so it covers the whole area and never sticks to a wall.
        const angle = Math.atan2(rand(-limitY, limitY) - at.y, rand(-limitX, limitX) - at.x), v = s.speed * rand(0.4, 1.6);
        goal.x = Math.cos(angle) * v;
        goal.y = Math.sin(angle) * v;
      }
      const follow = 1 - Math.exp(-dt / 0.07);
      at.vx += (goal.x - at.vx) * follow;
      at.vy += (goal.y - at.vy) * follow;
      at.x += at.vx * dt;
      at.y += at.vy * dt;
      bounce(at, limitX, limitY, axis => { goal[axis] = -goal[axis]; });
    },
  };
}

// One long, gently bending line at a steady pace.
function smooth({ s, at }) {
  let heading = rand(0, 2 * Math.PI), bend = 0, bendTo = 0, pace = 0, paceTo = 1, changeIn = 0;
  return {
    step(dt, limitX, limitY) {
      changeIn -= dt;
      if (changeIn <= 0) { changeIn = rand(0.8, 1.8); bendTo = rand(-1.8, 1.8); paceTo = rand(0.75, 1.2); }
      const follow = 1 - Math.exp(-dt / 0.35);
      bend += (bendTo - bend) * follow;
      pace += (paceTo - pace) * follow;
      heading += bend * dt;
      // Turn back early near an edge, so it curves away instead of bouncing.
      const near = Math.max(Math.abs(at.x) / (limitX || 1), Math.abs(at.y) / (limitY || 1));
      if (near > 0.55) {
        const off = Math.atan2(-at.y, -at.x) - heading, turn = Math.atan2(Math.sin(off), Math.cos(off));
        heading += clamp(turn, -1, 1) * (near - 0.55) * 14 * dt;
      }
      at.vx = Math.cos(heading) * s.speed * pace;
      at.vy = Math.sin(heading) * s.speed * pace;
      at.x = clamp(at.x + at.vx * dt, -limitX, limitX);
      at.y = clamp(at.y + at.vy * dt, -limitY, limitY);
    },
  };
}

// Runs left and right along the ground, and jumps. It runs at 70% speed, since jumping already makes it hard.
function jump({ s, at }) {
  let side = pick([-1, 1]), turnIn = 0.6, jumpIn = rand(0.2, 0.7);
  return {
    step(dt, limitX, limitY) {
      const height = 2 * limitY * s.jumpHeight / 100, gravity = Math.max(1, 12.5 * height); // a full jump takes 0.8 s
      turnIn -= dt;
      if (turnIn <= 0) { turnIn = rand(0.4, 1.6) * 2 / s.turns; side = -side; }
      at.vx += (side * s.speed * 0.7 - at.vx) * (1 - Math.exp(-dt / 0.06));
      at.vy += gravity * dt;
      at.x += at.vx * dt;
      at.y += at.vy * dt;
      if (Math.abs(at.x) > limitX) { at.x = clamp(at.x, -limitX, limitX); at.vx = 0; side = -Math.sign(at.x) || 1; }
      if (at.y >= limitY) {
        at.y = limitY;
        at.vy = 0;
        jumpIn -= dt;
        if (jumpIn <= 0) { jumpIn = rand(0, 0.5); at.vy = -Math.sqrt(2 * gravity * height * rand(0.55, 1)); }
      }
      at.y = Math.max(-limitY, at.y);
    },
  };
}

// Drifts, then snaps to a new spot.
function flick({ s, at }) {
  let snapIn = 0;
  return {
    step(dt, limitX, limitY) {
      snapIn -= dt;
      if (snapIn <= 0) {
        snapIn = s.stay * rand(0.7, 1.3);
        const { x, y } = at;
        for (let tries = 0; tries < 30; tries++) {
          at.x = rand(-limitX, limitX);
          at.y = rand(-limitY, limitY);
          if (Math.hypot(at.x - x, at.y - y) > limitX * 0.5) break;
        }
        const angle = rand(0, 2 * Math.PI);
        at.vx = Math.cos(angle) * s.speed * 0.3;
        at.vy = Math.sin(angle) * s.speed * 0.3;
      }
      at.x += at.vx * dt;
      at.y += at.vy * dt;
      bounce(at, limitX, limitY);
    },
  };
}

const STYLES = { rhythm, sporadic, smooth, jump, flick };

// Returns move(dt, limitX, limitY), which keeps `at` up to date.
export function mover(s, at, tick) {
  const shared = { s, at, tick };
  let style, current, left = 0;
  return (dt, limitX, limitY) => {
    left -= dt;
    if (left <= 0) {
      style = s.motion !== 'mixed' ? s.motion : style === 'rhythm' ? 'sporadic' : 'rhythm';
      current = STYLES[style](shared);
      left = current.lasts ?? Infinity;
    }
    current.step(dt, limitX, limitY);
  };
}
