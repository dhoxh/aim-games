import { CROSSHAIRS } from './cursor.js';
import reaction from './games/reaction.js';
import tiny from './games/tiny.js';
import tiles from './games/tiles.js';
import ballsheet from './games/ballsheet.js';
import wall from './games/wall.js';
import donttap from './games/donttap.js';
import tracking from './games/tracking.js';
import schulte from './games/schulte.js';

// Every game can have its own crosshair instead of the shared one.
for (const game of [reaction, tiny, tiles, ballsheet, wall, donttap, tracking, schulte]) {
  game.settings.push('Crosshair', {
    key: 'crosshair', label: 'In this game', type: 'select', def: game.crosshair ?? 'shared', look: true,
    options: [['shared', 'Same as everywhere'], ...CROSSHAIRS.map(c => [c.id, c.name])],
  });
}

/* Pictures: t target, c cursor, b board, g grid lines, l path, n numbers, h hit */
const cursor = (x, y, r = 4.5) => `<circle class="c" cx="${x}" cy="${y}" r="${r}"/>`;
const dots = (r, ...spots) => `<g class="t">${spots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const board = (n, inside = '') => {
  const lines = Array.from({ length: n - 1 }, (_, i) => 20 + 60 / n * (i + 1)).map(p => `M${p} 20v60M20 ${p}h60`).join('');
  return `<rect class="b" x="20" y="20" width="60" height="60"/>${inside}<path class="g" d="M20 20h60v60H20z${lines}"/>`;
};
const numbers = (...list) => `<g class="n">${list.map((n, i) => n && `<text x="${30 + i % 3 * 20}" y="${31 + Math.floor(i / 3) * 20}">${n}</text>`).join('')}</g>`;
const path = d => `<path class="l" d="${d}"/>`;

// `set` picks the mode. An entry's page is #slug.
const entry = (slug, game, name, hint, picture, set = {}) => ({ slug, game, name, hint, picture, set });

export const CATALOG = [
  ['Reaction', [
    entry('reaction', reaction, 'Reaction', 'Click when it turns yellow', '<rect x="8" y="22" width="84" height="56" rx="6" fill="#ffd60a"/>' + cursor(50, 50), { mode: 'click' }),
    entry('flick', reaction, 'Flick', 'Snap to the ball', dots(12, [68, 38]) + path('M30 68L54 47') + cursor(28, 70), { mode: 'flick' }),
  ]],
  ['Clicking', [
    entry('tiny', tiny, 'Tiny Targets', 'Small dots, precise clicks', dots(3, [20, 34], [78, 28], [64, 72], [30, 76]) + '<path fill="#000" d="M44 38h12v6h6v12h-6v6H44v-6h-6V44h6z"/><path fill="#fff" d="M48 42h4v6h6v4h-6v6h-4v-6h-6v-4h6z"/>'),
    entry('tiles', tiles, 'Tile Frenzy', 'Three tiles, no grid', '<path class="t" d="M20 20h16v16H20zM64 42h16v16H64zM42 64h16v16H42z"/>' + cursor(28, 28)),
    entry('ballsheet', ballsheet, 'Ballsheet', 'Eat to stay alive', path('M30 34L62 62') + dots(12, [70, 68]) + cursor(30, 34, 7)),
    entry('wall', wall, 'Ballsheet Wall', 'Clear every ball', dots(6, [2, 24], [22, 18], [42, 26], [62, 17], [82, 25], [102, 20], [12, 48], [32, 46], [72, 50], [92, 46], [0, 74], [20, 78], [42, 70], [62, 80], [82, 72], [100, 78]) + cursor(52, 48)),
    entry('donttap', donttap, "Don't Tap", 'Only the dark tiles', board(4, '<path class="t" d="M35 20h15v15H35zM65 35h15v15H65zM20 65h15v15H20z"/>') + cursor(42.5, 27.5), { mode: 'frenzy' }),
    entry('patterns', donttap, 'Patterns', 'Clear each pattern', board(4, '<path class="t" d="M35 35h30v30H35z"/>') + cursor(42.5, 42.5), { mode: 'patterns' }),
  ]],
  ['Tracking', [
    entry('tracking', tracking, 'Tracking', 'It glides, then darts', path('M8 62C22 20 36 20 46 50L62 26 74 70 92 40') + dots(11, [46, 50]) + cursor(46, 50), { track: 'cursor', motion: 'mixed' }),
    entry('rhythm', tracking, 'Rhythmic', 'Smooth, to a beat', path('M4 50C18 14 32 14 50 50S82 86 96 50') + dots(11, [50, 50]) + cursor(50, 50), { track: 'cursor', motion: 'rhythm' }),
    entry('sporadic', tracking, 'Sporadic', 'Sudden changes', path('M6 70L24 28 40 62 58 34 70 74 94 30') + dots(11, [58, 38]) + cursor(58, 38), { track: 'cursor', motion: 'sporadic' }),
    entry('eyes', tracking, 'Eyes Only', 'Follow without the cursor', path('M4 50C18 14 32 14 50 50S82 86 96 50') + dots(11, [50, 50]), { track: 'eyes' }),
  ]],
  ['Numbers', [
    entry('schulte', schulte, 'Schulte', 'Find them in order', board(3, numbers(7, 2, 5, 4, 9, 1, 8, 3, 6)) + cursor(78, 57), { mode: 'classic' }),
    entry('schulte-frenzy', schulte, 'Schulte Frenzy', 'Three numbers at a time', board(3, numbers('', 2, '', '', '', 1, 3)) + cursor(78, 57), { mode: 'frenzy' }),
    entry('schulte-blind', schulte, 'Schulte Blind', 'They hide after the first', board(3, '<rect class="h" x="60" y="40" width="20" height="20"/>') + cursor(70, 50), { mode: 'blind' }),
  ]],
];

export const ENTRIES = CATALOG.flatMap(([, entries]) => entries);
