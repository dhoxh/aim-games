// Settings and records, kept in one localStorage entry.
//
// A settings schema is an array. A string starts a section; an object is a setting:
//   { key, label, type: 'range' | 'select' | 'toggle' | 'color', def, ... }
//   look: true  -> cosmetic, so changing it keeps the same personal best
//   when: s => bool -> only shown (and only counted) when it applies

const KEY = 'aim-games';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

const data = { settings: {}, records: {}, ui: {}, ...load() };

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage blocked: play without saving */ }
}

export const ui = data.ui;
export const saveUi = changes => { Object.assign(ui, changes); save(); };

export function getSettings(id, schema) {
  const saved = data.settings[id] ?? {};
  return Object.fromEntries(schema.filter(i => i.key).map(i => [i.key, saved[i.key] ?? i.def]));
}

export function setSetting(id, key, value) {
  (data.settings[id] ??= {})[key] = value;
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
