// "What should come out?": before writing code the student works the results out by hand for the data on the page. After Run and Check a small table compares them with the program.
// The answers are in starts/<quiz>.js. Design: docs/superpowers/specs/2026-12-28-what-should-come-out-design.md. The Uzbek is a draft.
// An extra: without this file or the answers the page is as it was (lesson.js).
import { T, el, tx, fill } from './ui.js';

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const READ = {
  number: text => /^-?\d+([.,]\d+)?$/.test(text.trim()) ? String(Number(text.trim().replace(',', '.'))) : '', // 29,7 is how it is written here
  names: text => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(' '), // soup, "soup" and {"soup"} are the same answer
};

// Field by field: right or not, and one sentence for a wrong one. `follows`: a result that fits the student's own wrong first one is not a second mistake.
export function judge(asks, typed) {
  const values = asks.map((ask, i) => READ[ask.kind](typed[i])), own = values[0] === '' ? NaN : Number(values[0]);
  return asks.map((ask, i) => {
    const value = values[i];
    if (value === ask.right) return { ok: true };
    const say = (ask.say && ask.say(value)) || (has(ask.slips, value) ? ask.slips[value] : ask.hint);
    return { ok: false, say, follows: Boolean(ask.from) && value !== '' && values[0] !== asks[0].right && Math.abs(Number(value) - ask.from(own)) < 1e-9 };
  });
}

// The student's program once more, with the data on the page. Its own prints go nowhere: the worker keeps only 2000 characters of them.
// Only this program's `print` is replaced: a changed sys.stdout would stay after an error and silence the next Run.
const MARK = '@@';
export const probe = (asks, data, source) => `def print(*_a, **_k): pass
${data.before}
${source}
${data.expect}
import builtins as _b
for _name, _want in zip(${JSON.stringify(asks.map(a => a.name))}, E):
    if _name not in globals():
        _b.print("${MARK}", _name, "none", "", sep="\\t")
        continue
    _got = globals()[_name]
    _same = _got == _want or (isinstance(_got, (int, float)) and isinstance(_want, (int, float)) and abs(_got - _want) < 1e-9)
    _b.print("${MARK}", _name, "same" if _same else "other", repr(round(_got, 10) if isinstance(_got, float) else _got).replace("'", '"')[:40].replace("\\n", " "), sep="\\t")
`;
// One {name, state: same | other | none, value} for each result, or null if the program stopped.
export function read(asks, { error, output }) {
  if (error) return null;
  const rows = output.split('\n').filter(line => line.startsWith(MARK)).map(line => line.split('\t')).map(([, name, state, value]) => ({ name, state, value }));
  return rows.length === asks.length ? rows : null;
}

// Where the program parts from the answers by hand; `same` if it does not; null while a result is still missing. `rows`: from read().
export function lineOf(rows, asks, same) {
  const off = rows.find(r => r.state === 'other'), wanted = off && asks.find(a => a.name === off.name).shown;
  if (!off) return rows.every(r => r.state === 'same') ? same : null;
  return T(`${off.name} has to be ${wanted} here. Your program gives ${off.value}.`, `Bu yerda ${off.name} ${wanted} bo'lishi kerak. Dasturingiz ${off.value} beradi.`);
}
// After a wrong check that sentence stands under the points.
export function withLine(rows, asks, state, message) {
  const line = state === 'wrong' && rows ? lineOf(rows, asks, UI.others) : null;
  if (!line) return message;
  const put = lang => { const [points, ...rest] = message[lang].split('\n'); return [points, line[lang], ...rest].join('\n'); };
  return { ...message, en: put('en'), uz: put('uz') };
}

// The checker's own texts (checker.js), by their first words: the published file does not export them, and an import of a missing name stops the page.
export const SKIP = /^(Your code ran too long|Python could not load)/m, NOTHING = /^Nothing was printed/;

const UI = {
  title: T('What should come out?', 'Nima chiqishi kerak?'), ask: T('Before you write code, work it out by hand for this order.', "Kod yozishdan oldin shu buyurtma uchun natijani o'zingiz hisoblang."),
  told: T('No points here. Your teacher sees which answers were wrong at first.', "Bu yerda ball yo'q. O'qituvchingiz dastlab qaysi javoblar xato bo'lganini ko'radi."),
  mine: T('By hand', "Qo'lda"), program: T('Program', 'Dastur'), compare: T('Press Run to compare your program.', 'Dasturingizni solishtirish uchun Ishga tushirish ni bosing.'),
  ready: T('Check my answers', 'Javoblarimni tekshirish'), skip: T('Skip to the code', "Kodga o'tish"), show: T('Show me', "Ko'rsating"), write: T('Write the code', 'Kodni yozish'), again: T('Try again', 'Qayta urinish'),
  right: T('✓ This is what your program has to find', '✓ Dasturingiz shuni topishi kerak'), shown: T('This is what your program has to find', 'Dasturingiz shuni topishi kerak'), wrong: T('✗ Not quite', '✗ Hali emas'),
  same: T('The same as your answers by hand. Now press Check: it tries other orders too.', "Qo'lda hisoblaganingiz bilan bir xil. Endi Tekshirish ni bosing: u boshqa buyurtmalarni ham sinaydi."),
  others: T('Your program is right for this order, but not for every order.', "Dasturingiz shu buyurtma uchun to'g'ri ishlaydi, lekin hamma buyurtmalar uchun emas."),
};
const SIGN = { same: '✓', other: '✗', none: '' };
const button = (text, className = '') => tx(el('button', { type: 'button', className }), text);

// Puts the card into `section`: beside `art` on a wide screen, under the data on a phone. `begin`: an empty element under the code box, for the button that opens the card again.
// read(name) and keep(name, text): "step" (told or skipped) stays in this browser; "hand", the names that were wrong at the first try, goes to the teacher.
// Gives compare(source, message), after Run and Check, and add(state, message), the message with the new sentence.
export async function byHand({ quiz, q, field, runner, begin, section, art, read: saved, keep, solved, again }) {
  const asks = (await import(`../starts/${quiz}.js`)).default;
  const card = el('div', { className: 'start outs' }), data = section.querySelector('.win'), wide = matchMedia('(min-width: 900px)');
  const place = () => { if (wide.matches) section.insertBefore(card, art); else data.after(card); };
  place();
  wide.addListener(place); // addEventListener is missing here before Safari 14

  // Code that is already there is never hidden, and a solved task is not asked about: then only the button is new.
  let mode = again ? '' : saved('step');
  if (mode !== 'told' && mode !== 'skipped') mode = again || solved() || ![(q.start || '').trim(), ''].includes(field.value.trim()) ? 'skipped' : 'ask';
  let open = mode !== 'ask', typed = asks.map(() => ''), tries = 0, rows = null; // open: the code box has been seen. rows: what the program gave

  const paint = () => {
    section.classList.toggle('by-hand', !open);
    section.classList.toggle('with-outs', mode !== 'skipped');
    card.hidden = mode === 'skipped';
    fill(begin);
    if (mode === 'ask') return question();
    table();
    if (mode === 'skipped') {
      const back = button(UI.title);
      back.onclick = () => {
        mode = 'ask';
        paint();
        if (!wide.matches) card.scrollIntoView({ block: 'start' });
        card.querySelector('input').focus({ preventScroll: true });
      };
      begin.append(back);
    }
  };
  const names = () => el('tr', {}, el('td'), ...asks.map(a => { const th = el('th', { textContent: a.name }); th.scope = 'col'; return th; }));
  const side = text => { const th = tx(el('th'), text); th.scope = 'row'; return th; };

  const table = fresh => {
    if (mode !== 'told') return;
    fill(card, el('table', {}, el('thead', {}, names()), el('tbody', {}, el('tr', {}, side(UI.mine), ...asks.map(a => el('td', { textContent: a.shown }))),
      el('tr', {}, side(UI.program), ...(rows ? rows.map(r => el('td', { className: `${r.state}${fresh ? ' new' : ''}` }, r.state === 'none' ? '–' : r.value, el('i', { textContent: SIGN[r.state] })))
        : [tx(el('td', { className: 'wait', colSpan: asks.length }), UI.compare)])))));
  };
  const toCode = how => {
    const first = !open;
    mode = how;
    open = true;
    keep('step', how);
    paint();
    if (first) field.closest('label').classList.add('comes');
    if (!wide.matches && how === 'told') card.scrollIntoView({ block: 'start' });
    field.focus({ preventScroll: true });
  };

  function question() {
    const ready = button(UI.ready, 'go'), skip = button(UI.skip), show = button(UI.show), row = el('div', { className: 'row' }), say = el('p'), result = el('div', { className: 'result' }, say, row);
    say.setAttribute('role', 'status');
    const full = () => typed.some(t => t.trim());
    const boxes = asks.map((ask, i) => {
      const box = el('input', { value: typed[i], maxLength: 40, spellcheck: false, autocomplete: 'off' });
      box.setAttribute('aria-label', `${ask.name}: by hand / qo'lda`);
      for (const a of ['autocapitalize', 'autocorrect']) box.setAttribute(a, 'off');
      if (ask.kind === 'number') box.inputMode = 'decimal';
      box.oninput = () => { typed[i] = box.value; box.className = ''; ready.disabled = !full(); if (result.className !== 'result') quiet(); };
      box.onkeydown = e => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const empty = boxes.find(x => !x.value.trim());
        if (empty) empty.focus(); else if (!box.readOnly) ready.click();
      };
      return box;
    });
    const tell = (state, title, lines, ...buttons) => {
      result.className = `result ${state}`;
      fill(say, tx(el('strong'), title), ...lines.map(line => tx(el('span'), line)));
      fill(row, ...buttons);
      buttons[0].focus({ preventScroll: true });
      result.scrollIntoView({ block: 'nearest' });
    };
    const help = () => tries > 1 ? [show] : [];
    const quiet = () => { result.className = 'result'; fill(say); fill(row, ready, ...help(), skip); };
    const told = (state, title) => {
      const go = button(UI.write, 'go');
      go.onclick = () => toCode('told');
      boxes.forEach((box, i) => { box.value = asks[i].shown; box.readOnly = true; box.className = 'good'; });
      tell(state, title, asks.map(a => a.how), go);
    };
    ready.onclick = () => {
      const marks = judge(asks, typed), at = marks.findIndex(m => !m.ok);
      // The first try of all, before the task is solved. '' says it was right, so that a later look at the card does not count.
      if (saved('hand') === undefined && !solved()) keep('hand', asks.filter((a, i) => !marks[i].ok && !marks[i].follows).map(a => a.name).join(' '));
      if (at < 0) return told('right', UI.right);
      tries++;
      boxes.forEach((box, i) => { box.className = marks[i].ok ? 'good' : marks[i].follows ? '' : 'bad'; });
      const retry = button(UI.again, 'go'), { name } = asks[at], { say: why } = marks[at];
      retry.onclick = () => { quiet(); boxes[at].focus(); boxes[at].select(); };
      tell('wrong', UI.wrong, [T(`${name}: ${why.en}`, `${name}: ${why.uz}`)], retry, ...help(), skip);
    };
    show.onclick = () => told('right', UI.shown);
    skip.onclick = () => toCode('skipped');
    ready.disabled = !full();
    quiet();
    fill(card, tx(el('h3'), UI.title), tx(el('p'), UI.ask), el('table', {}, el('thead', {}, names()), el('tbody', {}, el('tr', {}, side(UI.mine), ...boxes.map(box => el('td', {}, box))))),
      result, tx(el('p', { className: 'told' }), UI.told));
  }

  field.addEventListener('input', () => { if (rows) { rows = null; table(); } });
  paint();
  return {
    // `message`: what the page is about to say. Gives the sentence to say in place of "Nothing was printed": on a small screen the table may be out of sight.
    async compare(source, message) {
      if (mode !== 'told' || (message && SKIP.test(message.en))) return null; // it would run too long once more
      const found = read(asks, await runner.output(probe(asks, q.data[0], source)).catch(() => ({ error: 'no Python' })));
      if (!found || field.value !== source) return null; // it stopped, or it was edited meanwhile
      rows = found;
      table(true);
      return message && NOTHING.test(message.en) ? lineOf(rows, asks, UI.same) : null;
    },
    add: (state, message) => withLine(mode === 'told' ? rows : null, asks, state, message),
  };
}
