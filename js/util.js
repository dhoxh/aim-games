// Every game draws its random numbers here, so Aimle can seed them and give everyone the same challenge.
let random = Math.random;
export function seedRandom(seed) {
  if (seed === undefined) { random = Math.random; return; }
  let a = Math.imul(seed + 1, 0x9e3779b1); // mulberry32
  random = () => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const rand = (min, max) => min + random() * (max - min);
export const pick = list => list[Math.floor(random() * list.length)];
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

export function median(list) {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// All durations are in milliseconds.
export const fmtMs = v => `${Math.round(v)} ms`;
export function fmtTime(v) {
  const m = Math.floor(v / 60000), s = (v % 60000) / 1000;
  return m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : `${s.toFixed(2)} s`;
}

export function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

export function svg(tag, attrs = {}, ...kids) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
}

// The site's lettering: the dot of each i is the player's ball.
export function wordmark(text) {
  const node = el('span', { className: 'wordmark' }, ...text.split(/(i)/).map(part => part === 'i' ? el('i', { textContent: 'ı' }) : part));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', text);
  return node;
}

// A target centered on (x, y) of its parent: a ball, or a pill if it is taller than it is wide.
// `moving` gives it its own GPU layer, so moving it never repaints anything.
export function ball(size, height = size, moving = false) {
  const node = el('div', { className: moving ? 'ball moving' : 'ball' });
  node.style.width = `${size}px`;
  node.style.height = `${height}px`;
  node.core = (height - size) / 2; // half the straight part of a pill
  node.move = (x, y) => {
    node.x = x;
    node.y = y;
    node.style.transform = `translate(${x - size / 2}px, ${y - height / 2}px)`;
  };
  return node;
}

// Where an element is on the page. Measured once, and again only after something resizes, because
// measuring on every frame or mouse move makes the browser work out the whole layout each time.
const places = new Map();
export const forgetPlaces = () => places.clear();
addEventListener('resize', forgetPlaces);
export function placeOf(node) {
  let place = places.get(node);
  if (!place) places.set(node, place = node.getBoundingClientRect());
  return place;
}

// Pointer position relative to an element.
export function pointIn(e, node) {
  const place = placeOf(node);
  return { x: e.clientX - place.left, y: e.clientY - place.top };
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Distance to the middle line of a ball or pill: it is hit when this is within half its width.
export const distanceTo = (p, node) => Math.hypot(p.x - node.x, Math.max(0, Math.abs(p.y - node.y) - node.core));

export const HIT_WITH = {
  key: 'hit', label: 'Counts as touching', type: 'select',
  options: [['edge', 'Any part of the cursor ball'], ['center', 'Center of the cursor']],
};
