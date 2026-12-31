// The daily game: five challenges a day, the same for everyone, new at midnight.
import { rand, pick, clamp, el, wordmark, seedRandom } from '../util.js';
import * as store from '../store.js';
import reaction from './reaction.js';
import tiles from './tiles.js';
import tiny from './tiny.js';
import wall from './wall.js';
import float from './float.js';
import tracking from './tracking.js';
import defend from './defend.js';

const DAY = 864e5, FIRST_DAY = Date.UTC(2026, 11, 31);
// Counted in the player's own time zone, like a calendar.
export const today = (now = new Date()) => Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / DAY) + 1;

/* ---------- scoring: about 90 points for a strong, clean run ---------- */

const points = v => Math.round(clamp(v, 0, 1) * 100);
// Fitts's law: roughly how long (ms) a good player takes to reach and click a target.
const reach = (distance, size) => 60 + 125 * Math.log2(distance / size + 1);
// For "as many as you can" games. Misses already cost a point each.
const paceScore = (time, ms) => r => points((r.value ?? 0) * ms / (time * 1000) / 1.1);

/* ---------- today's scenarios ---------- */

const near = (min, max, step = 1) => +(Math.round(rand(min, max) / step) * step).toFixed(1);

const flick = (title, text, set) => () => {
  const s = { mode: 'flick', confirm: false, hit: 'center', balls: near(6, 8), ...set() }, par = 230 + reach(4.5 * (s.spread ?? 80), s.size);
  return { title, text, game: reaction, set: s, score: r => points((2.2 - (r.value ?? Infinity) / par) / 1.4 * (r.share ?? 0)) };
};
// `best` is the time on target (%) of a steady player, fitted to a simulated one that reacts
// 150 ms late and predicts straight lines, in Aimle's 1200 by 680 arena.
const pills = (title, text, best, set) => () => {
  const s = { time: 20, hit: 'center', ...set() };
  return { title, text, game: tracking, set: s, score: r => points((r.value ?? 0) / clamp(best(s), 40, 100) * 0.9) };
};
const floats = (title, text, set) => () => {
  const s = { time: 20, onMiss: 'point', ...set() };
  return { title, text, game: float, set: s, score: paceScore(s.time, reach(560 / Math.sqrt(s.count), s.size) * (1.25 + s.speed / 800)) };
};
const attack = (title, text, set) => () => ({ title, text, game: defend, set: { time: 20, health: 5, ...set() }, score: r => points(r.share ?? 0) });

const CHALLENGES = [
  ['Flick', [
    flick('Long shots', 'Balls land anywhere on the screen.', () => ({ size: near(56, 80, 2), spread: 100 })),
    flick('Pinpoint', 'Small balls, close together.', () => ({ size: near(22, 32, 2), spread: 50 })),
    flick('Quick draw', 'They barely give you time to breathe.', () => ({ size: near(50, 70, 2), spread: 70, delayMin: 100, delayMax: 500 })),
    flick('Now you see it', 'Each ball vanishes if you are slow.', () => ({ size: near(64, 90, 2), spread: 80, vanish: near(950, 1250, 50) })),
  ]],
  ['Click', [
    () => { const s = { time: 15, onMiss: 'point', size: near(90, 130, 5) }; return { title: 'Tile frenzy', text: 'Three tiles at a time.', game: tiles, set: s, score: paceScore(15, reach(s.size * 1.7, s.size)) }; },
    () => { const s = { time: 15, onMiss: 'point', grid: near(4, 6), tiles: near(4, 6), size: near(55, 75, 5), round: 50 }; return { title: 'Dot matrix', text: 'A bigger grid with smaller dots.', game: tiles, set: s, score: paceScore(15, reach(s.size * 2.2, s.size)) }; },
    () => { const s = { time: 15, onMiss: 'point', size: near(10, 18), count: near(3, 5), spread: near(40, 60, 5) }; return { title: 'Needlework', text: 'Tiny dots. Slow down to speed up.', game: tiny, set: s, score: paceScore(15, reach(1000 / s.count, s.size)) }; },
    () => { const s = { count: near(30, 45, 5), size: near(34, 54, 2), spread: near(60, 90, 5), penalty: 0.3, hit: 'center' }; return { title: 'Clear the wall', text: `All ${s.count} balls. Misses cost 0.3 seconds.`, game: wall, set: s, score: r => points(s.count * reach(120, s.size) / (r.value ?? Infinity) / 1.1) }; },
  ]],
  ['Float', [
    floats('Lazy drift', 'They float in slow curves.', () => ({ move: 'drift', count: near(4, 6), size: near(36, 52, 2), speed: near(160, 240, 10) })),
    floats('Hop to it', 'They bounce. Catch them at the top.', () => ({ move: 'hop', count: near(4, 6), size: near(40, 56, 2), speed: near(180, 260, 10) })),
    floats('Hard to pin', 'They zigzag without warning.', () => ({ move: 'zigzag', count: near(4, 6), size: near(42, 58, 2), speed: near(200, 300, 10) })),
    floats('Fireflies', 'A cloud of small, slow ones.', () => ({ move: 'drift', count: near(9, 12), size: near(20, 28, 2), speed: near(80, 140, 10) })),
    floats('Lone comet', 'Only one or two, and fast.', () => ({ move: 'drift', count: near(1, 2), size: near(56, 74, 2), speed: near(400, 520, 10) })),
  ]],
  ['Track', [
    pills('Smooth', 'Long, gentle curves.', s => 78 + 0.65 * (s.size - 44) - 0.1 * (s.speed - 450),
      () => ({ motion: 'smooth', size: near(36, 52, 2), speed: near(350, 550, 50) })),
    pills('Jump', 'It runs, turns and jumps.', s => 62 + 0.74 * (s.size - 56) - 0.04 * (s.speed - 500) - 0.56 * (s.jumpHeight - 40),
      () => ({ motion: 'jump', size: near(48, 64, 2), speed: near(450, 550, 50), jumpHeight: near(30, 50, 5) })),
    pills('Flick', 'It drifts, then snaps somewhere else.', s => 68 + 20 * (s.stay - 1.25), // lower than simulated: eyes need longer to find it
      () => ({ motion: 'flick', size: near(46, 64, 2), stay: near(1, 1.5, 0.1) })),
    pills('Restless', 'It changes its mind a lot.', s => 71 + 0.53 * (s.size - 56) - 0.09 * (s.speed - 400) - 7.8 * (s.turns - 2.5),
      () => ({ motion: 'sporadic', size: near(48, 64, 2), speed: near(350, 450, 50), turns: near(2, 3, 0.5) })),
    pills('Metronome', 'Back and forth, to a beat.', s => 94 + 0.65 * (s.size - 50) - 0.73 * (s.tempo - 55),
      () => ({ motion: 'rhythm', size: near(42, 58, 2), tempo: near(45, 65, 5) })),
  ]],
  ['Defend', [
    attack('All sorts', 'Everyone wants a piece of the blob.', () => ({ wave: 'mixed', rate: near(1.3, 1.7, 0.1), speed: near(140, 180, 10) })),
    attack('Sprint', 'Small, fast and coming straight in.', () => ({ wave: 'sprinters', rate: near(1.1, 1.4, 0.1), speed: near(130, 160, 10) })),
    attack('Heavies', 'Big ones take three clicks.', () => ({ wave: 'heavies', rate: near(0.8, 1.1, 0.1), speed: near(150, 190, 10) })),
    attack('Whirlpool', 'They spiral in from all sides.', () => ({ wave: 'mixed', path: 'spiral', rate: near(1.1, 1.4, 0.1), speed: near(150, 180, 10) })),
    attack('Zigzag', 'They weave on the way in.', () => ({ wave: 'regular', path: 'weave', rate: near(1.4, 1.8, 0.1), speed: near(140, 180, 10) })),
  ]],
];

// The five challenges for a day. Each kind never repeats the scenario it had the day before.
export function challenges(day) {
  const list = CHALLENGES.map(([kind, scenarios], k) => {
    let index = k;
    for (let d = 1; d <= day; d++) {
      seedRandom(d * 100 + k);
      index = (index + 1 + Math.floor(rand(0, scenarios.length - 1))) % scenarios.length;
    }
    seedRandom(day * 100 + 50 + k);
    return { kind, ...scenarios[index]() };
  });
  seedRandom();
  return list;
}

/* ---------- history ---------- */

const total = scores => scores.reduce((sum, r) => sum + r.points, 0);
const finished = scores => scores?.length === CHALLENGES.length;

export function status(day = today()) {
  const all = store.getDaily(), done = Object.entries(all).filter(([, scores]) => finished(scores));
  let streak = 0;
  for (let d = finished(all[day]) ? day : day - 1; finished(all[d]); d--) streak++;
  return { day, scores: all[day] ?? [], played: done.length, best: Math.max(0, ...done.map(([, scores]) => total(scores))), streak };
}

// Ranks, by points per challenge. The same bars apply to the day's average.
const RANKS = [
  { name: 'Diamond', emoji: '💎', from: 95 }, { name: 'Platinum', emoji: '🏆', from: 85 }, { name: 'Gold', emoji: '🥇', from: 70 },
  { name: 'Silver', emoji: '🥈', from: 50 }, { name: 'Bronze', emoji: '🥉', from: 25 }, { name: 'Unranked', emoji: '⚫', from: 0 },
];
export const rankOf = p => RANKS.find(r => p >= r.from);
// A small ball in the rank's metal, or an empty one if there is no score yet.
export const medal = r => {
  const name = r && rankOf(r.points).name;
  return el('i', { className: `medal ${name?.toLowerCase() ?? ''}`, title: name ?? '' });
};
const medals = scores => el('span', { className: 'medals' }, ...CHALLENGES.map((_, i) => medal(scores[i])));

function countdown() {
  const now = new Date(), left = Math.max(0, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000;
  return [left / 3600, left / 60 % 60, left % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}

/* ---------- the game ---------- */

export default {
  id: 'aimle',
  name: 'Aimle',
  settings: [],
  total,

  play({ board, ...ctx }) {
    const day = today(), plan = challenges(day);
    let scores = [...status(day).scores], practice = false;

    const button = (label, action, extra = '') => {
      const b = el('button', { className: `again ${extra}`, textContent: label, onclick: action, disabled: true });
      ctx.wait(400, () => { b.disabled = false; }); // so a stray click can't skip a screen
      return b;
    };
    const card = (...content) => board.replaceChildren(el('div', { className: 'results daily' }, ...content));
    const headline = (small, big, ...rest) => el('div', { className: 'headline' }, el('p', { textContent: small }), el('strong', {}, big), ...rest);
    const rows = () => el('ol', { className: 'plan' }, ...plan.map((c, i) => el('li', { className: scores[i] ? 'done' : i === scores.length ? 'now' : '' },
      el('b', { textContent: c.kind }), el('span', {}, `${c.title}. `, el('small', { textContent: c.text })),
      scores[i] ? el('em', {}, medal(scores[i]), rankOf(scores[i].points).name, el('b', { textContent: scores[i].points })) : el('em'))));

    // Space presses the main button, once it is ready.
    const next = action => {
      const ready = performance.now() + 400;
      ctx.setNext(() => { if (performance.now() > ready) action(); });
    };

    function intro() {
      card(
        headline(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), el('span', {}, wordmark('Aimle'), ` #${day}`)),
        el('p', { className: 'lead', textContent: 'Five challenges, about two minutes. Everyone gets the same ones, and they change at midnight.' }),
        rows(),
        el('div', { className: 'actions' }, button(scores.length ? 'Continue' : 'Play', start), el('span', { textContent: 'or press Space' })));
      next(start);
    }

    function start() {
      ctx.setNext(null);
      const i = scores.length, c = plan[i];
      board.replaceChildren();
      seedRandom(day * 100 + i); // the same layout for everyone
      const prompt = ctx.play(c.game, c.set, result => {
        seedRandom();
        const { format } = c.game.score({ ...store.getDefaults(c.game.settings), ...c.set });
        scores.push({ points: c.score(result), detail: result.value == null ? result.title ?? '–' : format(result.value) });
        if (!practice) store.saveDaily(day, scores);
        if (finished(scores)) final(); else between();
      });
      ctx.hud({ Challenge: `${i + 1}/${plan.length}` });
      ctx.note(el('b', { textContent: `${c.title}. ` }), `${c.text} `, ...prompt);
    }

    function between() {
      const i = scores.length, last = scores[i - 1], c = plan[i];
      card(
        headline(`${plan[i - 1].kind}: ${last.detail}`, `${last.points} points`, el('em', {}, medal(last), rankOf(last.points).name)),
        el('p', { className: 'lead' }, medals(scores)),
        el('p', { className: 'lead' }, 'Next is ', el('b', { textContent: c.kind }), `. ${c.title}: ${c.text}`),
        el('div', { className: 'actions' }, button('Next', start), el('span', { textContent: 'or press Space' })));
      next(start);
    }

    function final() {
      const { streak, played, best } = status(day), sum = total(scores);
      const timer = el('b', { textContent: countdown() });
      const rank = rankOf(sum / plan.length);
      const text = `Aimle #${day} ${rank.emoji} ${rank.name} ${sum}/500\n${scores.map(r => rankOf(r.points).emoji).join('')}\n${location.origin}${location.pathname}#aimle`;
      const share = button('Share', async () => {
        // Phones get their share sheet. Everything else copies, ready to paste.
        if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ text }).catch(() => {});
        try { await navigator.clipboard.writeText(text); share.textContent = 'Copied'; } catch { prompt('Copy your result:', text); }
        ctx.wait(2000, () => { share.textContent = 'Share'; });
      });
      const again = button('Play again for practice', () => { practice = true; scores = []; start(); }, 'plain');
      card(
        headline(practice ? `Aimle #${day}, practice run` : `Aimle #${day}`, `${sum} / 500`, el('em', {}, medal({ points: sum / plan.length }), rank.name)),
        rows(),
        el('dl', {}, ...[['Day streak', streak], ['Days played', played], ['Best day', `${best}`]].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))),
        el('p', { className: 'lead' }, 'Next Aimle in ', timer),
        el('div', { className: 'actions' }, ...(practice ? [] : [share]), again));
      ctx.setNext(null);
      const tick = () => {
        if (today() !== day) return ctx.restart();
        timer.textContent = countdown();
        if (timer.isConnected) ctx.wait(1000, tick);
      };
      tick();
    }

    if (finished(scores)) final(); else intro();
    return { locked: true, stop: () => seedRandom() };
  },
};
