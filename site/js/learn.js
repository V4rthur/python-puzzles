// A learning lesson, one screen at a time (rules in learn-model.js). Progress stays on this device; nothing is sent.
import { LESSONS, LEARN } from './lessons.js';
import { createLesson, mergeProgress } from './learn-model.js';
import { createRunner, runCode } from './checker.js';
import { TRACES } from './traces.js';
import { runView } from './run-view.js';
import { getStudent, loadLearn, saveLearn } from './store.js';
import { T, el, tx, fill, indentAfter, CODE_KEYS, typeKey } from './ui.js';

const UI = {
  guess: T('Guess', 'Taxmin qiling'), watch: T('Watch', 'Kuzating'), learn: T('Learn', "O'rganing"),
  tap: T('Tap', 'Tanlang'), build: T('Build', "Yig'ing"), write: T('Write', 'Yozing'), done: T('Done', 'Tayyor'),
  guessTitle: T('What do you think this prints?', 'Sizningcha, bu nimani chiqaradi?'),
  watchTitle: T('Step through it.', "Qadamma-qadam ko'ring."),
  learnTitle: T('What happened', "Nima bo'ldi"),
  pickOutput: T('Pick one output', 'Bitta natijani tanlang'), pickAnswer: T('Pick one answer', 'Bitta javobni tanlang'),
  notScored: T('A guess is not scored.', 'Taxmin baholanmaydi.'),
  guessRight: T('Your guess was right.', "Taxminingiz to'g'ri chiqdi."),
  guessOther: T('Your guess was different. Now you know why.', 'Taxminingiz boshqacha edi. Endi sababini bilasiz.'),
  pieces: T('Tap a piece to place it. Tap a box to empty it.', "Joylash uchun bo'lakni bosing. Bo'shatish uchun katakni bosing."),
  noRun: T('This run cannot be shown here. Press Continue.', "Bu ishlashni bu yerda ko'rsatib bo'lmaydi. Davom etish tugmasini bosing."),
  code: T('Your code', 'Kodingiz'), output: T('Output', 'Natija'),
  running: T('Running… Python takes a few seconds to load the first time.', 'Ishlamoqda… Birinchi marta Python yuklanishi bir necha soniya oladi.'),
  lets: T("Let's see", "Ko'ramiz"), next: T('Continue', 'Davom etish'), got: T('Got it', 'Tushundim'),
  check: T('Check', 'Tekshirish'), again: T('Try again', 'Qayta urinish'), run: T('Run', 'Ishga tushirish'),
  why: T('Why?', 'Nega?'), back: T('Previous', 'Oldingi'), show: T('Show answer', "Javobni ko'rsatish"),
  skip: T('Skip', "O'tkazib yuborish"), practise: T('Practise now', 'Mashq qilish'), all: T('All lessons', 'Barcha darslar'),
  right: T('✓ Correct', "✓ To'g'ri"), wrong: T('Not quite', 'Hali emas'),
  noLoad: T('This lesson could not load. Check the internet connection and reload the page.',
    'Dars yuklanmadi. Internetni tekshirib, sahifani qayta yuklang.'),
};
// runCode wants a data set to put before the code; a learning program has none.
const NO_DATA = { data: [{ before: '' }] };
// Presses on the main button this soon after it changes are taps meant for the button before.
const SETTLE_MS = 400;

const $ = id => document.getElementById(id);
const id = new URLSearchParams(location.search).get('l');
const student = getStudent();
const home = () => location.replace('./');

if (!student || !LEARN.includes(id) || !LESSONS.some(l => l.quiz === id)) home();
else start();

// False (and back to the home page) once someone else is signed in, so progress is never saved under the wrong name.
function isMe() {
  const now = getStudent();
  if (now?.code === student.code && now.name === student.name) return true;
  home();
  return false;
}

async function start() {
  let data;
  try { data = (await import(`../learn/${id}.js`)).default; } catch { return void tx($('app'), UI.noLoad); }
  const lesson = createLesson(data, loadLearn(id)), runner = createRunner();
  const traces = TRACES[`learn/${id}`] || {}, no = LESSONS.find(l => l.quiz === id).no;
  document.title = data.title.en;
  $('who').textContent = `${student.name} · ${student.code}`;

  const button = (text, className = '') => tx(el('button', { type: 'button', className }), text);
  const go = button(UI.next, 'go'), back = button(UI.back), why = button(UI.why), show = button(UI.show);
  const skip = button(UI.skip), all = button(UI.all);
  const fb = el('div', { className: 'fb' });
  fb.setAttribute('role', 'status');
  const panel = el('div', { className: 'panel' }, fb, el('div', { className: 'row' }, back, why, show, skip, go, all));
  panel.setAttribute('data-ink-live', ''); // stays above the theme animation's snapshot
  document.body.append(panel);

  const total = lesson.view().total;
  const segments = Array.from({ length: total }, (_, i) => el('i', { className: i && i % 6 === 0 ? 'gap' : '' }));
  $('bar').append(...segments);

  const typed = {}; // each write screen's code, kept only while the page is open
  let screen = {}, token = null, goKey = '', settled = 0, action = () => {};
  const reveal = node => { if (innerWidth < 900) node.scrollIntoView({ block: 'center' }); };
  const act = change => () => { change(); render(); };
  // Back to answering: no verdict and no explanation left over from the last try.
  const retry = () => { lesson.retry(); screen.why = false; };
  const win = (...code) => el('div', { className: 'win' }, el('div', { className: 'file', textContent: 'main.py' }), el('pre', {}, ...code));
  const note = text => tx(el('p', { className: 'note' }), text);

  // Lettered answer cards: outputs side by side, sentences stacked.
  const cards = (v, label, cols, texts) => {
    const solved = v.status === 'right' || v.status === 'shown';
    return [tx(el('p', { className: 'pick' }), label), el('div', { className: cols ? 'choices cols' : 'choices' }, ...texts.map((text, i) => {
      const mark = v.picked !== i ? '' : v.status === 'wrong' ? 'wrong' : 'picked';
      const card = el('button', { type: 'button', className: `choice ${mark}`, disabled: solved },
        el('b', { textContent: 'ABC'[i] }), typeof text === 'string' ? el('span', { textContent: text }) : tx(el('span'), text));
      card.dataset.f = `c${i}`;
      card.setAttribute('aria-pressed', String(v.picked === i));
      card.onclick = act(() => lesson.pick(i));
      return card;
    }))];
  };

  const build = (v, idea) => {
    const solved = v.status === 'right' || v.status === 'shown', cur = v.slots.indexOf(null);
    let k = 0;
    const slot = i => {
      const chip = v.slots[i], wrong = v.status === 'wrong' && chip !== idea.build.answer[i];
      const box = el('button', { type: 'button', className: `slot${wrong ? ' wrong' : i === cur ? ' cur' : ''}`, textContent: chip || '', disabled: solved });
      box.setAttribute('aria-label', `Box ${i + 1} / Katak ${i + 1}: ${chip || "empty / bo'sh"}${wrong ? ' ✗' : ''}`);
      box.dataset.f = `s${i}`;
      box.onclick = act(() => lesson.empty(i));
      return box;
    };
    const rows = idea.build.lines.map(line => el('span', { className: 'ln' }, ...line.map(part => part === null ? slot(k++) : part)));
    const unused = idea.build.chips.slice();
    for (const chip of v.slots) if (chip !== null) unused.splice(unused.indexOf(chip), 1);
    return [win(...rows), el('div', { className: 'chips' }, ...unused.map((chip, j) => {
      const piece = el('button', { type: 'button', textContent: chip, disabled: solved || cur < 0 });
      piece.dataset.f = `p${j}`;
      piece.onclick = act(() => lesson.place(chip));
      return piece;
    })), note(UI.pieces)];
  };

  const watch = idea => {
    const steps = traces[idea.id];
    const ended = () => {
      lesson.watched();
      if (!screen.view) return; // still being made
      const inside = screen.view.contains(document.activeElement);
      render();
      if (!inside) return;
      go.focus(); // the Step button has just turned off
      settled = Date.now() + SETTLE_MS; // a replayed run's Continue was already on: a second Enter is not for it
    };
    try { screen.view = steps && runView({ code: idea.guess.code, trace: { row: idea.watch.row } }, steps, ended); } catch { screen.view = null; }
    if (screen.view) return [el('div', { className: 'art' }, screen.view)];
    lesson.watched(); // nobody is stuck on a run that cannot be drawn
    return [win(idea.guess.code), note(UI.noRun)];
  };

  const write = idea => {
    const area = el('textarea', { className: 'code', rows: idea.write.start.split('\n').length + 2, maxLength: 5000, spellcheck: false });
    for (const a of ['autocapitalize', 'autocorrect']) area.setAttribute(a, 'off');
    area.value = typed[idea.id] ?? idea.write.start;
    const out = el('pre', { className: 'out' });
    out.setAttribute('role', 'status');
    area.addEventListener('input', () => {
      typed[idea.id] = area.value;
      screen.edited = true;
      screen.judged = null; // the same text typed back is judged again
      if (lesson.view().status === 'wrong') retry();
      render();
    });
    // Enter keeps the indentation; Tab stays free for keyboard navigation.
    area.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || area.readOnly) return; // setRangeText would change a read-only box
      e.preventDefault();
      const line = area.value.slice(0, area.selectionStart).split('\n').pop();
      area.setRangeText('\n' + indentAfter(line), area.selectionStart, area.selectionEnd, 'end');
      area.dispatchEvent(new Event('input'));
    });
    const keys = el('div', { className: 'keys' }, ...CODE_KEYS.map(text => {
      const indent = !text.trim();
      const key = el('button', { type: 'button', textContent: indent ? '⇥' : text });
      if (indent) key.setAttribute('aria-label', 'indent / chekinish');
      key.onmousedown = e => e.preventDefault(); // the box keeps the focus, so the phone keyboard stays open
      key.onclick = () => {
        area.focus();
        if (!area.readOnly && typeKey(area, text)) area.dispatchEvent(new Event('input'));
      };
      return key;
    }));
    Object.assign(screen, { area, out });
    return [el('label', {}, tx(el('span'), UI.code), area), keys, tx(el('span', { className: 'note' }), UI.output), out];
  };

  const run = async () => {
    const s = screen, source = s.area.value, from = lesson.view().token;
    // The same code again keeps its verdict and is not another wrong try.
    const fresh = source !== s.judged;
    if (fresh) retry();
    s.running = true;
    tx(s.out, UI.running);
    render();
    const result = runner.output(source);
    // runCode words the result as the practice page does; it is handed the run already started.
    const shown = await runCode(NO_DATA, source, { output: () => result });
    let printed = null, timedOut = false;
    try {
      const { error, output } = await result;
      s.noPython = false;
      printed = error ? null : output;
      timedOut = error === 'Timeout';
    } catch { s.noPython = true; }
    s.running = false;
    if (s !== screen) return; // another screen now
    if (s.area.value !== source) { // edited meanwhile: the result is not about this code
      s.out.textContent = '';
      return render();
    }
    tx(s.out, shown);
    if (!s.noPython && fresh) {
      lesson.ran(from, printed);
      if (!timedOut) s.judged = source; // a slow run may be quick enough next time
    }
    s.edited = false; // a passed screen offers Continue again until the next edit
    render();
    reveal(s.out);
  };

  const body = v => {
    const { idea, kind } = v;
    if (v.done) return [el('div', { className: 'idea' }, tx(el('p'), data.can))];
    if (kind === 'guess') return [win(idea.guess.code), ...cards(v, UI.pickOutput, true, idea.guess.choices), note(UI.notScored)];
    if (kind === 'watch') return watch(idea);
    if (kind === 'learn') return [win(idea.guess.code), el('div', { className: 'idea' }, ...idea.learn.map(t => tx(el('p'), t))),
      ...(v.guessed === null ? [] : [note(v.guessed ? UI.guessRight : UI.guessOther)])];
    if (kind === 'tap') return [win(idea.tap.code), ...cards(v, UI.pickAnswer, false, idea.tap.choices)];
    if (kind === 'build') return build(v, idea);
    return write(idea);
  };
  const title = v => v.done ? data.title : { guess: UI.guessTitle, watch: UI.watchTitle, learn: UI.learnTitle,
    tap: v.idea.tap.question, build: v.idea.build.prompt, write: v.idea.write.prompt }[v.kind];

  // The main button's text and action, and whether it can be pressed.
  const mainButton = v => {
    const next = () => lesson.next();
    if (v.done) return [UI.practise, () => { location.href = `lesson.html?q=${id}`; }, true];
    if (v.kind === 'guess') return [UI.lets, next, v.canNext];
    if (v.kind === 'watch') return [UI.next, next, v.canNext];
    if (v.kind === 'learn') return [UI.got, next, true];
    if (v.status === 'right' || v.status === 'shown') return [UI.next, next, true];
    // A passed screen whose code was edited can be run again; unedited or skipped it moves on.
    if (v.kind === 'write') return v.canNext && (screen.skipped || !(v.passed && screen.edited)) ? [UI.next, next, true] : [UI.run, run, true];
    if (v.status === 'wrong') return [UI.again, retry, true];
    return v.canCheck || !v.canNext ? [UI.check, () => lesson.check(), v.canCheck] : [UI.next, next, true];
  };

  function paintPanel(v) {
    const [label, does, can] = mainButton(v);
    tx(go, label);
    go.disabled = !can;
    // While a run is pending Run only looks off: a disabled button would take the keyboard focus with it.
    if (screen.running) go.setAttribute('aria-disabled', 'true');
    else go.removeAttribute('aria-disabled');
    action = does;
    const key = `${v.token} ${label.en} ${can}`; // turning on counts as a change: Continue after the last Step
    if (key !== goKey) { goKey = key; settled = Date.now() + SETTLE_MS; }

    const judged = v.kind === 'tap' || v.kind === 'build' || v.kind === 'write';
    const result = judged && (v.status === 'right' || v.status === 'wrong') ? v.status : null;
    if (!result) screen.why = false; // a new pick or an emptied box reopens the screen: the next verdict starts closed
    const explained = judged && (v.status === 'shown' || (result && screen.why));
    panel.className = `panel ${result || ''}`;
    // A revealed choice or box is marked by colour, so the answer is also said in words.
    let verdict = result && UI[result];
    if (v.status === 'shown' && v.kind !== 'write') {
      const answer = v.kind === 'tap' ? 'ABC'[v.idea.tap.answer] : v.idea.build.answer.join(' · ');
      verdict = T(`Answer: ${answer}`, `Javob: ${answer}`);
    }
    fill(fb, ...(verdict ? [tx(el('strong'), verdict)] : []), ...(explained ? [tx(el('span'), v.idea[v.kind].why)] : []));
    why.hidden = !result || screen.why;
    show.hidden = !judged || v.wrong < 2 || v.status === 'right' || v.status === 'shown';
    skip.hidden = !(v.kind === 'write' && screen.noPython && !v.canNext);
    all.hidden = !v.done;
    back.disabled = !v.canBack;
    if (screen.area) screen.area.readOnly = v.status === 'right' || v.status === 'shown';
  }

  function render() {
    const v = lesson.view(), held = document.activeElement, heldKey = held?.dataset?.f;
    const entered = v.token !== token, first = token === null;
    if (entered) {
      if (!isMe()) return;
      // A failed save changes nothing else: a browser that cannot save still lets the student learn.
      if (!first) saveLearn(id, mergeProgress(loadLearn(id), lesson.progress(), v.total));
      token = v.token;
      screen = {};
    }
    segments.forEach((s, i) => { s.className = `${i && i % 6 === 0 ? 'gap ' : ''}${i < v.index ? 'on' : i === v.index ? 'now' : ''}`; });
    const n = Math.floor(v.index / 6) + 1, named = v.kind && v.kind !== 'guess';
    tx($('crumb'), v.done ? T(`Lesson ${no}: ${data.title.en}`, `${no}-dars: ${data.title.uz}`)
      : T(`Lesson ${no}: ${data.title.en} · Idea ${n}${named ? `: ${v.idea.title.en}` : ''}`,
        `${no}-dars: ${data.title.uz} · ${n}-g'oya${named ? `: ${v.idea.title.uz}` : ''}`));
    // The write and watch screens are drawn once: drawing again would take the focus from the code box or the Step button.
    let heading = $('app').querySelector('h1');
    if (entered || v.kind === 'guess' || v.kind === 'tap' || v.kind === 'build') {
      const kind = v.done ? UI.done : T(`${v.index % 6 + 1} · ${UI[v.kind].en}`, `${v.index % 6 + 1} · ${UI[v.kind].uz}`);
      heading = tx(el('h1', { tabIndex: -1 }), title(v));
      fill($('app'), tx(el('p', { className: 'kind' }), kind), heading, ...body(v));
    }
    paintPanel(lesson.view()); // body() may have changed the screen (watched)

    const usable = b => b && b.isConnected && !b.disabled && b.getClientRects().length > 0;
    if (entered && !first) scrollTo(0, 0);
    if (heldKey && !entered) { // the same card, box or piece, or the one now in its place
      const kin = Array.from($('app').querySelectorAll(`[data-f^="${heldKey[0]}"]`)).filter(usable);
      const same = kin[Math.min(Number(heldKey.slice(1)), kin.length - 1)];
      if (same) return same.focus();
    }
    // A button that hid, turned off or was drawn again would leave the keyboard focus on the page itself.
    if (held && held !== document.body && !usable(held)) {
      const inMain = Array.from($('app').querySelectorAll('button')).find(usable);
      (usable(go) ? go : !entered && inMain || (!entered && usable(back) ? back : heading)).focus();
    }
  }

  go.onclick = () => {
    if (Date.now() < settled || go.disabled || screen.running) return;
    action();
    render();
  };
  // A held key repeats: only the first press counts.
  go.addEventListener('keydown', e => { if (e.repeat) e.preventDefault(); });
  back.onclick = act(() => lesson.back());
  why.onclick = act(() => { screen.why = true; });
  show.onclick = act(() => {
    lesson.reveal();
    const { kind, status, idea } = lesson.view();
    if (kind !== 'write' || status !== 'shown') return;
    screen.area.value = typed[idea.id] = idea.write.solution;
    screen.out.textContent = ''; // the old output is not the solution's
  });
  skip.onclick = act(() => { lesson.skip(); screen.skipped = true; });
  all.onclick = () => { location.href = './'; };

  render();
  addEventListener('pageshow', e => { if (e.persisted) isMe(); });
  addEventListener('storage', e => { if (e.key === 'pz:student') isMe(); });
}
