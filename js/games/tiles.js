import { pick, shuffle, el } from '../util.js';
import { RUSH_SETTINGS, rushScore, rushHow, rush } from '../rush.js';

export default {
  id: 'tiles',
  name: 'Tile Frenzy',
  score: rushScore('tile'),
  how: rushHow('Click the tiles. Each one moves when you hit it.'),

  settings: [
    ...RUSH_SETTINGS,
    'Tiles',
    { key: 'tiles', label: 'Tiles at once', type: 'range', min: 1, max: 20, step: 1, def: 3 },
    { key: 'grid', label: 'Grid', type: 'range', min: 2, max: 10, step: 1, def: 3 },
    { key: 'size', label: 'Size', type: 'range', min: 10, max: 300, step: 5, unit: 'px', def: 110 },
    { key: 'gap', label: 'Space between', type: 'range', min: 0, max: 200, step: 5, unit: '%', def: 40 },
    { key: 'round', label: 'Roundness', type: 'range', min: 0, max: 50, step: 1, unit: '%', def: 0, look: true },
    { key: 'lines', label: 'Show the grid', type: 'toggle', def: false, look: true },
  ],

  play(ctx) {
    const { s, board } = ctx;
    const cells = Array.from({ length: s.grid ** 2 }, () => el('div', { className: 'cell' }));
    const grid = el('div', { className: `grid${s.lines ? '' : ' bare'}` }, ...cells);
    // The gap is a share of the grid, so everything shrinks together on a small screen.
    const gap = s.gap / 100, span = s.grid + (s.grid - 1) * gap;
    for (const [name, value] of [['size', `${s.size * span}px`], ['n', s.grid], ['gap', `calc(var(--side) * ${gap / span})`], ['round', `${s.round}%`]]) grid.style.setProperty(`--${name}`, value);
    board.append(grid);

    const setDark = (cell, on) => { cell.dark = on; cell.classList.toggle('dark', on); };
    // One cell stays empty so a tapped tile always has somewhere new to go.
    shuffle([...cells]).slice(0, Math.min(s.tiles, cells.length - 1)).forEach(c => setDark(c, true));

    rush(ctx, 'tile', e => e.target.dark && e.target, cell => {
      const empty = cells.filter(c => !c.dark); // so it never lands where it just was
      setDark(cell, false);
      setDark(pick(empty), true);
    });
  },
};
