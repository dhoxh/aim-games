import * as store from './store.js';
import { el, svg, wordmark } from './util.js';
import { resultsCard } from './results.js';
import { CATALOG, DAILY, ENTRIES, entryFor } from './catalog.js';
import * as aimle from './games/aimle.js';
import * as input from './input.js';
import { CROSSHAIRS, CROSSHAIR_SETTINGS, crosshairImage, cursorCss, cursorRadius } from './cursor.js';

const GLOBAL = [
  'Mouse',
  { key: 'sens', label: 'Sensitivity', type: 'select', def: 'system', options: [['system', 'Normal pointer'], ['cm360', 'cm/360']] },
  { key: 'dpi', label: 'DPI', type: 'number', min: 50, max: 32000, step: 1, def: 800, when: s => s.sens === 'cm360' },
  { key: 'cm360', label: 'cm/360', type: 'number', min: 1, max: 500, step: 0.1, unit: 'cm', def: 35, when: s => s.sens === 'cm360' },
  { type: 'hint', label: 'The mouse is locked while you play. Esc frees it.', when: s => s.sens === 'cm360' },
  'Crosshair',
  ...CROSSHAIR_SETTINGS,
  'Look',
  { key: 'bg', label: 'Background', type: 'color', def: '#e5e5e5' },
  { key: 'board', label: 'Boards and cells', type: 'color', def: '#f6f6f6' },
  { key: 'target', label: 'Targets', type: 'color', def: '#000000' },
  { key: 'targetOpacity', label: 'Target opacity', type: 'range', min: 5, max: 100, step: 5, unit: '%', def: 100 },
  { key: 'hit', label: 'Hit color', type: 'color', def: '#1a9c4b' },
  { key: 'miss', label: 'Miss color', type: 'color', def: '#d92d20' },
  { key: 'fps', label: 'Show FPS', type: 'toggle', def: true },
  'Sound',
  { key: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, unit: '%', def: 30 },
  { key: 'pitch', label: 'Hit pitch', type: 'range', min: 100, max: 2000, step: 20, unit: 'Hz', def: 880 },
  { key: 'missSound', label: 'Sound on a miss', type: 'toggle', def: true },
];

const DEFAULT_RADIUS = cursorRadius(store.getSettings('', GLOBAL));

const $ = id => document.getElementById(id);
const home = $('home'), stage = $('stage'), quick = $('quick'), hud = $('hud'), board = $('board'), note = $('note'), panel = $('panel');

let game, run, global, panelTab = 'game';

/* ---------- look, crosshair, sound ---------- */

// The shared crosshair, unless this game has its own.
function crosshairFor(s) {
  return { ...global, ...CROSSHAIRS.find(c => c.id === s?.crosshair)?.set };
}

function applyGlobal() {
  global = store.getSettings('global', GLOBAL);
  const root = document.documentElement.style;
  root.setProperty('--ball', global.color);
  for (const key of ['bg', 'board', 'target', 'hit', 'miss']) root.setProperty(`--${key}`, global[key]);
  root.setProperty('--target-opacity', global.targetOpacity / 100);

  // Text stays readable on any background.
  const [r, g, b] = global.bg.match(/\w\w/g).map(h => parseInt(h, 16));
  const light = r * 0.299 + g * 0.587 + b * 0.114 > 128;
  root.setProperty('--ink', light ? '#111' : '#f4f4f4');
  root.colorScheme = light ? 'light' : 'dark';
}

// Counts drawn frames, twice a second, while a game is open.
let fpsFrame;
function countFps() {
  cancelAnimationFrame(fpsFrame);
  const readout = $('fps');
  readout.hidden = !game || !global.fps;
  readout.textContent = '';
  if (readout.hidden) return;
  let since, frames = 0;
  const tick = t => {
    since ??= t;
    if (t - since >= 500) {
      // A longer gap means the tab was in the background.
      if (t - since < 2000) readout.textContent = `${Math.round(frames * 1000 / (t - since))} fps`;
      since = t;
      frames = 0;
    }
    frames++;
    fpsFrame = requestAnimationFrame(tick);
  };
  fpsFrame = requestAnimationFrame(tick);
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

function clearHud() {
  hud.replaceChildren();
  hudCells.clear();
}

// A game's settings (plus an entry's mode), how it scores, and the best result under those rules.
function rules(g, mode = {}) {
  const s = { ...store.getSettings(g.id, g.settings), ...mode };
  const { lower, format } = g.score(s);
  const radius = cursorRadius(crosshairFor(s));
  const cat = store.category(g.settings, s) + (g.usesCursorSize?.(s) && radius !== DEFAULT_RADIUS ? `&cursor=${radius * 2}` : '');
  const [record] = store.getRecords(g.id, cat);
  return { s, lower, format, cat, radius, best: record && format(record.value) };
}

// Resets the current game to its ready state. With `go`, also starts it if it waits for a start.
function restart(go = false) {
  run?.abort.abort();
  const s = game && store.getSettings(game.id, game.settings);
  const look = crosshairFor(s);
  document.documentElement.style.setProperty('--cursor', cursorCss(look));
  input.setMouse(global, crosshairImage(look) ?? crosshairImage({ ...look, shape: 'ball' }));
  if (!game) input.release();
  if (game) play(go); else drawCatalog();
}

function play(go) {
  if (!game.score) { input.release(); launch(game, store.getSettings(game.id, game.settings), 0); return; } // Aimle keeps its own scores
  const { s, lower, format, cat, radius, best } = rules(game);
  launch(game, s, radius, ({ value = null, title, ...result }) => {
    const record = value === null ? { list: store.getRecords(game.id, cat), rank: -1 } : store.addRecord(game.id, cat, value, lower);
    if (record.list.length) setHud({ Best: format(record.list[0].value) });
    board.replaceChildren(resultsCard({ ...result, title: title ?? format(value), format, ...record, custom: cat !== '', again: () => restart(true) }));
  }, { go });
  setHud({ Best: best ?? '–' });
}

// Puts a game on the board. onFinish gets its result: { value, label, title, rows, series, extra, share },
// where value is the score, or null for a failed run (then title says why).
// `go` skips the start card. `parent` and `lead` are for games inside Aimle: its signal, and what the card opens with.
function launch(g, s, radius, onFinish, { go, parent, lead } = {}) {
  const abort = new AbortController(), { signal } = abort;
  parent?.addEventListener('abort', () => abort.abort());
  // Aimle's challenges share one arena size, so big and small windows play the same.
  board.classList.toggle('boxed', !!parent);
  signal.addEventListener('abort', () => document.body.classList.remove('lit'));

  board.replaceChildren();
  note.replaceChildren();
  clearHud();

  const ctx = {
    s, stage, board, cursorRadius: radius, sound, restart,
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
    finish(result) {
      if (signal.aborted) return;
      abort.abort();
      note.replaceChildren();
      if (parent) { board.classList.remove('boxed'); clearHud(); } else input.release();
      onFinish(result);
    },
    // Runs another game inside this one.
    play: (child, settings, done, intro) => launch(child, { ...store.getDefaults(child.settings), ...settings }, 0, done, { parent: signal, lead: intro }),
    release: input.release,
  };
  // game.play may return { begin }, called when the player starts, { locked } if Space must not restart it,
  // and { stop } if it has something to undo when the player leaves.
  if (!parent) run = { abort };
  const api = g.play(ctx) ?? {};
  if (!parent) {
    Object.assign(run, api);
    signal.addEventListener('abort', () => run.stop?.());
  }
  if (!g.how) return; // Aimle has its own start page
  if (go) { input.hold(null); input.open(); api.begin?.(); } else startCard(g, s, api.begin, lead, signal);
}

// Says what to do before anything counts. A click anywhere, or Space, starts the game.
function startCard(g, s, begin, lead, signal) {
  const [goal, scoring] = g.how(s), opened = performance.now();
  const card = el('div', { className: 'start' }, el('div', {},
    ...(lead ?? [el('h2', { textContent: entryFor(g, s).name })]),
    el('p', { className: 'goal', textContent: goal }), el('p', { textContent: scoring }),
    el('span', { className: 'go', textContent: 'Click to start' }),
    ...(input.wantsLock() ? [el('small', { textContent: 'Esc frees the mouse' })] : [])));
  const close = () => { card.remove(); board.classList.remove('ready'); input.hold(null); };
  const start = e => {
    if (lead && performance.now() - opened < 500) return; // still clicking from the last challenge
    close();
    run.next = null;
    input.open(e);
    begin?.();
  };
  board.append(card);
  board.classList.add('ready');
  run.next = () => start();
  input.hold(start);
  signal.addEventListener('abort', close);
}

/* ---------- catalog and pages ---------- */

function thumbnail(picture) {
  const image = svg('svg', { viewBox: '0 0 160 100', class: 'thumb', 'aria-hidden': true }), scene = svg('g', { class: 'scene' });
  scene.innerHTML = picture;
  image.append(scene);
  return image;
}

function dailyFeature() {
  const { day, scores, streak } = aimle.status(), done = scores.length === 5;
  const plan = aimle.challenges(day).map((c, i) => {
    const { picture } = entryFor(c.game, { ...store.getDefaults(c.game.settings), ...c.set });
    return el('li', {}, thumbnail(picture), el('b', { textContent: c.kind }),
      scores[i] ? el('em', {}, aimle.medal(scores[i]), String(scores[i].points)) : el('span', { textContent: c.title }));
  });
  return el('a', { className: 'today', href: `#${DAILY.slug}` },
    el('div', {},
      el('p', { textContent: `Daily #${day}${streak > 1 ? `, ${streak} days in a row` : ''}` }),
      el('h2', {}, wordmark('Aimle')),
      el('span', { className: 'go', textContent: done ? `${DAILY.game.total(scores)} / 500` : scores.length ? 'Continue' : 'Play today’s five' })),
    el('ol', {}, ...plan));
}

function drawCatalog() {
  const sections = CATALOG.map(([title, entries]) => el('section', {},
    el('h2', { textContent: title }),
    el('ul', {}, ...entries.map(({ slug, game: g, name, hint, picture, set }) => el('li', {}, el('a', { href: `#${slug}` },
      thumbnail(picture),
      el('h3', {}, name, el('b', { textContent: rules(g, set).best ?? '' })), el('p', { textContent: hint })))))));
  sections.forEach((section, i) => section.style.setProperty('--n', CATALOG[i][1].length));
  home.replaceChildren(dailyFeature(), el('div', { className: 'catalog' }, ...sections));
}

// Shows the entry named in the URL, or the catalog.
function route() {
  const entry = ENTRIES.find(e => `#${e.slug}` === location.hash);
  game = entry?.game;
  if (entry) store.setSettings(game.id, entry.set);
  home.hidden = !!game;
  stage.hidden = quick.hidden = hud.hidden = $('back').hidden = !game;
  $('title').replaceChildren(game ? game.name : wordmark('Aim Games'));
  document.body.classList.toggle('playing', !!game);
  document.title = entry ? `${entry.name} · Aim Games` : 'Aim Games';
  panelTab = game ? 'game' : 'global';
  drawPanel();
  drawQuick();
  countFps();
  restart();
}

// After a mode change, keeps the URL on the matching catalog entry.
function syncUrl() {
  const s = store.getSettings(game.id, game.settings);
  const entry = entryFor(game, s);
  history.replaceState(null, '', `#${entry.slug}`);
  document.title = `${entry.name} · Aim Games`;
}

/* ---------- customize panel ---------- */

function control(item, value, change) {
  if (item.type === 'number') {
    const number = el('input', { type: 'number', min: item.min, max: item.max, step: item.step, value });
    number.onchange = () => { number.value = Math.min(item.max, Math.max(item.min, number.value || item.def)); change(+number.value); };
    return [number, el('i', { textContent: item.unit ?? '' })];
  }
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
  if (item.type === 'crosshairs') {
    const look = store.getSettings('global', GLOBAL);
    return CROSSHAIRS.map(({ name, set }) => {
      const image = crosshairImage({ ...look, ...set });
      const button = el('button', { type: 'button', title: name, onclick: () => change(set) },
        image ? el('img', { src: image.src, alt: name }) : name);
      button.setAttribute('aria-pressed', Object.entries(set).every(([key, v]) => look[key] === v));
      return button;
    });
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
    countFps();
    showRelevant();
    if (game) syncUrl();
    drawQuick();
    restart();
  };

  const s = store.getSettings(id, schema);
  const body = schema.map(item => {
    if (typeof item === 'string') return el('h2', { textContent: item });
    if (item.type === 'crosshairs') return el('div', { className: 'crosshairs' }, ...control(item, null, set => { store.setSettings(id, set); changed(); drawPanel(); }));
    if (item.type === 'hint') { const hint = el('p', { className: 'hint', textContent: item.label }); rows.push([item, hint]); return hint; }
    const row = el('label', { className: `row ${item.type}` }, el('span', { textContent: item.label }),
      ...control(item, s[item.key], v => { store.setSettings(id, { [item.key]: v }); changed(); }));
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
  if (isGame && !game.score) {
    foot.append(el('p', { textContent: 'Everyone plays the same rules, so only the look and the crosshair can change.' }));
  } else if (isGame) {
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
    el('div', { className: 'segment' }, ...(game ? [tab('game', game.name)] : []), tab('global', 'Mouse & look')),
    el('div', { className: 'rows' }, ...body, foot));
  showRelevant();
}

// Settings marked `quick` also sit on the game screen: modes as buttons, ranges as a slider.
function drawQuick() {
  if (!game) return;
  const s = store.getSettings(game.id, game.settings);
  const change = (key, value) => {
    store.setSettings(game.id, { [key]: value });
    syncUrl();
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
    const group = el('div', { className: 'modes' }, ...item.options.map(([value, label]) => {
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

$('customize').onclick = () => togglePanel();
addEventListener('hashchange', route);
stage.addEventListener('contextmenu', e => e.preventDefault());

// Mouse clicks shouldn't leave focus on a control, or Space would press it instead of restarting.
addEventListener('click', e => {
  if (e.detail && document.activeElement.matches('button, summary, [type=checkbox], [type=range]')) document.activeElement.blur();
});

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key === 'Escape') return input.locked() || togglePanel();
  if (e.target.closest?.('input, select, button, summary')) return;
  if (game && (e.code === 'Space' || e.key === 'r')) {
    e.preventDefault();
    if (e.code === 'Space' && run.next && !run.abort.signal.aborted) run.next(); else if (!run.locked) restart(true);
  } else if (ENTRIES[e.key - 1]) {
    location.hash = ENTRIES[e.key - 1].slug;
  } else if (e.key === 'h') {
    location.hash = '';
  }
});

applyGlobal();
togglePanel(store.ui.panel ?? false);
route();
