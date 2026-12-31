import { CROSSHAIRS } from './cursor.js';
import reaction from './games/reaction.js';
import tiny from './games/tiny.js';
import tiles3x3 from './games/tiles.js';
import ballsheet from './games/ballsheet.js';
import wall from './games/wall.js';
import donttap from './games/donttap.js';
import tracking from './games/tracking.js';
import float from './games/float.js';
import defend from './games/defend.js';
import aimle from './games/aimle.js';
import schulte from './games/schulte.js';

// Every game can have its own crosshair instead of the shared one.
for (const game of [aimle, reaction, tiny, tiles3x3, ballsheet, wall, donttap, float, defend, tracking, schulte]) {
  game.settings.push('Crosshair', {
    key: 'crosshair', label: 'In this game', type: 'select', def: game.crosshair ?? 'shared', look: true,
    options: [['shared', 'Same as everywhere'], ...CROSSHAIRS.map(c => [c.id, c.name])],
  });
}

/* Thumbnails, 160 by 100. Black shapes fill the frame, the red ball is the player, and fading copies show movement.
   Classes: t target, c player, b board, g grid lines, n numbers, h found, blob. */
const red = (x, y, r = 7, o = 1) => `<circle class="c" cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`;
const dot = (x, y, r, o = 1) => `<circle class="t" cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`;
const pill = (x, y, o = 1) => `<rect class="t" x="${x - 9}" y="${y - 22}" width="18" height="44" rx="9" opacity="${o}"/>`;
// Ghosts of a pill along the way to where it is now, which is the last spot.
const pills = (...spots) => spots.map(([x, y], i) => pill(x, y, i === spots.length - 1 ? 1 : 0.07 + 0.3 * ((i + 1) / spots.length) ** 2)).join('');
const tiles = (size, ...spots) => spots.map(([x, y]) => `<rect class="t" x="${x}" y="${y}" width="${size}" height="${size}"/>`).join('');
const board = (inside, w = 40, h = 40, top = -10) => '<rect class="b" width="160" height="100"/>' + inside
  + `<path class="g" d="${[1, 2, 3].map(i => `M${i * w} 0v100`).join('')}${[1, 2].map(i => `M0 ${top + i * h}h160`).join('')}"/>`;
const numbers = (list, o = 1) => `<g class="n" opacity="${o}">${list.map((n, i) => n && `<text x="${20 + i % 4 * 40}" y="${17.5 + Math.floor(i / 4) * 33.3}">${n}</text>`).join('')}</g>`;
const table = inside => board(inside, 40, 33.3, 0);
const wallOfBalls = Array.from({ length: 35 }, (_, i) => [6 + i % 7 * 26 - (Math.floor(i / 7) % 2 ? 13 : 0), 4 + Math.floor(i / 7) * 23])
  .map(([x, y]) => x === 84 && y === 50 ? '' : dot(x, y, 9.5)).join('');

// `set` picks the mode. An entry's page is #slug.
const entry = (slug, game, name, hint, picture, set = {}) => ({ slug, game, name, hint, picture, set });

export const DAILY = entry('aimle', aimle, 'Aimle', 'Five new challenges every day', '');

// Sections are laid out in rows of seven.
export const CATALOG = [
  ['Reaction', [
    entry('reaction', reaction, 'Reaction', 'Click on yellow', '<rect width="160" height="100" fill="#ffd60a"/>' + red(80, 50, 13), { mode: 'click' }),
    entry('flick', reaction, 'Flick', 'Snap to the ball', dot(118, 40, 28) + red(20, 86, 7, 0.12) + red(39, 76, 7, 0.25) + red(59, 66, 7, 0.5) + red(79, 56), { mode: 'flick' }),
  ]],
  ['Moving', [
    entry('float', float, 'Float', 'They move, Pasu style', dot(22, 88, 13, 0.08) + dot(30, 64, 13, 0.2) + dot(42, 38, 13) + dot(128, 96, 18, 0.08) + dot(122, 68, 18, 0.2) + dot(110, 34, 18) + dot(74, 104, 10, 0.2) + dot(76, 82, 10) + red(110, 34)),
    entry('defend', defend, 'Defend', 'Keep them off the blob', '<circle class="blob" cx="80" cy="50" r="25"/><circle cx="72" cy="45" r="3.4"/><circle cx="88" cy="45" r="3.4"/>' + dot(10, 16, 17) + dot(146, 30, 11) + dot(134, 96, 18) + dot(24, 84, 9) + red(146, 30, 5)),
  ]],
  ['Numbers', [
    entry('schulte', schulte, 'Schulte', 'Find them in order', table(numbers([7, 2, 10, 5, 4, 9, 1, 12, 11, 6, 3, 8])) + red(114, 60, 5.5), { mode: 'classic' }),
    entry('schulte-frenzy', schulte, 'Schulte Frenzy', 'Three numbers at a time', table(numbers(['', 2, '', '', '', '', '', 1, 3, '', '', ''])) + red(154, 60, 5.5), { mode: 'frenzy' }),
    entry('schulte-blind', schulte, 'Schulte Blind', 'They hide after one', table('<rect class="h" x="80" y="33.3" width="40" height="33.3"/>' + numbers([7, 2, 10, 5, 4, 9, '', 12, 11, 6, 3, 8], 0.07)) + red(100, 50, 5.5), { mode: 'blind' }),
  ]],
  ['Clicking', [
    entry('tiny', tiny, 'Tiny Targets', 'Small and precise', dot(28, 30, 2.5) + dot(62, 72, 2.5) + dot(96, 22, 2.5) + dot(136, 64, 2.5) + dot(112, 84, 2.5) + red(82, 48, 5)),
    entry('tiles', tiles3x3, 'Tile Frenzy', 'Three tiles, no grid', tiles(32, [22, -6], [106, 34], [64, 74]) + red(122, 50)),
    entry('ballsheet', ballsheet, 'Ballsheet', 'Eat to stay alive', dot(26, 70, 16, 0.08) + dot(58, 28, 16, 0.18) + red(84, 68, 10) + dot(126, 36, 16)),
    entry('wall', wall, 'Ballsheet Wall', 'Clear every ball', wallOfBalls + red(84, 50)),
    entry('donttap', donttap, "Don't Tap", 'Only the dark tiles', board(tiles(40, [0, -10], [80, 30], [120, 70])) + red(100, 50), { mode: 'frenzy' }),
    entry('patterns', donttap, 'Patterns', 'Clear each pattern', board(tiles(40, [40, -10], [40, 30], [80, 30], [80, 70])) + red(60, 50), { mode: 'patterns' }),
  ]],
  ['Tracking', [
    entry('smooth', tracking, 'Smooth', 'Long, gentle curves', pills([14, 70], [38, 48], [66, 36], [96, 40], [126, 58]) + red(126, 58), { track: 'cursor', motion: 'smooth' }),
    entry('jump', tracking, 'Jump', 'It runs and jumps', '<rect class="t" y="96" width="160" height="4"/>' + pills([14, 74], [36, 74], [54, 50], [76, 32], [102, 28]) + red(102, 28), { track: 'cursor', motion: 'jump' }),
    entry('flick-track', tracking, 'Flick Track', 'It snaps, you follow', pill(30, 66, 0.15) + red(52, 59, 7, 0.15) + red(74, 51, 7, 0.3) + red(97, 43, 7, 0.6) + pill(128, 36) + red(128, 36), { track: 'cursor', motion: 'flick' }),
    entry('rhythm', tracking, 'Rhythmic', 'Swings to a beat', pills([16, 34], [48, 66], [80, 34], [112, 66], [144, 34]) + red(144, 34), { track: 'cursor', motion: 'rhythm' }),
    entry('sporadic', tracking, 'Sporadic', 'Sudden changes', pills([18, 72], [66, 24], [40, 50], [96, 78], [134, 38]) + red(134, 38), { track: 'cursor', motion: 'sporadic' }),
    entry('tracking', tracking, 'Mixed', 'It glides, then darts', pills([10, 62], [30, 48], [52, 44], [74, 52], [104, 24], [138, 70]) + red(138, 70), { track: 'cursor', motion: 'mixed' }),
    entry('eyes', tracking, 'Eyes Only', 'No cursor, just eyes', '<path class="t" d="M14 50Q80-22 146 50Q80 122 14 50z"/><circle class="b" cx="80" cy="50" r="27"/>' + dot(88, 46, 14), { track: 'eyes' }),
  ]],
];

export const ENTRIES = [DAILY, ...CATALOG.flatMap(([, entries]) => entries)];

// The catalog entry that matches a game with these settings.
export const entryFor = (game, s) => ENTRIES.find(e => e.game === game && Object.entries(e.set).every(([key, value]) => s[key] === value));
