import * as store from './store.js';
import { el, svg } from './util.js';
import { resultsCard } from './results.js';
import reaction from './games/reaction.js';
import tracking from './games/tracking.js';
import ballsheet from './games/ballsheet.js';
import wall from './games/wall.js';
import donttap from './games/donttap.js';
import tiles from './games/tiles.js';
import schulte from './games/schulte.js';

const GAMES = [reaction, tracking, ballsheet, wall, donttap, tiles, schulte];

const GLOBAL = [
  'Look',
  { key: 'bg', label: 'Background', type: 'color', def: '#e5e5e5' },
  { key: 'board', label: 'Boards and cells', type: 'color', def: '#f6f6f6' },
  { key: 'target', label: 'Targets', type: 'color', def: '#000000' },
  { key: 'targetOpacity', label: 'Target opacity', type: 'range', min: 5, max: 100, step: 5, unit: '%', def: 100 },
  { key: 'hit', label: 'Hit color', type: 'color', def: '#1a9c4b' },
  { key: 'miss', label: 'Miss color', type: 'color', def: '#d92d20' },
  'Cursor',
  { key: 'shape', label: 'Shape', type: 'select', def: 'ball', options: [['ball', 'Ball'], ['ring', 'Ring'], ['system', 'System arrow']] },
  { key: 'size', label: 'Size', type: 'range', min: 4, max: 128, step: 2, unit: 'px', def: 18, when: s => s.shape !== 'system' },
  { key: 'color', label: 'Color', type: 'color', def: '#ff0000', when: s => s.shape !== 'system' },
  { key: 'opacity', label: 'Opacity', type: 'range', min: 10, max: 100, step: 5, unit: '%', def: 100, when: s => s.shape !== 'system' },
  { key: 'outline', label: 'Outline', type: 'range', min: 0, max: 12, step: 1, unit: 'px', def: 0, when: s => s.shape !== 'system' },
  { key: 'outlineColor', label: 'Outline color', type: 'color', def: '#ffffff', when: s => s.shape === 'ball' && s.outline > 0 },
  { key: 'dot', label: 'Center dot', type: 'range', min: 0, max: 20, step: 1, unit: 'px', def: 0, when: s => s.shape !== 'system' },
  { key: 'dotColor', label: 'Dot color', type: 'color', def: '#ffffff', when: s => s.shape !== 'system' && s.dot > 0 },
  'Sound',
  { key: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, unit: '%', def: 30 },
  { key: 'pitch', label: 'Hit pitch', type: 'range', min: 100, max: 2000, step: 20, unit: 'Hz', def: 880 },
  { key: 'missSound', label: 'Sound on a miss', type: 'toggle', def: true },
];

const CURSOR_SIZE = GLOBAL.find(i => i.key === 'size').def;

const $ = id => document.getElementById(id);
const home = $('home'), stage = $('stage'), quick = $('quick'), hud = $('hud'), board = $('board'), note = $('note'), panel = $('panel');

let game, run, global, panelTab = 'game';

/* ---------- cursor, look, sound ---------- */

function cursorImage({ shape, size, color, opacity, outline, outlineColor, dot, dotColor }) {
  if (shape === 'system') return 'auto';
  const r = size / 2;
  const line = Math.min(shape === 'ring' ? Math.max(outline, 2) : outline, r);
  const [fill, stroke] = shape === 'ring' ? ['none', color] : [color, outlineColor];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>`
    + `<g opacity='${opacity / 100}'><circle cx='${r}' cy='${r}' r='${r - line / 2}' fill='${fill}' stroke='${stroke}' stroke-width='${line}'/></g>`
    + `<circle cx='${r}' cy='${r}' r='${Math.min(dot / 2, r)}' fill='${dotColor}'/></svg>`;
  return `url("data:image/svg+xml;base64,${btoa(svg)}") ${r} ${r}, crosshair`;
}

function applyGlobal() {
  global = store.getSettings('global', GLOBAL);
  const root = document.documentElement.style;
  root.setProperty('--cursor', cursorImage(global));
  root.setProperty('--ball', global.color);
  for (const key of ['bg', 'board', 'target', 'hit', 'miss']) root.setProperty(`--${key}`, global[key]);
  root.setProperty('--target-opacity', global.targetOpacity / 100);

  // Text stays readable on any background.
  const [r, g, b] = global.bg.match(/\w\w/g).map(h => parseInt(h, 16));
  const light = r * 0.299 + g * 0.587 + b * 0.114 > 128;
  root.setProperty('--ink', light ? '#111' : '#f4f4f4');
  root.colorScheme = light ? 'light' : 'dark';
}

let audio;
function sound(kind) {
  // Browsers block audio until the first click or key press.
  if (!global.volume || navigator.userActivation?.hasBeenActive === false) return;
  if (kind === 'miss' && !global.missSound) return;
  audio ??= new AudioContext({ latencyHint: 'interactive' });
  if (audio.state === 'suspended') audio.resume();
  const t = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = kind === 'miss' ? 'square' : 'sine';
  osc.frequency.value = kind === 'miss' ? 130 : global.pitch;
  gain.gain.setValueAtTime(global.volume / 100 * (kind === 'miss' ? 0.3 : 0.8), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + 0.08);
}

/* ---------- running a game ---------- */

const hudCells = new Map();
function setHud(values) {
  for (const [label, value] of Object.entries(values)) {
    let cell = hudCells.get(label);
    if (!cell) {
      cell = el('b');
      hudCells.set(label, cell);
      hud.append(el('span', {}, label, cell));
    }
    const text = String(value);
    if (cell.textContent !== text) cell.textContent = text;
  }
}

// The game's current settings, how it scores, and the best result under those rules.
function rules(g) {
  const s = store.getSettings(g.id, g.settings);
  const { lower, format } = g.score(s);
  const cursorSize = global.shape === 'system' ? 0 : global.size;
  const cat = store.category(g.settings, s) + (g.usesCursorSize?.(s) && cursorSize !== CURSOR_SIZE ? `&cursor=${cursorSize}` : '');
  const [record] = store.getRecords(g.id, cat);
  return { s, lower, format, cat, best: record ? format(record.value) : '–' };
}

// Resets the current game to its ready state. With `go`, also starts it if it waits for a start.
function restart(go = false) {
  run?.abort.abort();
  if (!game) return drawHome();
  const abort = new AbortController(), { signal } = abort;
  const cursorRadius = global.shape === 'system' ? 0 : global.size / 2;
  const { s, lower, format, cat, best } = rules(game);

  signal.addEventListener('abort', () => document.body.classList.remove('lit'));

  board.replaceChildren();
  note.replaceChildren();
  hud.replaceChildren();
  hudCells.clear();

  const ctx = {
    s, stage, board, cursorRadius, sound,
    hud: setHud,
    note: (...content) => note.replaceChildren(...content),
    on: (target, type, fn) => target.addEventListener(type, fn, { signal }),
    wait(ms, fn) {
      const id = setTimeout(fn, ms);
      signal.addEventListener('abort', () => clearTimeout(id));
      return id;
    },
    raf: fn => requestAnimationFrame(t => signal.aborted || fn(t)),
    // Calls fn every frame until the run ends.
    loop(fn) { ctx.raf(t => { fn(t); ctx.loop(fn); }); },
    // Turns the whole page one color.
    lightUp(on, color) {
      document.body.style.setProperty('--lit', color);
      document.body.classList.toggle('lit', on);
    },
    // What Space does during a mid-run pause, instead of restarting.
    setNext(fn) { run.next = fn; },
    // value: the score to record, or null for a failed run (then `title` says why).
    finish({ value = null, label, title, rows, series, extra }) {
      if (signal.aborted) return;
      abort.abort();
      const record = value === null ? { list: store.getRecords(game.id, cat), rank: -1 } : store.addRecord(game.id, cat, value, lower);
      note.replaceChildren();
      if (record.list.length) setHud({ Best: format(record.list[0].value) });
      board.replaceChildren(resultsCard({
        title: title ?? format(value), label, rows, series, extra, format, ...record,
        custom: cat !== '', again: () => restart(true),
      }));
    },
  };
  // game.play returns { begin } if it waits for a click to start.
  run = { abort };
  Object.assign(run, game.play(ctx));
  setHud({ Best: best });
  if (go) run.begin?.();
}

function drawHome() {
  home.replaceChildren(
    el('h2', { textContent: 'Quick warm-up. Pick one.' }),
    el('ul', {}, ...GAMES.map((g, i) => {
      const thumb = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': true });
      thumb.innerHTML = g.thumb;
      return el('li', {}, el('a', { href: `#${g.id}` },
        thumb, el('h3', { textContent: g.name }), el('p', { textContent: g.hint }),
        el('small', {}, el('kbd', { textContent: i + 1 }), `Best ${rules(g).best}`)));
    })));
}

// Shows the game named in the URL, or the home page.
function route() {
  game = GAMES.find(g => `#${g.id}` === location.hash);
  document.title = game ? `${game.name} · Aim Games` : 'Aim Games';
  home.hidden = !!game;
  stage.hidden = $('tabs').hidden = !game;
  for (const a of $('tabs').children) {
    if (a.hash === location.hash) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  panelTab = game ? 'game' : 'global';
  drawPanel();
  drawQuick();
  restart();
}

/* ---------- customize panel ---------- */

function control(item, value, change) {
  if (item.type === 'range') {
    const range = el('input', { type: 'range', min: item.min, max: item.max, step: item.step, value });
    const number = el('input', { type: 'number', min: item.min, max: item.max, step: item.step, value });
    number.setAttribute('aria-label', `${item.label} (${item.unit ?? 'value'})`);
    range.oninput = () => { number.value = range.value; change(+range.value); };
    number.onchange = () => { range.value = number.value || item.def; number.value = range.value; change(+range.value); };
    return [range, number, el('i', { textContent: item.unit ?? '' })];
  }
  if (item.type === 'select') {
    const input = el('select', {}, ...item.options.map(([v, label]) => el('option', { value: v, textContent: label })));
    input.value = value;
    input.onchange = () => change(input.value);
    return [input];
  }
  const toggle = item.type === 'toggle';
  const input = el('input', toggle ? { type: 'checkbox', checked: value } : { type: 'color', value });
  input.oninput = () => change(toggle ? input.checked : input.value);
  return [input];
}

function drawPanel() {
  const isGame = panelTab === 'game';
  const id = isGame ? game.id : 'global', schema = isGame ? game.settings : GLOBAL;
  const rows = [];

  const showRelevant = () => {
    const s = store.getSettings(id, schema);
    for (const [item, row] of rows) row.hidden = !!item.when && !item.when(s);
    // Hide a section title when nothing under it applies.
    let title;
    for (const node of body) {
      if (node.matches('h2')) { title = node; title.hidden = true; } else if (!node.hidden) title.hidden = false;
    }
  };
  const changed = () => {
    applyGlobal();
    showRelevant();
    drawQuick();
    restart();
  };

  const s = store.getSettings(id, schema);
  const body = schema.map(item => {
    if (typeof item === 'string') return el('h2', { textContent: item });
    const row = el('label', { className: `row ${item.type}` }, el('span', { textContent: item.label }),
      ...control(item, s[item.key], v => { store.setSetting(id, item.key, v); changed(); }));
    rows.push([item, row]);
    return row;
  });

  const tab = (name, label) => {
    const b = el('button', { textContent: label, onclick: () => { panelTab = name; drawPanel(); } });
    b.setAttribute('aria-pressed', panelTab === name);
    return b;
  };
  const foot = el('div', { className: 'foot' },
    el('button', { textContent: 'Reset to defaults', onclick: () => { store.resetSettings(id); changed(); drawPanel(); } }));
  if (isGame) {
    foot.append(
      el('button', {
        textContent: 'Clear records',
        onclick: () => { if (confirm(`Clear all ${game.name} records?`)) { store.clearRecords(id); restart(); } },
      }));
    if (game.credit) foot.append(el('p', {}, 'Based on ', el('a', { href: game.credit.url, textContent: game.credit.name, target: '_blank', rel: 'noopener' }), ` by ${game.credit.by}`));
  } else {
    foot.append(el('p', { textContent: 'Browsers cap cursors at 128 px, and may show the normal arrow when one over 32 px touches the window edge.' }));
  }

  panel.replaceChildren(
    el('div', { className: 'segment' }, ...(game ? [tab('game', game.name)] : []), tab('global', 'Look & cursor')),
    el('div', { className: 'rows' }, ...body, foot));
  showRelevant();
}

// Settings marked `quick` also sit on the game screen: modes as buttons, ranges as a slider.
function drawQuick() {
  if (!game) return;
  const s = store.getSettings(game.id, game.settings);
  const change = (key, value) => {
    store.setSetting(game.id, key, value);
    if (panelTab === 'game') drawPanel();
    restart();
  };
  quick.replaceChildren(...game.settings.filter(i => i.quick).map(item => {
    if (item.type === 'range') {
      const readout = el('b', { textContent: `${s[item.key]}${item.unit}` });
      const input = el('input', { type: 'range', min: item.min, max: item.max, step: item.step, value: s[item.key] });
      input.oninput = () => { readout.textContent = `${input.value}${item.unit}`; change(item.key, +input.value); };
      return el('label', {}, item.label, input, readout);
    }
    const group = el('div', { className: 'segment' }, ...item.options.map(([value, label]) => {
      const b = el('button', { textContent: label, onclick: () => { change(item.key, value); drawQuick(); } });
      b.setAttribute('aria-pressed', s[item.key] === value);
      return b;
    }));
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', item.label);
    return group;
  }));
}

function togglePanel(open = panel.hidden) {
  panel.hidden = !open;
  $('customize').setAttribute('aria-expanded', open);
  store.saveUi({ panel: open });
}

/* ---------- page events ---------- */

$('tabs').append(...GAMES.map((g, i) => el('a', { href: `#${g.id}`, title: `Press ${i + 1}` }, g.name)));
$('customize').onclick = () => togglePanel();
addEventListener('hashchange', route);
stage.addEventListener('contextmenu', e => e.preventDefault());

// Mouse clicks shouldn't leave focus on a control, or Space would press it instead of restarting.
addEventListener('click', e => {
  if (e.detail && document.activeElement.matches('button, summary, [type=checkbox], [type=range]')) document.activeElement.blur();
});

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key === 'Escape') return togglePanel();
  if (e.target.closest?.('input, select, button, summary')) return;
  if (game && (e.code === 'Space' || e.key === 'r')) {
    e.preventDefault();
    if (e.code === 'Space' && run.next && !run.abort.signal.aborted) run.next(); else restart(true);
  } else if (GAMES[e.key - 1]) {
    location.hash = GAMES[e.key - 1].id;
  } else if (e.key === 'h') {
    location.hash = '';
  }
});

applyGlobal();
togglePanel(store.ui.panel ?? false);
route();
