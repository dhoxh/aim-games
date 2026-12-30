export const rand = (min, max) => min + Math.random() * (max - min);
export const pick = list => list[Math.floor(Math.random() * list.length)];
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

export function median(list) {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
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

// A round target centered on (x, y) of its parent.
export function ball(size) {
  const node = el('div', { className: 'ball' });
  node.style.width = node.style.height = `${size}px`;
  node.move = (x, y) => {
    node.x = x;
    node.y = y;
    node.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px)`;
  };
  return node;
}

// Pointer position relative to an element, and its distance to a ball inside that element.
export function pointIn(e, node) {
  const box = node.getBoundingClientRect();
  return { x: e.clientX - box.left - node.clientLeft, y: e.clientY - box.top - node.clientTop };
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const HIT_WITH = {
  key: 'hit', label: 'Counts as touching', type: 'select',
  options: [['edge', 'Any part of the cursor ball'], ['center', 'Center of the cursor']],
};
