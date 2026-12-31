import { clamp } from './util.js';

// The crosshair catalog. Each entry fills in the crosshair settings it names.
export const CROSSHAIRS = [
  { id: 'ball', name: 'Ball', set: { shape: 'ball', size: 18 } },
  { id: 'dot', name: 'Dot', set: { shape: 'ball', size: 8 } },
  { id: 'ring', name: 'Ring', set: { shape: 'ring', size: 18 } },
  { id: 'plus', name: 'Zeeq plus', set: { shape: 'plus', plusSize: 12, plusWidth: 2, plusOutline: 2 } },
  { id: 'plus-small', name: 'Zeeq plus, small', set: { shape: 'plus', plusSize: 10, plusWidth: 2, plusOutline: 2 } },
  { id: 'arrow', name: 'Arrow', set: { shape: 'system' } },
];

const round = s => s.shape === 'ball' || s.shape === 'ring', plus = s => s.shape === 'plus';

export const CROSSHAIR_SETTINGS = [
  { key: 'shape', type: 'crosshairs', def: 'ball' },
  { key: 'size', label: 'Size', type: 'range', min: 4, max: 128, step: 2, unit: 'px', def: 18, when: round },
  { key: 'color', label: 'Color', type: 'color', def: '#ff0000', when: round },
  { key: 'outline', label: 'Outline', type: 'range', min: 0, max: 12, step: 1, unit: 'px', def: 0, when: round },
  { key: 'outlineColor', label: 'Outline color', type: 'color', def: '#ffffff', when: s => s.shape === 'ball' && s.outline > 0 },
  { key: 'dot', label: 'Center dot', type: 'range', min: 0, max: 20, step: 1, unit: 'px', def: 0, when: round },
  { key: 'dotColor', label: 'Dot color', type: 'color', def: '#ffffff', when: s => round(s) && s.dot > 0 },
  { key: 'plusSize', label: 'Size', type: 'range', min: 4, max: 128, step: 2, unit: 'px', def: 12, when: plus },
  { key: 'plusWidth', label: 'Thickness', type: 'range', min: 1, max: 30, step: 1, unit: 'px', def: 2, when: plus },
  { key: 'plusColor', label: 'Color', type: 'color', def: '#ffffff', when: plus },
  { key: 'plusOutline', label: 'Outline', type: 'range', min: 0, max: 12, step: 1, unit: 'px', def: 2, when: plus },
  { key: 'plusOutlineColor', label: 'Outline color', type: 'color', def: '#000000', when: s => plus(s) && s.plusOutline > 0 },
  { key: 'opacity', label: 'Opacity', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 100, when: s => s.shape !== 'system' },
];

function plusSvg(s) {
  // Arms and thickness must both be odd or both even, or the plus can't be centered on whole pixels.
  const size = Math.min(128, s.plusSize + (s.plusSize + s.plusWidth) % 2), edge = s.plusOutline, mid = size / 2;
  const bars = (width, inset, color) => {
    const length = Math.max(width, size - 2 * inset), across = mid - width / 2, along = mid - length / 2;
    return `<g fill='${color}'><rect x='${across}' y='${along}' width='${width}' height='${length}'/><rect x='${along}' y='${across}' width='${length}' height='${width}'/></g>`;
  };
  const thick = Math.min(s.plusWidth, size - 2 * edge > 0 ? size - 2 * edge : s.plusWidth);
  return [size, `<g shape-rendering='crispEdges'>${edge ? bars(Math.min(size, thick + 2 * edge), 0, s.plusOutlineColor) : ''}${bars(clamp(thick, 1, size), edge, s.plusColor)}</g>`];
}

function roundSvg(s) {
  const r = s.size / 2, ring = s.shape === 'ring', line = Math.min(ring ? Math.max(s.outline, 2) : s.outline, r);
  return [s.size, `<circle cx='${r}' cy='${r}' r='${r - line / 2}' fill='${ring ? 'none' : s.color}' stroke='${ring ? s.color : s.outlineColor}' stroke-width='${line}'/>`
    + `<circle cx='${r}' cy='${r}' r='${Math.min(s.dot / 2, r)}' fill='${s.dotColor}'/>`];
}

// { src, size } for a crosshair, or null for the system arrow.
export function crosshairImage(s) {
  if (s.shape === 'system') return null;
  const [size, shapes] = plus(s) ? plusSvg(s) : roundSvg(s);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><g opacity='${s.opacity / 100}'>${shapes}</g></svg>`;
  return { size, src: `data:image/svg+xml;base64,${btoa(svg)}` };
}

export function cursorCss(s) {
  const image = crosshairImage(s);
  if (!image) return 'auto';
  const mid = Math.floor(image.size / 2);
  return `url("${image.src}") ${mid} ${mid}, crosshair`;
}

// How far from its center the cursor can touch things. A plus or arrow only points.
export const cursorRadius = s => round(s) ? s.size / 2 : 0;
