import { pick, shuffle, clamp, mean, el, svg, fmtMs, fmtTime } from '../util.js';

/* ---------- counting orders: the sequence for n numbers ---------- */

const ORDERS = {
  up: n => Array.from({ length: n }, (_, i) => i + 1),
  down: n => ORDERS.up(n).reverse(),
  // From the middle outward (12, 13, 11, 14, ...) and from both ends inward (1, 25, 2, 24, ...).
  out(n) {
    const h = n >> 1, list = [];
    for (let i = 0; i < h; i++) list.push(h - i, h + 1 + i);
    return n % 2 ? [...list, n] : list;
  },
  in: n => Array.from({ length: n }, (_, i) => i % 2 ? n - (i >> 1) : (i >> 1) + 1),
};
const MIXED = ['up', 'down', 'out', 'in'];

/* ---------- symbols ---------- */

function letters(n) {
  let text = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(65 + (n - 1) % 26) + text;
  return text;
}

// n different values (whole numbers, fractions, e and π), written out in ascending order.
function mathSymbols(n) {
  const pool = [[0, '0']];
  const both = (value, text) => pool.push([value, text], [-value, `-${text}`]);
  const whole = Math.max(2, n >> 1), parts = Math.max(9, 2 * Math.ceil(Math.sqrt(n)));
  for (let i = 1; i <= whole; i++) both(i, `${i}`);
  for (let i = 2; i <= parts; i++) both(1 / i, `1/${i}`);
  for (let i = 3; i <= parts; i++) both(1 - 1 / i, `${i - 1}/${i}`);
  for (let i = 3; i <= whole; i += 2) both(i / 2, `${i}/2`);
  if (n >= 25) { both(Math.E, 'e'); both(Math.PI, 'π'); both(2 * Math.PI, '2π'); }
  return shuffle(pool).slice(0, n).sort((a, b) => a[0] - b[0]).map(p => p[1]);
}

const moves = s => s.turn || s.spin || s.tableSpin !== 'off';
const several = s => s.groups > 1;
const frenzy = s => s.mode === 'frenzy', blind = s => s.mode === 'blind';

export default {
  id: 'schulte',
  name: 'Schulte',
  hint: 'Find the numbers in order.',
  credit: { name: 'Schulte Tables', by: 'qqwref and drafterleo', url: 'https://github.com/qqwref/schulte' },
  thumb: '<rect class="b" x="18" y="18" width="64" height="64"/><path class="g" d="M18 18h64v64H18zM39.3 18v64M60.6 18v64M18 39.3h64M18 60.6h64"/><g class="n"><text x="28.7" y="29">7</text><text x="50" y="29">2</text><text x="71.3" y="29">5</text><text x="28.7" y="50">4</text><text x="50" y="50">9</text><text x="71.3" y="50">1</text><text x="28.7" y="71">8</text><text x="50" y="71">3</text><text x="71.3" y="71">6</text></g><circle class="c" cx="79" cy="57" r="5"/>',
  score: () => ({ lower: true, format: fmtTime }),

  settings: [
    'Mode',
    { key: 'mode', label: 'Mode', type: 'select', def: 'classic', quick: true, options: [['classic', 'Classic'], ['frenzy', 'Frenzy'], ['blind', 'Blind']] },
    { key: 'visible', label: 'Numbers at a time', type: 'range', min: 1, max: 20, step: 1, def: 3, when: frenzy },
    { key: 'hideNext', label: 'Highlight only, no number', type: 'toggle', def: false, when: s => frenzy(s) && s.visible === 1 },
    { key: 'penalty', label: 'Wrong guess costs', type: 'range', min: 0, max: 60, step: 1, unit: 's', def: 10, when: blind },
    'Table',
    { key: 'grid', label: 'Grid', type: 'range', min: 2, max: 30, step: 1, def: 5 },
    { key: 'rounds', label: 'Rounds', type: 'range', min: 1, max: 100, step: 1, def: 1 },
    { key: 'breaks', label: 'Pause between rounds', type: 'toggle', def: true, when: s => s.rounds > 1 },
    { key: 'startOnClick', label: 'Start the clock on the first click', type: 'toggle', def: false },
    'Counting',
    { key: 'order', label: 'Order', type: 'select', def: 'up', options: [['up', 'Counting up'], ['down', 'Counting down'], ['out', 'From the middle out'], ['in', 'From both ends in'], ['mixed', 'Different per group']] },
    { key: 'groups', label: 'Color groups', type: 'range', min: 1, max: 5, step: 1, def: 1 },
    { key: 'alternate', label: 'Switch group after every number', type: 'toggle', def: false, when: several },
    { key: 'symbols', label: 'Symbols', type: 'select', def: 'numbers', options: [['numbers', 'Numbers'], ['letters', 'Letters'], ['math', 'Fractions and constants']] },
    { key: 'offset', label: 'Add to every number', type: 'range', min: -100, max: 1000, step: 1, def: 0, when: s => s.symbols === 'numbers' },
    'Challenge',
    { key: 'input', label: 'Pick cells by', type: 'select', def: 'click', options: [['click', 'Clicking'], ['sides', 'Left or right click, by color'], ['hover', 'Hovering']] },
    { key: 'strict', label: 'A mistake ends the run', type: 'toggle', def: false },
    { key: 'flashlight', label: 'Flashlight', type: 'toggle', def: false },
    { key: 'beam', label: 'Flashlight reach', type: 'range', min: 5, max: 100, step: 1, unit: '%', def: 30, when: s => s.flashlight },
    { key: 'shuffle', label: 'Shuffle after every number', type: 'toggle', def: false },
    { key: 'turn', label: 'Turn numbers', type: 'toggle', def: false },
    { key: 'spin', label: 'Spin numbers', type: 'toggle', def: false },
    { key: 'tableSpin', label: 'Spin the table', type: 'select', def: 'off', options: [['off', 'Off'], ['normal', 'Clockwise'], ['reverse', 'Counterclockwise']] },
    { key: 'spinTime', label: 'Time per spin', type: 'range', min: 0.5, max: 20, step: 0.5, unit: 's', def: 4, when: s => s.tableSpin !== 'off' },
    'Display',
    { key: 'clear', label: 'Empty correct cells', type: 'toggle', def: true },
    { key: 'trace', label: 'Color correct cells', type: 'toggle', def: true },
    { key: 'flash', label: 'Flash clicks', type: 'toggle', def: true, look: true },
    { key: 'hover', label: 'Outline the cell under the cursor', type: 'toggle', def: true, look: true },
    { key: 'dot', label: 'Center dot', type: 'toggle', def: false, look: true },
    { key: 'size', label: 'Table size', type: 'range', min: 100, max: 1600, step: 10, unit: 'px', def: 600, look: true },
    { key: 'font', label: 'Number size', type: 'range', min: 20, max: 150, step: 5, unit: '%', def: 85, look: true },
    { key: 'color1', label: 'Group 1', type: 'color', def: '#1450e0', look: true, when: several },
    { key: 'color2', label: 'Group 2', type: 'color', def: '#11803a', look: true, when: several },
    { key: 'color3', label: 'Group 3', type: 'color', def: '#c98500', look: true, when: s => s.groups > 2 },
    { key: 'color4', label: 'Group 4', type: 'color', def: '#d3222a', look: true, when: s => s.groups > 3 },
    { key: 'color5', label: 'Group 5', type: 'color', def: '#c026c9', look: true, when: s => s.groups > 4 },
    { key: 'leftColor', label: 'Left click cells', type: 'color', def: '#b9bcff', look: true, when: s => s.input === 'sides' },
    { key: 'rightColor', label: 'Right click cells', type: 'color', def: '#ffbd94', look: true, when: s => s.input === 'sides' },
  ],

  play({ s, board, ...ctx }) {
    const total = s.grid ** 2, groups = Math.min(s.groups, total);
    const els = Array.from({ length: total }, () => el('div', { className: 'cell' }, el('span')));
    const grid = el('div', { className: `grid schulte${s.hover ? ' hover' : ''}${s.dot ? ' dotted' : ''}` }, ...els);
    for (const [name, value] of [['size', `${s.size}px`], ['n', s.grid], ['font', s.font / 100], ['left', s.leftColor], ['right', s.rightColor]]) grid.style.setProperty(`--${name}`, value);
    if (s.tableSpin !== 'off') grid.style.animation = `spin ${s.spinTime}s linear infinite ${s.tableSpin}`;
    board.append(grid);

    let cells, goals, step, running = false, startedAt, lastAt, wrong = 0;
    let clicks = [], path = [], marks = [];
    const rounds = [];

    // cells[i] is what sits at position i; goals is the same cells in the order to find them.
    function deal() {
      const math = s.symbols === 'math' && mathSymbols(Math.ceil(total / groups));
      const label = n => math ? math[n - 1] : s.symbols === 'letters' ? letters(n) : `${n + s.offset}`;
      const lists = Array.from({ length: groups }, (_, g) => {
        const size = Math.floor(total / groups) + (g < total % groups ? 1 : 0);
        const order = s.order === 'mixed' ? MIXED[g % 4] : s.order;
        return ORDERS[order](size).map(n => ({ label: label(n), color: groups > 1 ? s[`color${g + 1}`] : '', right: s.input === 'sides' && Math.random() < 0.5 }));
      });
      goals = s.alternate && groups > 1
        ? lists[0].flatMap((_, i) => lists.flatMap(list => list[i] ?? []))
        : lists.flat();
      goals.forEach((cell, i) => { cell.at = i; });
      cells = shuffle([...goals]);
      step = 0;
      for (const { firstChild: text } of els) {
        text.className = s.spin ? pick(['spin', 'spin back']) : '';
        text.style.rotate = s.turn ? `${pick([0, 90, 180, 270])}deg` : '';
        text.style.opacity = s.flashlight && running ? 0 : '';
      }
      return lists;
    }

    function shown(cell) {
      if (blind(s)) return step === 0 || cell.revealed;
      if (!frenzy(s)) return cell.at >= step || !s.clear;
      return cell.at >= step && cell.at < step + s.visible && !(s.visible === 1 && s.hideNext);
    }

    function paint() {
      cells.forEach((cell, i) => {
        const box = els[i], text = box.firstChild, label = shown(cell) ? cell.label : '';
        if (text.textContent !== label) text.textContent = label;
        text.style.color = cell.color;
        text.style.setProperty('--fit', Math.min(1, 2.2 / cell.label.length));
        const done = cell.at < step;
        box.classList.toggle('done', done && s.trace);
        box.classList.toggle('next', frenzy(s) && s.visible === 1 && cell.at === step);
        box.classList.toggle('left', s.input === 'sides' && !done && !cell.right);
        box.classList.toggle('right', s.input === 'sides' && !done && cell.right);
        // 6 and 9 look the same once they turn.
        text.classList.toggle('underline', moves(s) && /^[01689]*[69][01689]*$/.test(cell.label));
      });
    }

    function status(now = startedAt) {
      const ms = rounds.reduce((a, b) => a + b, 0) + (startedAt === undefined ? 0 : Math.max(0, now - startedAt));
      ctx.hud({
        Time: `${(ms / 1000).toFixed(1)} s`,
        ...(s.rounds > 1 && { Round: `${Math.min(rounds.length + 1, s.rounds)}/${s.rounds}` }),
        Mistakes: wrong,
      });
    }

    function guide(lists) {
      return lists.map(list => {
        const names = list.map(c => c.label), chip = el('span', { className: 'chip' });
        chip.textContent = names.length > 5 ? `${names.slice(0, 3).join(', ')} … ${names.at(-1)}` : names.join(', ');
        chip.style.color = list[0].color;
        return chip;
      });
    }

    function startRound() {
      running = true;
      ctx.setNext(null);
      grid.classList.remove('waiting');
      const lists = deal();
      paint();
      ctx.note('Find ', ...guide(lists));
      clicks = [];
      path = [];
      marks = [];
      startedAt = s.startOnClick ? undefined : performance.now();
      lastAt = startedAt;
      status(startedAt);
    }

    function finishRound(now) {
      running = false;
      rounds.push(now - startedAt);
      startedAt = undefined;
      if (rounds.length === s.rounds) return end();
      if (!s.breaks) return startRound();
      grid.classList.add('waiting');
      for (const { firstChild: text } of els) text.textContent = '';
      status();
      ctx.note(`Round ${rounds.length} took ${fmtTime(rounds.at(-1))}. Click or press Space for the next one`);
      ctx.setNext(startRound);
    }

    function choose(i, now, button) {
      const cell = cells[i], right = cell.at === step && (s.input !== 'sides' || cell.right === (button === 2));
      if (s.input === 'hover' && !right) return;
      if (startedAt === undefined) startedAt = lastAt = now;
      marks.push({ ...path.at(-1), right });

      if (!right) {
        wrong++;
        ctx.sound('miss');
        if (s.flash) els[i].animate([{ background: 'var(--miss)' }, {}], 500);
        if (s.strict) return end(true);
        if (blind(s) && step > 0 && cell.at >= step && !cell.revealed) {
          cell.revealed = true;
          startedAt -= s.penalty * 1000;
          paint();
        }
        return;
      }

      ctx.sound('hit');
      clicks.push({ label: cell.label, value: now - lastAt });
      lastAt = now;
      step++;
      if (s.flash && !s.trace) els[i].animate([{ background: 'var(--hit)' }, {}], 500);
      if (step === total) return finishRound(now);
      if (s.shuffle) shuffle(cells);
      paint();
    }

    function end(failed) {
      const all = rounds.reduce((a, b) => a + b, 0), slowest = clicks.reduce((a, b) => b.value > a.value ? b : a, { value: 0 });
      ctx.finish({
        value: failed ? null : all,
        title: failed ? 'Mistake' : undefined,
        label: `${s.grid} × ${s.grid} table`,
        rows: [
          ...(s.rounds > 1 && rounds.length ? [['Average round', fmtTime(mean(rounds))], ['Best round', fmtTime(Math.min(...rounds))]] : []),
          ['Mistakes', wrong],
          ...(clicks.length ? [['Average per cell', fmtMs(mean(clicks.map(c => c.value)))], ['Slowest', `${slowest.label} (${fmtMs(slowest.value)})`]] : []),
        ],
        series: s.rounds > 1 && !failed
          ? { name: 'Time per round', points: rounds.map((value, i) => ({ label: `Round ${i + 1}`, value })) }
          : { name: 'Time per cell', points: clicks },
        extra: path.length > 1 && s.tableSpin === 'off' ? mouseMap() : null,
      });
    }

    function mouseMap() {
      const lines = Array.from({ length: s.grid - 1 }, (_, i) => (i + 1) / s.grid * 100);
      return el('details', {}, el('summary', { textContent: 'Mouse path' }),
        svg('svg', { viewBox: '0 0 100 100', class: 'map' },
          ...lines.flatMap(p => [svg('line', { x1: p, x2: p, y1: 0, y2: 100, class: 'rule' }), svg('line', { y1: p, y2: p, x1: 0, x2: 100, class: 'rule' })]),
          svg('polyline', { points: path.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), class: 'line' }),
          ...marks.map(m => svg('circle', { cx: m.x, cy: m.y, r: 1.2, class: m.right ? 'right' : 'wrong' }))));
    }

    const track = e => {
      const box = grid.getBoundingClientRect();
      path.push({ x: (e.clientX - box.left) / box.width * 100, y: (e.clientY - box.top) / box.height * 100 });
    };

    ctx.on(board, 'pointermove', e => {
      if (!running) return;
      track(e);
      if (!s.flashlight) return;
      const reach = grid.clientWidth * s.beam / 100;
      const spots = els.map(c => c.getBoundingClientRect());
      spots.forEach((r, i) => {
        const far = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY);
        els[i].firstChild.style.opacity = clamp((reach - far) / (reach * 0.15) + 0.5, 0, 1);
      });
    });
    ctx.on(board, 'pointerdown', e => {
      if (!running) return startRound();
      if (s.input === 'hover' || (e.button !== 0 && !(s.input === 'sides' && e.button === 2))) return;
      const i = els.indexOf(e.target.closest('.cell'));
      if (i >= 0) { track(e); choose(i, e.timeStamp, e.button); }
    });
    if (s.input === 'hover') {
      ctx.on(grid, 'pointerover', e => {
        const i = els.indexOf(e.target.closest('.cell'));
        if (running && i >= 0) { track(e); choose(i, e.timeStamp); }
      });
    }

    const lists = deal();
    paint();
    grid.classList.add('waiting');
    ctx.note('Click to start. Find ', ...guide(lists));
    status();
    ctx.loop(t => { if (running && startedAt !== undefined) status(t); });
    return { begin: startRound };
  },
};
