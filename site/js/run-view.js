// "See it run": a recorded run of a question's code, one line at a time. Nothing here is scored, saved or sent.
import { itemRow } from './figures.js';
import { createRun, caption, entries, gridOf, chartOf } from './run-model.js';
import { plot } from './plot.js';
import { coloredLines } from './highlight.js';
import { T, el, tx, fill } from './ui.js';

const UI = {
  step: T('Step', 'Qadam'), back: T('Back', 'Orqaga'), again: T('Start again', 'Qaytadan'),
  check: T('Check', 'Tekshirish'), output: T('Output', 'Natija'), unset: T('not set', 'berilmagan'),
  chart: T('chart', 'diagramma'), table: T('table', 'jadval'),array: T('array', 'massiv'), dict: T('dictionary', "lug'at"), set: T('set', "to'plam"), empty: T('empty', "bo'sh"),
  right: T("Right. Now press Step.", "To'g'ri. Endi Qadam tugmasini bosing."),
  wrong: T('Not yet. Look at the values now.', 'Hali emas. Hozirgi qiymatlarga qarang.'),
  unlocked: T('Press Step to see the answer.', "Javobni ko'rish uchun Qadam tugmasini bosing."),
  error: T('error', 'xato'), file: T('file', 'fayl'), absent: T('not there yet', "hali yo'q"),
  shared: T('class, shared', 'klass, umumiy'), none: T('nothing of its own', "o'ziniki yo'q"), fresh: kind => T(`new ${kind}`, `yangi ${kind}`),
  inside: call => T(`inside ${call}`, `${call} ichida`), returns: value => T(`returns ${value}`, `${value} ni qaytaradi`),
};
const question = name => T(`Before you step: what will ${name} be after this line?`,
  `Qadam bosishdan oldin: bu qatordan keyin ${name} nechaga teng bo'ladi?`);
const has = (vars, name) => Object.prototype.hasOwnProperty.call(vars, name);

// A table's card: column names on top, a row label at the start of each row.
function tableCard(before, name, g) {
  const cell = (tag, text, changed, picked) => el(tag, { textContent: text, className: `${changed ? 'new' : ''}${picked ? ' pick' : ''}`.trim() });
  // What .loc or .iloc is about to pick: its rows, in all columns or only the named ones.
  const rowPicked = r => Boolean(g.pick?.rows.includes(g.index[r]));
  const picked = (r, i) => rowPicked(r) && (!g.pick.cols || g.pick.cols.includes(g.cols[i]));
  const head = el('tr', {}, el('th'), ...(g.groups ? [cell('th', `by ${g.groups.by}`, false, true)] : []), ...g.cols.map(c => cell('th', c)));
  const body = g.rows.map((row, r) => el('tr', {}, cell('th', g.index[r], g.labels[r], rowPicked(r)),
    ...(g.groups ? [cell('td', g.groups.keys[r], false, true)] : []),
    ...row.map((c, i) => cell('td', c, g.changed[r][i], picked(r, i)))));
  return el('li', { className: `wide${before && !before.parts?.[name] ? ' new' : ''}` },
    el('small', {}, `${name} \u00b7 `, tx(el('span'), g.kind === 'array' ? UI.array : UI.table)),
    el('div', { className: 'grid' }, el('table', {}, el('thead', {}, head), el('tbody', {}, ...body))));
}

// A dictionary's card has a row for each pair, a set's card a pill for each item.
function drawnCard(before, now, name, list) {
  const { shared, object } = now.parts[name], pairs = Boolean(now.parts[name].pairs);
  const parts = list.map(({ key, value, changed }) => {
    const className = `${pairs ? 'pair' : 'item'}${changed ? ' new' : ''}`;
    if (!pairs) return el('span', { className, textContent: value });
    const arrow = el('i', { textContent: '\u2192' });
    arrow.setAttribute('aria-hidden', 'true');
    return el('span', { className }, el('b', { textContent: key }), arrow, el('b', { textContent: value }));
  });
  const arrived = before && !before.parts?.[name];
  const kind = object ? el('span', { textContent: object }) : tx(el('span'), shared ? UI.shared : pairs ? UI.dict : UI.set);
  return el('li', { className: `wide${arrived ? ' new' : ''}${shared ? ' shared' : ''}` },
    el('small', {}, `${name} \u00b7 `, kind),
    ...(parts.length ? parts : [tx(el('em'), object ? UI.none : UI.empty)]));
}

// self, as the box of a running method shows it: marked where it differs from the step before.
function selfCard(old, me, method) {
  const had = new Map(old?.pairs ?? []);
  const kind = me.of ? el('span', { textContent: me.of })
    : method === '__init__' ? tx(el('span'), UI.fresh(me.object)) : el('span', { textContent: me.object });
  return el('li', { className: 'wide' }, el('small', {}, 'self \u00b7 ', kind),
    ...(me.pairs.length ? me.pairs.map(([k, v]) => el('span', { className: `pair${old && had.get(k) !== v ? ' new' : ''}` },
      el('b', { textContent: k }), el('i', { textContent: '\u2192' }), el('b', { textContent: v }))) : [tx(el('em'), UI.none)]));
}

// A file's card has a row for each of its lines.
function fileCard(before, now, name) {
  const lines = now.files?.[name], old = before?.files?.[name];
  const rows = !lines ? [tx(el('em'), UI.absent)] : !lines.length ? [tx(el('em'), UI.empty)]
    : lines.map((text, i) => el('span', { className: `fline${before && old?.[i] !== text ? ' new' : ''}`, textContent: text }));
  return el('li', { className: `wide${before && lines && !old ? ' new' : ''}` },
    el('small', {}, `${name} \u00b7 `, tx(el('span'), UI.file)), ...rows);
}

// onEnd() is called each time the last step is shown.
export function runView(q, steps, onEnd) {
  const { ask: asked, row } = q.trace, run = createRun(steps, asked);
  const button = (text, className = '') => tx(el('button', { type: 'button', className }), text);
  const step = button(UI.step, 'go'), back = button(UI.back), again = button(UI.again);
  const lines = coloredLines(q.code).map(nodes => el('span', {}, ...nodes));
  const say = el('p');
  say.setAttribute('aria-live', 'polite');

  const input = el('input', { className: 'code', maxLength: 200, autocomplete: 'off', spellcheck: false });
  for (const a of ['autocapitalize', 'autocorrect']) input.setAttribute(a, 'off');
  const check = tx(el('button', { type: 'submit' }), UI.check);
  const verdict = el('p', { className: 'fb' });
  verdict.setAttribute('role', 'status');
  const form = el('form', {}, el('label', {}, asked ? tx(el('span'), question(asked)) : '', input), check, verdict);

  const items = row && itemRow(row.values);
  // One card for every variable the run ever has, so cards do not appear and move while stepping.
  const names = [...new Set(steps.flatMap(s => Object.keys(s.vars)))];
  const cards = el('ul', { className: 'vars' });
  const files = [...new Set(steps.flatMap(s => Object.keys(s.files ?? {})))];
  // The error that has just happened, named above the values.
  const faultName = el('b'), fault = el('div', { className: 'fault' }, tx(el('small'), UI.error), faultName);
  const out = el('pre', { className: 'out' });
  // The variables of the function that is running, in a box of their own that goes when it returns.
  const callBox = el('div', { className: 'call' }), callName = el('small'), own = el('ul', { className: 'vars' }), gives = el('p');
  callBox.append(callName, own, gives);
  const paintCall = (before, call) => {
    const same = before?.call?.id === call.id ? before.call : null, old = same?.vars;
    tx(callName, UI.inside(call.label));
    fill(own, ...(call.self ? [selfCard(same?.self, call.self, call.name)] : []), ...Object.entries(call.vars).map(([name, text]) =>
      el('li', { className: !old || old[name] !== text ? 'new' : '' }, el('small', { textContent: name }), el('b', { textContent: text }))));
    gives.hidden = call.returns === undefined;
    if (!gives.hidden) tx(gives, UI.returns(call.returns));
    callBox.classList.toggle('done', !gives.hidden);
  };

  let shownAt;
  const paint = () => {
    const { at, now, before, ask, canStep, canBack } = run.view(), held = document.activeElement;
    lines.forEach((line, i) => {
      if (now.line === i + 1) line.setAttribute('aria-current', 'step');
      else line.removeAttribute('aria-current');
    });
    step.disabled = !canStep;
    back.disabled = !canBack;
    tx(say, caption(before, now));

    form.hidden = !ask;
    if (at !== shownAt) input.value = '';
    shownAt = at;
    input.disabled = check.disabled = ask?.status !== 'waiting';
    const result = ask && (ask.status !== 'waiting' ? ask.status : ask.wrong ? 'wrong' : null);
    verdict.className = `fb ${result === 'right' ? 'ok' : 'no'}`;
    if (result) tx(verdict, UI[result]);
    else verdict.textContent = '';

    if (items) items.set(has(now.vars, row.name) ? row.values.indexOf(now.vars[row.name]) : -1, now.line === null);
    fill(cards, ...names.map(name => {
      const chart = chartOf(before, now, name);
      if (chart) {
        return el('li', { className: `wide${before && !before.parts?.[name] ? ' new' : ''}` },
          el('small', {}, `${name} · `, tx(el('span'), UI.chart)), plot(chart));
      }
      const grid = gridOf(before, now, name);
      if (grid) return tableCard(before, name, grid);
      const list = entries(before, now, name);
      if (list) return drawnCard(before, now, name, list);
      const set = has(now.vars, name), value = el('b');
      if (set) value.textContent = now.vars[name];
      else tx(value, UI.unset);
      if (set && /^\d{4}-\d\d-\d\d/.test(now.vars[name])) value.className = 'date'; // a date stays on one line
      const changed = set && before && before.vars[name] !== now.vars[name];
      const html = set && /<\/\w+>/.test(now.vars[name]); // HTML is long: a smaller type on a row of its own
      if (html) value.className = 'html';
      return el('li', { className: [changed && 'new', html && 'wide'].filter(Boolean).join(' ') }, el('small', { textContent: name }), value);
    }), ...files.map(name => fileCard(before, now, name)));
    fault.hidden = !now.error;
    faultName.textContent = now.error ? now.error.name : '';
    callBox.hidden = !now.call;
    if (now.call) paintCall(before, now.call);
    out.textContent = now.out;

    // A button that turns off would take the keyboard focus with it.
    // Never to the guess box: that opens a phone keyboard over the values.
    if (held === step && step.disabled) back.focus();
    if (held === back && back.disabled) step.focus();
    if (onEnd && at === steps.length - 1) onEnd();
  };

  step.onclick = () => { run.step(); paint(); };
  back.onclick = () => { run.back(); paint(); };
  again.onclick = () => { run.restart(); shownAt = undefined; paint(); };
  form.onsubmit = e => {
    e.preventDefault();
    run.guess(input.value);
    paint();
    const status = run.view().ask?.status;
    if (status && status !== 'waiting') step.focus();
    // On a phone the sticky panel can cover the verdict. 'nearest' fails before Safari 14.1.
    if (innerWidth < 900 && verdict.textContent) verdict.scrollIntoView({ block: 'center' });
  };
  paint();
  return el('div', { className: 'run-view' }, el('pre', { className: 'run-code' }, ...lines),
    el('div', { className: 'row' }, step, back, again), say, ...(items ? [items.svg] : []), fault, cards, callBox, form,
    tx(el('span'), UI.output), out);
}
