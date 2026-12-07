// The "Watch" drawing of a Matplotlib chart, made from its recorded values (see chartOf in run-model.js).
const NS = 'http://www.w3.org/2000/svg';
const LEFT = 40, RIGHT = 292, BASE = 142;

export function plot(c) {
  const TOP = c.legend.length ? 46 : 28; // the legend has a row of its own, so it never covers a line
  const svg = document.createElementNS(NS, 'svg');
  const add = (tag, attributes, text) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    svg.append(node);
  };
  const label = (x, y, text, fresh, extra) => add('text', { x, y, class: fresh ? 'new' : '', 'text-anchor': 'middle', ...extra }, text);
  const marked = (name, fresh) => fresh ? `${name} new` : name;

  svg.setAttribute('viewBox', '0 0 300 180');
  svg.setAttribute('class', 'plot');
  svg.setAttribute('role', 'img');
  const values = c.bars.length ? [c.bars] : c.lines;
  svg.setAttribute('aria-label', [c.title, c.names.join(', '), ...values.map(v => v.join(', '))].filter(Boolean).join(': ') || 'empty chart');

  add('path', { d: `M${LEFT} ${TOP}V${BASE}H${RIGHT}`, class: 'axis' });
  const top = Math.max(0, ...values.flat()) || 1;
  const y = v => BASE - v / top * (BASE - TOP);
  if (c.names.length) for (const v of [0, top]) label(LEFT - 10, y(v) + 4, String(v), false);
  const slot = (RIGHT - LEFT) / (c.names.length || 1);
  const x = i => LEFT + slot * (i + 0.5);
  c.names.forEach((name, i) => label(x(i), BASE + 15, name, false));

  c.bars.forEach((v, i) => add('rect', { x: x(i) - slot * 0.3, y: y(v), width: slot * 0.6, height: BASE - y(v), rx: 4, class: marked('bar', c.fresh.bars[i]) }));
  // Two lines are told apart by colour and by the shape of their points.
  const point = (k, px, py, name) => k ? add('rect', { x: px - 4, y: py - 4, width: 8, height: 8, class: name }) : add('circle', { cx: px, cy: py, r: 4.5, class: name });
  c.lines.forEach((line, k) => {
    add('polyline', { points: line.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: marked(`line l${k}`, c.fresh.lines[k]) });
    line.forEach((v, i) => point(k, x(i), y(v), marked(`dot l${k}`, c.fresh.lines[k])));
  });
  c.legend.forEach((name, k) => {
    const at = LEFT + 8 + k * 96;
    point(k, at, 28, marked(`dot l${k}`, c.fresh.legend));
    label(at + 10, 32, name, c.fresh.legend, { 'text-anchor': 'start' });
  });

  if (c.title) label((LEFT + RIGHT) / 2, 15, c.title, c.fresh.title, { class: c.fresh.title ? 'title new' : 'title' });
  if (c.x) label((LEFT + RIGHT) / 2, 176, c.x, c.fresh.x);
  if (c.y) label(12, (TOP + BASE) / 2, c.y, c.fresh.y, { transform: `rotate(-90 12 ${(TOP + BASE) / 2})` });
  return svg;
}
