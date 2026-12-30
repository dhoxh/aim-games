import { el, svg, mean, fmtMs } from './util.js';

// Line chart of a run in order. series: { name, points: [{ label, value }], format }
function chart({ name, points, format = fmtMs }) {
  const W = 560, H = 150, left = 44, right = 8, top = 10, bottom = 10;
  const values = points.map(p => p.value), avg = mean(values);
  const min = Math.min(...values), max = Math.max(...values), flat = min === max;
  const x = i => left + i * (W - left - right) / (points.length - 1);
  const y = v => flat ? H / 2 : top + (max - v) / (max - min) * (H - top - bottom);

  const grid = (flat ? [min] : [min, (min + max) / 2, max]).flatMap(v => [
    svg('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), class: 'rule' }),
    svg('text', { x: left - 8, y: y(v), class: 'tick' }, String(Math.round(v))),
  ]);
  const line = svg('polyline', { points: points.map((p, i) => `${x(i)},${y(p.value)}`).join(' '), class: 'line' });
  const cross = svg('line', { y1: top, y2: H - bottom, class: 'cross' });
  const dot = svg('circle', { r: 4, class: 'dot' });
  const hover = svg('g', { visibility: 'hidden' }, cross, dot);
  const plot = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${name}, average ${format(avg)}` },
    ...grid, svg('line', { x1: left, x2: W - right, y1: y(avg), y2: y(avg), class: 'avg' }), line, hover);

  const idle = `average ${format(avg)}`;
  const readout = el('span', { textContent: idle });
  plot.onpointermove = e => {
    const box = plot.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width * W - left) / (W - left - right);
    const i = Math.max(0, Math.min(points.length - 1, Math.round(at * (points.length - 1))));
    cross.setAttribute('x1', x(i));
    cross.setAttribute('x2', x(i));
    dot.setAttribute('cx', x(i));
    dot.setAttribute('cy', y(points[i].value));
    hover.setAttribute('visibility', 'visible');
    readout.textContent = `${points[i].label}: ${format(points[i].value)}`;
  };
  plot.onpointerleave = () => { hover.setAttribute('visibility', 'hidden'); readout.textContent = idle; };

  return [
    el('figure', {}, el('figcaption', {}, name, readout), plot),
    el('details', {}, el('summary', { textContent: 'Every value' }),
      el('ol', { className: 'times' }, ...points.map(p => el('li', {}, `${p.label} `, el('b', { textContent: format(p.value) }))))),
  ];
}

export function resultsCard({ title, label, rows, series, extra, list, rank, format, custom, again }) {
  const button = el('button', { className: 'again', textContent: 'Play again', onclick: again, disabled: true });
  setTimeout(() => { button.disabled = false; }, 400); // so a stray click can't skip the results

  const card = el('div', { className: 'results' },
    el('div', { className: 'headline' },
      el('p', { textContent: label }), el('strong', { textContent: title }),
      ...(rank === 0 ? [el('em', { textContent: 'New best' })] : [])),
    el('dl', {}, ...rows.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })))));

  if (series?.points.length > 1) card.append(...chart(series));
  if (extra) card.append(extra);
  if (list.length) {
    card.append(el('details', {}, el('summary', { textContent: custom ? 'Top runs with these settings' : 'Top runs' }),
      el('ol', { className: 'top' }, ...list.map((r, i) => el('li', { className: i === rank ? 'now' : '' },
        el('b', { textContent: format(r.value) }), ` ${new Date(r.date).toLocaleDateString()}`)))));
  }
  card.append(el('div', { className: 'actions' }, button, el('span', { textContent: 'or press Space' })));
  return card;
}
