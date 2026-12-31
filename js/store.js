// Settings and records, kept in one localStorage entry.
//
// A settings schema is an array. A string starts a section; an object is a setting:
//   { key, label, type: 'range' | 'select' | 'toggle' | 'color' | 'crosshairs', def, ... }
//   quick: true -> also shown on the game screen, not just in the panel
//   look: true  -> cosmetic, so changing it keeps the same personal best
//   when: s => bool -> only shown (and only counted) when it applies

const KEY = 'aim-games';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

const data = { settings: {}, records: {}, ui: {}, ...load() };

// Version 2 made Reaction's ball a separate Flick mode and the default cursor 18 px instead of 24.
// File earlier bests under the rules they were set with, so they aren't compared with the new defaults.
if (!data.version) {
  const refile = (id, rename) => {
    const old = data.records[id];
    if (old) data.records[id] = Object.fromEntries(Object.entries(old).map(([cat, list]) => [rename(cat), list]));
  };
  const cursor = (cat, edge) => edge && !cat.includes('cursor=') ? `${cat}&cursor=24` : cat;
  refile('reaction', cat => cursor(`mode=flick${cat && `&${cat}`}`.replace('&&', '&'), !/hit=center|target=anywhere/.test(cat)));
  refile('ballsheet', cat => cursor(cat, !cat.includes('hit=center')));
  refile('tracking', cat => cursor(cat, cat.includes('hit=edge')));
}
// Version 3 made the tracking target a 44 px wide pill instead of a 70 px ball.
if (!(data.version >= 3) && data.records.tracking) {
  data.records.tracking = Object.fromEntries(Object.entries(data.records.tracking).map(([cat, list]) => {
    const rules = cat.split('&').filter(Boolean), size = rules.find(r => r.startsWith('size=')) ?? 'size=70', cursor = rules.find(r => r.startsWith('cursor='));
    const rest = rules.filter(r => r !== size && r !== cursor);
    return [[...rest, 'shape=ball', ...(size === 'size=44' ? [] : [size]), ...(cursor ? [cursor] : [])].join('&'), list];
  }));
}
data.version = 3;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked: play without saving */ }
}

export const ui = data.ui;
export const saveUi = changes => { Object.assign(ui, changes); save(); };

export function getSettings(id, schema) {
  const saved = data.settings[id] ?? {};
  return Object.fromEntries(schema.filter(i => i.key).map(i => [i.key, saved[i.key] ?? i.def]));
}

export function setSettings(id, changes) {
  Object.assign(data.settings[id] ??= {}, changes);
  save();
}

export function resetSettings(id) {
  delete data.settings[id];
  save();
}

// Personal bests are kept per rule set: every non-cosmetic setting that differs from its default.
export function category(schema, s) {
  return schema
    .filter(i => i.key && !i.look && s[i.key] !== i.def && (!i.when || i.when(s)))
    .map(i => `${i.key}=${s[i.key]}`)
    .join('&');
}

// Aimle: { day number: [score, ...] }, one score per finished challenge.
export const getDaily = () => data.daily ?? {};
export function saveDaily(day, scores) {
  (data.daily ??= {})[day] = scores;
  save();
}

export const getDefaults = schema => Object.fromEntries(schema.filter(i => i.key).map(i => [i.key, i.def]));

export const getRecords = (id, cat) => data.records[id]?.[cat] ?? [];

export function addRecord(id, cat, value, lower) {
  const entry = { value, date: Date.now() };
  const list = [...getRecords(id, cat), entry]
    .sort((a, b) => lower ? a.value - b.value : b.value - a.value)
    .slice(0, 10);
  (data.records[id] ??= {})[cat] = list;
  save();
  return { list, rank: list.indexOf(entry) };
}

export function clearRecords(id) {
  delete data.records[id];
  save();
}
