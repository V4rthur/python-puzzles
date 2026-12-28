// A learning lesson, one screen at a time (rules in learn-model.js). Progress stays on this device; the teacher gets only how many ideas are finished (learn-report.js).
import { LESSONS, LEARN } from './lessons.js';
import { createLesson, mergeProgress } from './learn-model.js';
import { createRunner, runCode } from './checker.js';
import { getReady, showWait } from './loading.js';
import { TRACES } from './traces.js';
import { runView } from './run-view.js';
import { codeBox, colored } from './highlight.js';
import { showStop } from './errors.js';
import { playRun } from './play-run.js';
import { storage, getStudent, loadLearn, saveLearn } from './store.js';
import { submit } from './api.js';
import { createQueue } from './queue.js';
import { ideasDone, rowOf } from './learn-report.js';
import { T, el, tx, fill, indentAfter, CODE_KEYS, typeKey, learnKey, makeId, configured } from './ui.js';

const UI = {
  guess: T('Guess', 'Taxmin qiling'), watch: T('Watch', 'Kuzating'), learn: T('Learn', "O'rganing"),
  tap: T('Tap', 'Tanlang'), build: T('Build', "Yig'ing"), order: T('Order', 'Tartiblang'), write: T('Write', 'Yozing'), done: T('Done', 'Tayyor'),
  guessTitle: T('What do you think this prints?', 'Sizningcha, bu nimani chiqaradi?'),
  watchTitle: T('Step through it.', "Qadamma-qadam ko'ring."),
  learnTitle: T('What happened', "Nima bo'ldi"),
  pickOutput: T('Pick one output', 'Bitta natijani tanlang'), pickAnswer: T('Pick one answer', 'Bitta javobni tanlang'),
  seen: T('Your teacher sees how far you got.', "O'qituvchingiz qayergacha yetganingizni ko'radi."),
  notScored: T('A guess is not scored.', 'Taxmin baholanmaydi.'),
  guessRight: T('Your guess was right.', "Taxminingiz to'g'ri chiqdi."),
  guessOther: T('Your guess was different. Now you know why.', 'Taxminingiz boshqacha edi. Endi sababini bilasiz.'),
  pieces: T('Tap a piece to place it. Tap a box to empty it.', "Joylash uchun bo'lakni bosing. Bo'shatish uchun katakni bosing."),
  orderPieces: T('Tap a line to put it in the next place. Tap a placed line to take it back.', "Qatorni keyingi joyga qo'yish uchun bosing. Qo'yilgan qatorni qaytarish uchun uni bosing."),
  inOrder: T('Answer: the lines are in order now', 'Javob: qatorlar endi tartibda'),
  noRun: T('This run cannot be shown here. Press Continue.', "Bu ishlashni bu yerda ko'rsatib bo'lmaydi. Davom etish tugmasini bosing."),
  code: T('Your code', 'Kodingiz'), output: T('Output', 'Natija'),
  running: T('Running…', 'Ishlamoqda…'),
  lets: T("Let's see", "Ko'ramiz"), next: T('Continue', 'Davom etish'), got: T('Got it', 'Tushundim'),
  check: T('Check', 'Tekshirish'), again: T('Try again', 'Qayta urinish'), run: T('Run', 'Ishga tushirish'),
  why: T('Why?', 'Nega?'), back: T('Previous', 'Oldingi'), show: T('Show answer', "Javobni ko'rsatish"),
  skip: T('Skip', "O'tkazib yuborish"), practise: T('Practise now', 'Mashq qilish'), all: T('All lessons', 'Barcha darslar'),
  right: T('✓ Correct', "✓ To'g'ri"), wrong: T('Not quite', 'Hali emas'),
  busy: T('Running…', 'Ishlamoqda…'), over: T('↺ Start over', '↺ Boshidan'),
  tooLong: T('It ran too long.', 'Kod juda uzoq ishladi.'),
  noLoad: T('This lesson could not load. Check the internet connection and reload the page.',
    'Dars yuklanmadi. Internetni tekshirib, sahifani qayta yuklang.'),
};
// runCode wants a data set to put before the code; a learning program has none.
const NO_DATA = { data: [{ before: '' }] };
// Presses on the main button this soon after it changes are taps meant for the button before.
const SETTLE_MS = 400;
const SLIDE_MS = 400; // each half of the move to the next screen, as in style.css
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(done => { if (still.matches) done(); else setTimeout(done, ms); });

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

// A queue of its own: a refused row must not make other pages say that answers were not accepted.
// `true` lets the browser finish a row when the student leaves the page at once.
const queue = createQueue(storage, configured ? row => submit(row, true) : () => Promise.reject(new Error('not configured')), 'pz:learn:');
addEventListener('online', () => queue.flush());
queue.flush();

async function start() {
  // Every build filling's recorded run; without it Check judges at once.
  const runsLoad = import(`../learn/runs-${id}.js`).then(m => m.default, () => null);
  // Every ordering's recorded runs; without them only the intended order is right.
  const ordersLoad = import(`../learn/orders-${id}.js`).then(m => m.default, () => ({}));
  let data;
  try { data = (await import(`../learn/${id}.js`)).default; } catch { return void tx($('app'), UI.noLoad); }
  const runs = await runsLoad, orders = await ordersLoad;
  const lesson = createLesson(data, loadLearn(id), orders), runner = createRunner();
  const starts = new Set(lesson.starts);
  const traces = TRACES[`learn/${id}`] || {}, { number } = LESSONS.find(l => l.quiz === id),
    name = number ? T(`Lesson ${number}: ${data.title.en}`, `${number}-dars: ${data.title.uz}`) : data.title;
  document.title = data.title.en;
  $('who').textContent = student.name;
  document.querySelector('.prefs .lang').before($('who')); // into the top bar

  const button = (text, className = '') => tx(el('button', { type: 'button', className }), text);
  const go = button(UI.next, 'go'), back = button(UI.back), why = button(UI.why), show = button(UI.show);
  const skip = button(UI.skip), all = button(UI.all);
  const fb = el('div', { className: 'fb' });
  fb.setAttribute('role', 'status');
  const panel = el('div', { className: 'panel' }, fb, el('div', { className: 'row' }, back, why, show, skip, go, all));
  panel.setAttribute('data-ink-live', ''); // stays above the theme animation's snapshot
  // A run's finished output, said once; the output panel itself is not live.
  const said = el('p', { className: 'vh' });
  said.setAttribute('role', 'status');
  document.body.append(panel, said);

  const total = lesson.view().total;
  const segments = Array.from({ length: total }, (_, i) => el('i', { className: i && starts.has(i) ? 'gap' : '' }));
  $('bar').append(...segments);

  const typed = {}; // each write screen's code, kept only while the page is open
  let screen = {}, token = null, goKey = '', settled = 0, moving = null, action = () => {};
  const next = () => lesson.next();
  const reveal = node => { if (innerWidth < 900) node.scrollIntoView({ block: 'center' }); };
  const act = change => () => { change(); render(); };
  // Back to answering: no verdict and no explanation left over from the last try.
  const retry = () => { lesson.retry(); screen.why = false; };
  const win = (...code) => el('div', { className: 'win' }, el('pre', {}, ...code));
  const shownCode = code => win(...colored(code));
  const note = text => tx(el('p', { className: 'note' }), text);
  // A key's name on the thing it presses; CSS shows it only where there is a mouse or trackpad.
  const keyName = text => {
    const label = el('kbd', { textContent: text });
    label.setAttribute('aria-hidden', 'true');
    return label;
  };

  // Lettered answer cards: outputs side by side, sentences stacked.
  const cards = (v, label, cols, texts) => {
    const solved = v.status === 'right' || v.status === 'shown';
    return [tx(el('p', { className: 'pick' }), label), el('div', { className: cols ? 'choices cols' : 'choices' }, ...texts.map((text, i) => {
      const mark = v.picked !== i ? '' : v.status === 'wrong' ? 'wrong' : 'picked';
      const card = el('button', { type: 'button', className: `choice ${mark}`, disabled: solved },
        el('b', { textContent: 'ABC'[i] }), typeof text === 'string' ? el('span', { textContent: text }) : tx(el('span'), text), keyName(String(i + 1)));
      card.setAttribute('aria-keyshortcuts', `${i + 1} ${'ABC'[i]}`);
      card.dataset.f = `c${i}`;
      card.setAttribute('aria-pressed', String(v.picked === i));
      card.onclick = act(() => lesson.pick(i));
      return card;
    }))];
  };

  // A run's printed lines, then its error; a run stopped for going on too long says so in the chosen language.
  const printed = ({ out, error }) => {
    const text = out.replace(/\n$/, '');
    return error ? [text, text ? '\n' : '', error === 'TooLong' ? tx(el('span'), UI.tooLong) : error] : [text];
  };
  const NOTHING = T('(nothing)', '(hech narsa)');
  const announce = ({ out, error }) => {
    const words = lang => [out.replace(/\n$/, ''), error === 'TooLong' ? UI.tooLong[lang] : error].filter(Boolean).join('\n') || NOTHING[lang];
    tx(said, T(`Output: ${words('en')}`, `Natija: ${words('uz')}`));
  };
  // The output and the arrow in sight above the bottom panel, which covers the lower part of a phone screen.
  const fit = () => {
    const box = $('app').querySelector('.runbox');
    if (!box) return;
    const r = box.getBoundingClientRect(), room = panel.getBoundingClientRect().top;
    if (r.top < 0 || r.bottom > room) scrollBy(0, r.top < 0 ? r.top - 8 : Math.min(r.top - 8, r.bottom - room + 8));
  };

  const build = (v, idea) => {
    const s = screen, solved = v.status === 'right' || v.status === 'shown', cur = v.slots.indexOf(null);
    const locked = solved || s.running;
    if (v.status === 'open' && !s.running) { // a changed box, Try again or Start over closes the panel
      s.ran = null;
      said.textContent = '';
    }
    const anim = s.anim || ''; // plays once: drawing again must not replay it
    s.anim = '';
    let k = 0;
    const slot = i => {
      const chip = v.slots[i], wrong = v.status === 'wrong' && chip !== idea.build.answer[i];
      const box = el('button', { type: 'button', className: `slot${wrong ? ' wrong' : i === cur ? ' cur' : ''}`, textContent: chip || '', disabled: locked });
      box.setAttribute('aria-label', `Box ${i + 1} / Katak ${i + 1}: ${chip || "empty / bo'sh"}${wrong ? ' ✗' : ''}`);
      box.dataset.f = `s${i}`;
      box.onclick = act(() => lesson.empty(i));
      return box;
    };
    const rows = idea.build.lines.map((line, n) => el('span', { className: s.ran && s.ran.line === n ? `ln at${anim === 'step' ? ' step' : ''}` : 'ln' },
      ...colored(line.map(part => part === null ? '\0' : part).join(''), () => slot(k++))));
    const result = s.ran && (v.status === 'right' || v.status === 'wrong') ? ` ${v.status}` : '';
    const fresh = anim === 'verdict' ? ' fresh' : '';
    const output = el('div', { className: `output${s.ran ? ' open' : ''}${anim === 'open' ? ' opening' : ''}${result}${fresh}` },
      el('div', { className: 'head' }, tx(el('span'), UI.output), ...(s.running ? [tx(el('span', { className: 'busy' }), UI.busy)] : [])),
      // One span: the pre lays its child out at the bottom, as in the mockup.
      el('div', { className: 'shown' }, el('pre', {}, el('span', {}, ...(s.ran ? printed(s.ran) : [])))));
    const unused = idea.build.chips.slice();
    for (const chip of v.slots) if (chip !== null) unused.splice(unused.indexOf(chip), 1);
    const over = button(UI.over, 'over');
    over.disabled = locked || v.slots.every(chip => chip === null);
    over.onclick = act(() => v.slots.forEach((_, i) => lesson.empty(i)));
    return [el('div', { className: `runbox${result === ' right' ? ' glow' : ''}${fresh}` }, ...(runs || s.ran ? [output] : []), win(...rows)),
      el('div', { className: 'chips' }, ...unused.map((chip, j) => {
        const piece = el('button', { type: 'button', textContent: chip, disabled: locked || cur < 0 });
        piece.dataset.f = `p${j}`;
        // The key is seen going down before the piece lands; taps meanwhile are ignored.
        piece.onclick = () => {
          if (s.placing) return;
          s.placing = true;
          wait(150).then(() => {
            s.placing = false;
            if (s !== screen || moving) return;
            lesson.place(chip);
            render();
          });
        };
        return piece;
      }), over), note(UI.pieces)];
  };

  // On a small phone the lines still to place start under the bottom panel. After a tap the page moves up to show
  // them, never past the top of the code window. Not on arrival: the task above it has to be read first.
  const fitOrder = () => {
    const win = $('app').querySelector('.win.order');
    const last = $('app').querySelector('.pieces button:last-child') || win;
    const over = last.getBoundingClientRect().bottom + 8 - panel.getBoundingClientRect().top;
    if (over > 0) scrollBy(0, Math.min(over, win.getBoundingClientRect().top - 8));
  };
  // Lines of code to put in order: numbered places in a code window, and the lines still to place below it.
  const order = (v, idea) => {
    const locked = v.status === 'right' || v.status === 'shown', lines = idea.order.lines, cur = v.slots.indexOf(null);
    const rows = v.slots.map((line, i) => {
      const wrong = v.status === 'wrong' && line !== null && line !== i;
      const box = el('button', { type: 'button', className: `oslot${line === null ? ' empty' : ''}${wrong ? ' wrong' : ''}${i === cur ? ' cur' : ''}`, disabled: locked || line === null },
        el('b', { textContent: String(i + 1) }), // one item, or the flex row drops the spaces between the coloured words
        ...(line === null ? [] : [el('span', {}, ...colored(lines[line]))]));
      box.setAttribute('aria-label', `Line ${i + 1} / ${i + 1}-qator: ${line === null ? "empty / bo'sh" : lines[line].trim()}${wrong ? ' ✗' : ''}`);
      box.dataset.f = `o${i}`;
      box.onclick = act(() => lesson.empty(i));
      return box;
    });
    const pieces = idea.order.shuffle.filter(line => !v.slots.includes(line)).map((line, j) => {
      const piece = el('button', { type: 'button', disabled: locked || cur < 0 }, ...colored(lines[line]));
      piece.dataset.f = `q${j}`;
      piece.onclick = () => { lesson.place(line); render(); fitOrder(); };
      return piece;
    });
    return [el('div', { className: 'win order' }, ...rows),
      el('div', { className: 'pieces' }, ...pieces), note(UI.orderPieces)];
  };
  // "Lines 2 and 3 are in the wrong place", from the places that do not hold their intended line.
  const wrongPlaces = slots => {
    const n = slots.flatMap((line, i) => line === i ? [] : [i + 1]);
    return n.length === 1 ? T(`Line ${n[0]} is in the wrong place`, `${n[0]}-qator noto'g'ri joyda`)
      : T(`Lines ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]} are in the wrong place`, `${n.join(', ')}-qatorlar noto'g'ri joyda`);
  };

  const check = () => {
    const v = lesson.view(), s = screen;
    const run = runs && runs[v.idea.id] && runs[v.idea.id][JSON.stringify(v.slots)];
    if (!run) return lesson.check();
    Object.assign(s, { running: true, ran: { line: null, out: '', error: '' }, anim: 'open' });
    said.textContent = '';
    const shown = state => { s.ran = state; s.anim = 'step'; render(); fit(); };
    playRun(run, shown, wait, () => s === screen && isMe()).then(done => {
      if (!done) return; // another screen or another student: nothing arrives late
      Object.assign(s, { running: false, anim: 'verdict' });
      lesson.check();
      announce(s.ran);
      render();
      fit(); // the verdict made the bottom panel taller
    });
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
    return [shownCode(idea.guess.code), note(UI.noRun)];
  };

  const write = idea => {
    const area = el('textarea', { className: 'code', rows: idea.write.start.split('\n').length + 2, maxLength: 5000, spellcheck: false });
    for (const a of ['autocapitalize', 'autocorrect']) area.setAttribute(a, 'off');
    area.value = typed[idea.id] ?? idea.write.start;
    const out = el('pre', { className: 'out' }), stopped = el('div', { className: 'halt' }); // where Python stopped, in the output's place
    for (const node of [out, stopped]) node.setAttribute('role', 'status');
    area.addEventListener('input', () => {
      typed[idea.id] = area.value;
      screen.edited = true;
      screen.judged = null; // the same text typed back is judged again
      if (lesson.view().status === 'wrong') retry();
      render();
    });
    // Enter keeps the indentation.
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
    Object.assign(screen, { area, out, stopped });
    return [el('label', {}, tx(el('span'), UI.code), codeBox(area)), keys, tx(el('span', { className: 'note' }), UI.output), out, stopped];
  };

  const run = async () => {
    const s = screen, source = s.area.value, from = lesson.view().token;
    // The same code again keeps its verdict and is not another wrong try.
    const fresh = source !== s.judged;
    if (fresh) retry();
    s.running = true;
    showStop(s.stopped, s.area);
    s.out.hidden = false;
    showWait(s.out, runner, UI.running);
    render();
    // runCode words the result as the practice page does. The run is kept: its output is judged below.
    let result;
    const shown = await runCode(NO_DATA, source, { output: code => (result = runner.output(code)) });
    let printed = null, timedOut = false;
    try {
      const { error, output } = await result;
      s.noPython = false;
      printed = error ? null : output;
      timedOut = error === 'Timeout';
    } catch { s.noPython = true; }
    if (timedOut) getReady(runner, source); // the stopped program took Python with it
    s.running = false;
    if (s !== screen) return; // another screen now
    if (s.area.value !== source) { // edited meanwhile: the result is not about this code
      s.out.textContent = '';
      return render();
    }
    s.halted = Boolean(shown.stop); // still a try, so that the answer is offered, but the panel does not call it wrong
    tx(s.out, shown.stop ? T(shown.printed, shown.printed) : shown);
    s.out.hidden = Boolean(shown.stop && !shown.printed);
    if (shown.image) s.out.append(el('img', { src: `data:image/png;base64,${shown.image}`, alt: 'Your chart / Diagrammangiz', className: 'chart' }));
    if (!s.noPython && fresh) {
      lesson.ran(from, printed);
      if (!timedOut) s.judged = source; // a slow run may be quick enough next time
    }
    s.edited = false; // a passed screen offers Continue again until the next edit
    render();
    if (shown.stop) showStop(s.stopped, s.area, shown.stop);
    else reveal(s.out);
  };

  const body = v => {
    const { idea, kind } = v;
    if (v.done) return [el('div', { className: 'idea' }, tx(el('p'), data.can))];
    if (kind === 'guess') return [shownCode(idea.guess.code), ...cards(v, UI.pickOutput, true, idea.guess.choices), note(UI.notScored)];
    if (kind === 'watch') return watch(idea);
    if (kind === 'learn') return [shownCode(idea.guess.code), el('div', { className: 'idea' }, ...idea.learn.map(t => tx(el('p'), t))),
      ...(v.guessed === null ? [] : [note(v.guessed ? UI.guessRight : UI.guessOther)])];
    if (kind === 'tap') return [shownCode(idea.tap.code), ...cards(v, UI.pickAnswer, false, idea.tap.choices)];
    if (kind === 'build') return build(v, idea);
    if (kind === 'order') return order(v, idea);
    return write(idea);
  };
  const title = v => v.done ? data.title : { guess: UI.guessTitle, watch: UI.watchTitle, learn: UI.learnTitle,
    tap: v.idea.tap.question, build: v.idea.build.prompt, order: v.idea.order?.prompt, write: v.idea.write.prompt }[v.kind];

  // The main button's text and action, and whether it can be pressed.
  const mainButton = v => {
    if (v.done) return [UI.practise, () => { location.href = `lesson.html?q=${id}`; }, true];
    if (v.kind === 'guess') return [UI.lets, next, v.canNext];
    if (v.kind === 'watch') return [UI.next, next, v.canNext];
    if (v.kind === 'learn') return [UI.got, next, true];
    if (v.status === 'right' || v.status === 'shown') return [UI.next, next, true];
    // A passed screen whose code was edited can be run again; unedited or skipped it moves on.
    if (v.kind === 'write') return v.canNext && (screen.skipped || !(v.passed && screen.edited)) ? [UI.next, next, true] : [UI.run, run, true];
    if (v.status === 'wrong') return [UI.again, retry, true];
    return v.canCheck || !v.canNext ? [UI.check, v.kind === 'build' ? check : () => lesson.check(), v.canCheck] : [UI.next, next, true];
  };

  function paintPanel(v) {
    const [label, does, can] = mainButton(v);
    tx(go, label);
    go.append(keyName('Enter'));
    go.disabled = !can;
    // While a run is pending Run only looks off: a disabled button would take the keyboard focus with it.
    if (screen.running) go.setAttribute('aria-disabled', 'true');
    else go.removeAttribute('aria-disabled');
    action = does;
    const key = `${v.token} ${label.en} ${can}`; // turning on counts as a change: Continue after the last Step
    if (key !== goKey) { goKey = key; settled = Date.now() + SETTLE_MS; }

    const judged = v.kind === 'tap' || v.kind === 'build' || v.kind === 'order' || v.kind === 'write';
    const result = judged && !screen.halted && (v.status === 'right' || v.status === 'wrong') ? v.status : null;
    if (!result) screen.why = false; // a new pick or an emptied box reopens the screen: the next verdict starts closed
    const explained = judged && (v.status === 'shown' || (result && screen.why));
    // `rise` stays while a verdict is shown, so its animation plays only when the first one appears.
    panel.className = `panel ${result || ''}${result || (judged && v.status === 'shown') ? ' rise' : ''}`;
    // A revealed choice or box is marked by colour, so the answer is also said in words.
    let verdict = result && UI[result];
    if (v.status === 'shown' && v.kind === 'order') verdict = UI.inOrder;
    else if (v.status === 'shown' && v.kind !== 'write') {
      const answer = v.kind === 'tap' ? 'ABC'[v.idea.tap.answer] : v.idea.build.answer.join(' · ');
      verdict = T(`Answer: ${answer}`, `Javob: ${answer}`);
    }
    // After a wrong order the places to look at are named in words; the reason follows when it is asked for.
    const places = result === 'wrong' && v.kind === 'order' ? wrongPlaces(v.slots) : null;
    const reason = explained ? v.idea[v.kind].why : null;
    const text = places && reason ? T(`${places.en}\n${reason.en}`, `${places.uz}\n${reason.uz}`) : places || reason;
    fill(fb, ...(verdict ? [tx(el('strong'), verdict)] : []), ...(text ? [tx(el('span'), text)] : []));
    why.hidden = !result || screen.why;
    show.hidden = !judged || v.wrong < 2 || v.status === 'right' || v.status === 'shown' || Boolean(screen.running);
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
      if (!first) {
        const saved = loadLearn(id), progress = mergeProgress(saved, lesson.progress(), v.total), ideas = ideasDone(progress, lesson.starts);
        // `sent`: the number the teacher has, so each step forward goes once.
        if (saveLearn(id, { ...progress, sent: ideas }) && saved?.sent !== ideas) {
          queue.add(rowOf(id, { ideas, of: lesson.starts.length }, { id: makeId(), group: student.code, name: student.name }));
          queue.flush();
        }
      }
      token = v.token;
      screen = {};
      said.textContent = '';
      if (!v.done) getReady(runner, v.idea.write.solution); // each idea ends with a program to write
    }
    segments.forEach((s, i) => { s.className = `${i && starts.has(i) ? 'gap ' : ''}${i < v.index ? 'on' : i === v.index ? 'now' : ''}`; });
    const n = v.n, named = v.kind && v.kind !== 'guess';
    tx($('crumb'), v.done ? name
      : T(`${name.en} · Idea ${n}${named ? `: ${v.idea.title.en}` : ''}`,
        `${name.uz} · ${n}-g'oya${named ? `: ${v.idea.title.uz}` : ''}`));
    // The write and watch screens are drawn once: drawing again would take the focus from the code box or the Step button.
    let heading = $('app').querySelector('h1');
    if (entered || v.kind === 'guess' || v.kind === 'tap' || v.kind === 'build' || v.kind === 'order') {
      const kind = v.done ? UI.done : T(`${v.part} · ${UI[v.kind].en}`, `${v.part} · ${UI[v.kind].uz}`);
      heading = tx(el('h1', { tabIndex: -1 }), title(v));
      fill($('app'), tx(el('p', { className: 'kind' }), kind), heading, ...body(v), ...(v.index ? [] : [tx(el('p', { className: 'note' }), UI.seen)]));
      const shown = $('app').querySelector('.shown');
      if (shown) shown.scrollTop = shown.scrollHeight; // the newest printed line in sight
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

  // The old screen slides out, then the next fades in; it is drawn, and the page scrolled up, in between.
  const slide = async () => {
    const mine = moving = {};
    $('app').className = 'leave';
    await wait(SLIDE_MS);
    if (moving !== mine) return; // Previous was pressed
    next();
    render();
    $('app').className = 'appear';
    await wait(SLIDE_MS);
    if (moving !== mine) return;
    moving = null;
    $('app').className = '';
  };
  go.onclick = () => {
    if (Date.now() < settled || go.disabled || screen.running) return;
    if (action === next && !still.matches) return void slide();
    action();
    render();
  };
  // During the move every press on the screen and the panel is ignored, except Previous.
  const ignore = e => {
    if (!moving || e.target.closest('button') === back) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const node of [$('app'), panel]) node.addEventListener('click', ignore, true);
  // iPhones show a button held down only on pages that listen for touches.
  document.addEventListener('touchstart', () => {}, { passive: true });
  // A held key repeats: only the first press counts.
  go.addEventListener('keydown', e => { if (e.repeat) e.preventDefault(); });
  // Number and letter keys choose a card and Enter presses the main button, through the same clicks as a tap.
  document.addEventListener('keydown', e => {
    const meant = learnKey(e);
    if (meant === null) return;
    const pressed = meant === 'go' ? go : $('app').querySelectorAll('.choice')[meant];
    if (!pressed || pressed.disabled) return;
    e.preventDefault();
    pressed.click();
    // Choosing by key is not a tap that could have been meant for the button: "2, Enter" typed fast must check.
    if (meant !== 'go') settled = 0;
  });
  back.onclick = act(() => {
    moving = null;
    $('app').className = '';
    lesson.back();
  });
  why.onclick = act(() => { screen.why = true; });
  show.onclick = act(() => {
    lesson.reveal();
    const { kind, status, idea } = lesson.view();
    // The answer's output, without the run.
    if (kind === 'build' && status === 'shown') {
      screen.ran = { line: null, out: idea.build.output, error: '' };
      said.textContent = ''; // the last run's output, no longer on screen
    }
    if (kind !== 'write' || status !== 'shown') return;
    screen.area.value = typed[idea.id] = idea.write.solution;
    showStop(screen.stopped, screen.area); // repaints the box without `input`, which would count as the student's own edit
    screen.out.hidden = false;
    screen.out.textContent = ''; // the old output is not the solution's
  });
  skip.onclick = act(() => { lesson.skip(); screen.skipped = true; });
  all.onclick = () => { location.href = './#class'; };

  render();
  addEventListener('pageshow', e => { if (e.persisted) isMe(); });
  addEventListener('storage', e => { if (e.key === 'pz:student') isMe(); });
}
