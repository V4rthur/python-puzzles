import { LESSONS, loadQuizzes } from './lessons.js';
import { isFilled, pointsOf, levelState, summarize, autoMax, earned, nextRun, firstTries } from './core.js';
import { tower, EXPLAIN } from './figures.js';
import { createRunner, checkPart, runCode } from './checker.js';
import { TRACES } from './traces.js';
import IDEAS from '../concepts/python.js';
import { fixCard } from './fix-view.js';
import { ideaFor } from './twins.js';
import { runView } from './run-view.js';
import { colored } from './highlight.js';
import { storage, getStudent, load, save, progressRows, continueTarget, loadRun, retryUrl, loadSeen, saveSeen } from './store.js';
import { T, el, tx, tabLabel, indentAfter, makeId, startSync, startChecks, tooLong, heading, panelState, panelText, towersBuilt, fill, CODE_KEYS, typeKey } from './ui.js';

const UI = {
  predict: T('Output', 'Natija'), written: T('Your answer', 'Javobingiz'), code: T('Your code', 'Kodingiz'),
  check: T('Check', 'Tekshirish'), // the quiz intros name this button
  next: T('Next', 'Keyingisi'), finish: T('See my tower', "Minoramni ko'rish"), why: T('Why?', 'Nega?'),
  watch: T('See it run', "Ishlashini ko'ring"),
  again: T('Try again', 'Qayta urinish'), more: T('Show hint', "Maslahatni ko'rsatish"),
  complete: T('Tower complete', 'Minora tayyor'), missing: T('The faint blocks are still missing.', 'Xira bloklar hali yetishmayapti.'),
  all: T('Every block is in place.', 'Hamma bloklar joyida.'), back: T('Back to lessons', 'Darslarga qaytish'),
  lessons: T('All lessons', 'Barcha darslar'), mend: T('Try the missing ones', 'Qolganlarini bajarish'),
  practise: T('To practise', 'Mashq qilish uchun'), tryIt: T('Try', 'Bajarish'),
  legend: T('✓ first try · ↻ after another try · ✗ not yet', "✓ birinchi urinishda · ↻ boshqa urinishdan keyin · ✗ hali emas"),
  retry: T('Retry', 'Takrorlash'), result: T('See result', "Natijani ko'rish"),
  rest: T('The rest stay on your retry list.', "Qolganlari takrorlash ro'yxatida qoladi."),
  run: T('Run', 'Ishga tushirish'),
  running: T('Running… Python takes a few seconds to load the first time.', 'Ishlamoqda… Birinchi marta Python yuklanishi bir necha soniya oladi.'),
  checking: T('Checking… Code needs Python, which takes a few seconds to load the first time.',
    'Tekshirilmoqda… Kod uchun Python kerak, birinchi marta yuklanishi bir necha soniya oladi.'),
  empty: T('Write an answer first', 'Avval javob yozing'),
  tooLong: T('Your answer is too long, so nothing was sent. Shorten it and check again.',
    "Javobingiz juda uzun, shuning uchun hech narsa yuborilmadi. Uni qisqartirib, qayta tekshiring."),
  keepOpen: T('Your answers are not saved in this browser. Keep this page open until it says Sent.',
    "Javoblaringiz bu brauzerda saqlanmadi. \"Yuborildi\" yozuvi chiqmaguncha sahifani yopmang."),
  noSave: T('Your typing cannot be saved in this browser.', "Yozganlaringizni bu brauzerda saqlab bo'lmayapti."),
  noLoad: T('This lesson could not load. Check the internet connection and reload the page.',
    "Dars yuklanmadi. Internetni tekshirib, sahifani qayta yuklang."),
};
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search), id = params.get('q');
const student = getStudent();
const home = () => location.replace('./');

// Only ids from the lesson list are loaded.
if (!student || !LESSONS.some(l => l.quiz && l.quiz === id)) home();
else start();

// False (and back to the home page) once someone else is signed in, so work is never saved under the wrong name.
function isMe() {
  const now = getStudent();
  if (now?.code === student.code && now.name === student.name) return true;
  home();
  return false;
}

async function start() {
  const sync = startSync($('status'), storage);
  let quiz;
  try { quiz = (await import(`../quizzes/${id}.js`)).default; } catch { return void tx($('app'), UI.noLoad); }
  const runner = createRunner(), saved = load(id).answers, checks = [];
  // A lesson that names its ideas explains each result in the panel.
  const tagged = quiz.parts.some(p => p.items.some(q => q.concepts));
  // First-try answers right in a row, for as long as the page is open. `sent` also covers a browser that cannot save.
  const sent = [];
  let streak = [];
  const CHEER = 3;
  // After a miss in a tagged lesson: which ideas already showed their card, and wrong similar questions in a row.
  const sendCheck = startChecks(storage), carded = new Set(), wrongs = new Map();
  const keep = change => {
    const data = load(id);
    change(data);
    $('notice').textContent = '';
    if (!save(id, data)) tx($('notice'), UI.noSave);
  };

  document.title = quiz.title.en;
  $('who').textContent = `${student.name} · ${student.code}`;
  const steps = el('nav', { className: 'steps' });
  steps.setAttribute('aria-label', 'Questions / Savollar');
  $('steps-bar').append(steps);
  const intro = tx(el('p', { className: 'intro' }), quiz.intro);
  const crumb = el('h1', { className: 'crumb' });
  $('app').append(crumb, intro);

  const questions = quiz.parts.flatMap(part => part.items.map(q => ({ part, q })));
  const scored = questions.filter(({ part, q }) => part.id !== 'warmup' && q.type !== 'written' && pointsOf(q) > 0);
  const built = () => earned(quiz, load(id).subs);
  // A retry run walks through missed questions, which may be in several lessons.
  const queue = params.has('retry') ? loadRun() : [];
  const here = queue.filter(i => i.quiz === id && questions.some(({ q }) => q.id === i.qid));
  const retrying = here.length > 0;
  const place = qid => queue.findIndex(i => i.quiz === id && i.qid === qid);
  $('steps-bar').hidden = retrying;

  const panels = questions.map(({ part, q }, index) => {
    const step = el('button', { type: 'button' });
    const name = tabLabel(part.title);
    step.setAttribute('aria-label', `${name.en} / ${name.uz}: ${part.items.indexOf(q) + 1}`);
    if (index && questions[index - 1].part !== part) step.className = 'gap';
    step.onclick = () => { location.hash = q.id; };
    steps.append(step);

    const task = el('div', { className: 'task' }, tx(el('h2'), heading(q.type))), art = el('div', { className: 'art' });
    const section = el('section', { className: 'stage' }, task, art);
    if (q.prompt) task.append(tx(el('p', { className: 'prompt' }), q.prompt));
    // The same code window as on the learn screens.
    if (q.code) task.append(el('div', { className: 'win' }, el('div', { className: 'file', textContent: 'main.py' }), el('pre', {}, ...colored(q.code))));
    const prose = q.type === 'written';
    // No id: the address holds #<question>, and the browser would scroll to a field with that id.
    const field = q.type === 'predict'
      ? el('input', { name: q.id, className: 'code', maxLength: 200, autocomplete: 'off' })
      : el('textarea', { name: q.id, className: prose ? '' : 'code', rows: prose ? 4 : 9, maxLength: 5000 });
    field.spellcheck = prose;
    // Phone keyboards must not capitalise or "correct" code.
    if (!prose) for (const a of ['autocapitalize', 'autocorrect']) field.setAttribute(a, 'off');
    field.value = saved[q.id] ?? q.start ?? '';
    const feedback = el('p', { className: 'fb' });
    feedback.setAttribute('role', 'status');
    task.append(el('label', {}, tx(el('span'), UI[q.type]), field));

    const row = el('div', { className: 'row' });
    // The feedback line and the buttons: tinted after a result, stuck to the bottom of a phone screen.
    const box = el('div', { className: 'panel' }, feedback, row);
    box.setAttribute('data-ink-live', ''); // stays above the theme animation's snapshot
    const again = tx(el('button', { type: 'button', hidden: true }), UI.again);
    const more = tx(el('button', { type: 'button', hidden: true }), UI.more);
    let run;
    const check = tx(el('button', { type: 'button', className: 'go check' }), UI.check);
    const why = tx(el('button', { type: 'button', hidden: true }), UI.why);
    const trace = q.trace && TRACES[quiz.id]?.[q.id];
    const watch = tx(el('button', { type: 'button', hidden: true }), UI.watch);
    let pending; // the picture that follows a correct answer
    const next = tx(el('button', { type: 'button', className: 'next' }), index === questions.length - 1 ? UI.finish : UI.next);
    next.onclick = () => {
      if (!retrying) return void (location.hash = questions[index + 1]?.q.id ?? 'done');
      const item = queue[place(q.id) + 1];
      if (!item) location.hash = 'retried';
      else if (item.quiz === id) location.hash = item.qid;
      else location.href = retryUrl(item);
    };
    checks.push(check);
    // The one green button: Check while answering, then Next or Try again.
    const main = button => [check, next, again].forEach(b => b.classList.toggle('go', b === button));
    // Back to answering: no result, Check and Run in their places.
    const close = () => {
      box.className = 'panel';
      feedback.textContent = '';
      again.hidden = more.hidden = true;
      check.hidden = false;
      if (run) run.hidden = false;
      row.insertBefore(next, why);
      main(check);
    };
    const solved = () => { close(); main(next); };
    const openResult = (state, message, cheer) => {
      const { title, body } = panelText(q, state, message, tagged);
      const done = state === 'right' || state === 'saved';
      box.className = `panel ${state}${tagged ? ' explains' : ''}`;
      feedback.textContent = '';
      if (title) feedback.append(tx(el('strong', { className: done ? 'ok' : 'no' }), title));
      if (title && cheer) feedback.lastChild.append(tx(el('span', { className: 'in-row' }), T(`${cheer} in a row`, `Ketma-ket ${cheer} ta`)));
      if (body) feedback.append(tx(el('span'), body));
      check.hidden = true;
      if (run) run.hidden = true;
      again.hidden = done;
      more.hidden = state !== 'wrong' || hints.every(h => h.open);
      main(done ? next : again);
      // After a wrong answer Next comes last, as a quiet link: trying again and the help come first.
      if (state === 'wrong') row.append(next);
      else row.insertBefore(next, why);
    };
    // On a phone the sticky buttons and the screen edge can hide what just changed.
    // Text goes to the centre: before Safari 14.1 'nearest' leaves it behind the sticky buttons.
    const reveal = (node, block = 'center') => { if (innerWidth < 900) node.scrollIntoView({ block }); };

    const panel = { part, q, step, section, art, box, next, solved, revealed: false };
    const explain = () => {
      panel.revealed = true;
      why.hidden = true;
      watch.hidden = !trace;
      fill(art, EXPLAIN[q.show](), ...(tagged ? [] : [tx(el('p'), q.why)])); // tagged: the panel already says why
      reveal(art, 'nearest');
    };
    why.onclick = explain;
    watch.onclick = () => {
      clearTimeout(pending);
      panel.revealed = true;
      watch.hidden = true;
      why.hidden = !q.show;
      const view = runView(q, trace);
      fill(art, view);
      view.querySelector('button.go').focus(); // the pressed button is gone
      reveal(art, 'start');
    };

    field.addEventListener('input', () => {
      if (!isMe()) return;
      keep(data => { data.answers[q.id] = field.value; });
      close();
    });
    again.onclick = () => { close(); field.focus(); reveal(field, 'nearest'); };
    // Enter keeps the indentation in code boxes; Tab stays free for keyboard navigation. In a one-line answer it checks.
    field.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || prose) return;
      e.preventDefault();
      if (q.type === 'predict') return void (check.hidden || check.click());
      const line = field.value.slice(0, field.selectionStart).split('\n').pop();
      field.setRangeText('\n' + indentAfter(line), field.selectionStart, field.selectionEnd, 'end');
      field.dispatchEvent(new Event('input'));
    });

    if (q.type === 'code') {
      const out = el('pre', { className: 'out', hidden: true });
      out.setAttribute('role', 'status');
      run = tx(el('button', { type: 'button', className: 'run' }), UI.run);
      checks.push(run);
      run.onclick = async () => {
        const source = field.value;
        out.hidden = false;
        if (!source.trim()) return void reveal(tx(out, UI.empty));
        checks.forEach(b => { b.disabled = true; });
        tx(out, UI.running);
        try {
          const shown = await runCode(q, source, runner);
          tx(out, shown);
          if (shown.image) out.append(el('img', { src: `data:image/png;base64,${shown.image}`, alt: 'Your chart / Diagrammangiz', className: 'chart' }));
          reveal(out);
        } finally { checks.forEach(b => { b.disabled = false; }); }
      };
      field.addEventListener('input', () => { out.hidden = true; });
      const keys = el('div', { className: 'keys' }, ...CODE_KEYS.map(text => {
        const indent = !text.trim();
        const key = el('button', { type: 'button', textContent: indent ? '⇥' : text });
        if (indent) key.setAttribute('aria-label', 'indent / chekinish');
        key.onmousedown = e => e.preventDefault(); // the field keeps the focus, so the phone keyboard stays open
        key.onclick = () => {
          field.focus();
          if (typeKey(field, text)) field.dispatchEvent(new Event('input'));
        };
        return key;
      }));
      task.append(keys, out); // outside the label, which would pass taps on to the field
    }
    // One fixed order that puts the green button first in every result.
    row.append(again, more, ...(run ? [run] : []), check, next, why, watch);

    // Each hint appears once the one before it has been opened.
    const hints = (q.hints || []).map((hint, i) => el('details', { hidden: i > 0 },
      tx(el('summary'), T(`Hint ${i + 1}`, `Maslahat ${i + 1}`)), tx(el('p'), hint)));
    hints.forEach((h, i) => h.addEventListener('toggle', () => {
      if (h.open && hints[i + 1]) hints[i + 1].hidden = false;
      if (hints.every(x => x.open)) more.hidden = true;
    }));
    more.onclick = () => {
      const hint = hints.find(h => !h.open);
      hint.hidden = false;
      hint.open = true;
      if (hints.every(h => h.open)) { more.hidden = true; hint.firstChild.focus(); } // focus would be lost with the button
      reveal(hint);
    };
    const fix = el('div', { className: 'fix' });
    task.append(box, ...hints, fix);
    // The card of the missed idea, once per idea; after that a line that opens it again.
    const help = key => {
      const concept = Object.prototype.hasOwnProperty.call(IDEAS, key) ? IDEAS[key] : null;
      if (!concept?.twins) return void console.warn(`No card for idea: ${key}`);
      if (fix.dataset.idea === key && fix.querySelector('.card')) return; // already open here: keep its place
      fix.dataset.idea = key;
      // While a card is open, a phone's result panel scrolls with the page: stuck to the bottom it would cover the card.
      const link = () => {
        const again = tx(el('button', { type: 'button', className: 'link' }), T(`Review: ${concept.title.en}`, `Takrorlash: ${concept.title.uz}`));
        again.onclick = () => open();
        section.classList.remove('helping');
        fill(fix, again);
      };
      const open = () => {
        const card = fixCard(key, concept, { runner, student, isMe, send: sendCheck, seen: loadSeen, keep: saveSeen, wrongs,
          back: () => { link(); field.focus(); reveal(field, 'nearest'); } });
        section.classList.add('helping');
        fill(fix, card);
        reveal(box, 'start'); // the result, with the start of the card under it
      };
      if (carded.has(key)) return link();
      carded.add(key);
      open();
    };
    // On a phone the lesson note goes under the answer box, which it would push behind the buttons.
    if (!index && innerWidth < 900) box.before(intro);

    check.onclick = async () => {
      if (!isMe()) return;
      const answer = field.value, pressed = document.activeElement === check;
      close();
      if (!isFilled(q, answer)) return void tx(feedback, UI.empty);
      const checked_at = new Date().toISOString();
      checks.forEach(b => { b.disabled = true; });
      tx(feedback, UI.checking);
      try {
        const { results, messages } = await checkPart({ items: [q] }, { [q.id]: answer }, runner, IDEAS);
        const before = load(id).subs;
        const state = levelState(before, part.id, part.items.map(i => i.id), q.id, answer, results[q.id]);
        if (tooLong(state.answers)) return void tx(feedback, UI.tooLong);
        const sub = { id: makeId(), group_code: student.code, name: student.name, quiz: quiz.id, part: part.id, ...state, checked_at };
        // Queued first, under the student who pressed Check, whatever happens to this page next.
        const queued = sync.add(sub);
        if (!isMe()) return;
        keep(data => { data.subs.push(sub); });
        const longer = nextRun(streak, quiz, [...before, ...sent], q.id, results[q.id]);
        const cheer = longer.length > streak.length && longer.length >= CHEER ? longer.length : 0;
        streak = longer;
        sent.push(sub);
        if (!queued) tx($('notice'), UI.keepOpen); // after keep, which resets the notice
        sync.flush(true);
        paint();
        if (field.value !== answer) return close(); // edited during the check
        openResult(panelState(results[q.id], messages[q.id]), messages[q.id], cheer);
        if (q.concepts && part.id !== 'warmup' && results[q.id] != null) {
          if (results[q.id] < pointsOf(q)) help(ideaFor(q, messages[q.id]));
          else { fix.textContent = ''; section.classList.remove('helping'); }
        }
        // The hidden Check button takes the keyboard focus with it.
        if (pressed && [check, document.body].includes(document.activeElement)) (again.hidden ? next : again).focus();
        if (results[q.id] === pointsOf(q) && scored.some(x => x.q === q)) { // the block lands first, then the picture
          why.hidden = true;
          watch.hidden = !trace;
          panel.revealed = false;
          fill(art, tower(quiz, built(), q.id));
          reveal(art, 'nearest');
          clearTimeout(pending);
          if (q.show) pending = setTimeout(explain, 1400);
        } else {
          if (results[q.id] != null) {
            why.hidden = !q.show;
            if (!art.querySelector('.run-view')) watch.hidden = !trace;
          }
          if (section.classList.contains('helping')) reveal(box, 'start');
          else reveal(field, 'nearest'); // the panel may have grown over the answer
        }
      } finally { checks.forEach(b => { b.disabled = false; }); }
    };
    $('app').append(section);
    return panel;
  });

  const finish = el('section', { className: 'finish' });
  $('app').append(finish);

  function paint() {
    const done = built();
    panels.forEach(p => {
      p.step.classList.toggle('done', done.has(p.q.id));
      p.step.classList.toggle('run', streak.length >= CHEER && streak.includes(p.q.id));
    });
  }
  const HOW = {
    first: ['✓', T('first try', 'birinchi urinishda')], later: ['↻', T('after another try', 'boshqa urinishdan keyin')],
    open: ['✗', T('not yet', 'hali emas')],
  };
  // First tries and what is worth another go, worked out from the answers already saved.
  const summary = () => {
    const tries = firstTries(quiz, load(id).subs);
    if (!tries.length) return [];
    const where = qid => {
      const { part, q } = questions.find(x => x.q.id === qid), at = part.items.indexOf(q) + 1, name = tabLabel(part.title);
      return { q, label: T(`${name.en}, question ${at}`, `${name.uz}, ${at}-savol`) };
    };
    const right = tries.filter(t => t.how === 'first').length;
    const marks = el('ul', { className: 'marks' }, ...tries.map(t => {
      const sign = el('span', { textContent: HOW[t.how][0] });
      sign.setAttribute('aria-hidden', 'true');
      return el('li', { className: t.how }, sign, tx(el('span', { className: 'vh' }),
        T(`${where(t.qid).label.en}: ${HOW[t.how][1].en}`, `${where(t.qid).label.uz}: ${HOW[t.how][1].uz}`)));
    }));
    // Not yet comes before right after another try.
    const rest = [...tries.filter(t => t.how === 'open'), ...tries.filter(t => t.how === 'later')].map(t => {
      const { q, label } = where(t.qid), how = HOW[t.how][1];
      const ideas = (q.concepts ?? []).flatMap(c => Object.prototype.hasOwnProperty.call(IDEAS, c) ? [IDEAS[c].title] : []);
      const name = ideas.length ? T(ideas.map(i => i.en).join(' · '), ideas.map(i => i.uz).join(' · ')) : label;
      const note = ideas.length ? T(`${label.en} · ${how.en}`, `${label.uz} · ${how.uz}`) : how;
      const open = tx(el('button', { type: 'button' }), UI.tryIt);
      open.setAttribute('aria-label', `${UI.tryIt.en} / ${UI.tryIt.uz}: ${label.en} / ${label.uz}`);
      open.onclick = () => { location.hash = t.qid; };
      return el('li', {}, el('div', {}, tx(el('span'), name), tx(el('small'), note)), open);
    });
    return [el('div', { className: 'summary' },
      tx(el('h3'), T(`${right} of ${tries.length} right on the first try`, `Birinchi urinishda ${tries.length} tadan ${right} tasi to'g'ri`)),
      marks, tx(el('p', { className: 'note' }), UI.legend),
      ...(rest.length ? [tx(el('h3'), UI.practise), el('ul', { className: 'practise' }, ...rest)] : []))];
  };

  const finishScreen = async () => {
    const done = built(), all = done.size === scored.length;
    const { best, finished } = summarize(quiz, load(id).subs), max = autoMax(quiz);
    const button = (text, href, className = '') => {
      const node = tx(el('button', { type: 'button', className }), text);
      node.onclick = () => { location.href = href; };
      return node;
    };
    const art = tower(quiz, done);
    const title = tx(el('h2'), all ? UI.complete : T(`${done.size} of ${scored.length} blocks`, `${scored.length} blokdan ${done.size} tasi`));
    const score = tx(el('p'), T(`Best score: ${best} of ${max}`, `Eng yaxshi natija: ${max} balldan ${best}`));
    // With blocks still missing, going to the first of them is the main thing to do.
    const mend = all ? [] : [tx(el('button', { type: 'button', className: 'go' }), UI.mend)];
    if (!all) mend[0].onclick = () => { location.hash = scored.find(x => !done.has(x.q.id)).q.id; };
    if (!finished) return fill(finish, art, title, tx(el('p'), all ? UI.all : UI.missing), score, ...summary(),
      el('div', { className: 'choices' }, ...mend, button(UI.back, './', all ? 'go' : '')));
    const lessons = button(UI.lessons, './', all ? 'go' : ''), choices = el('div', { className: 'choices' }, ...mend, lessons);
    fill(finish, art, title, score, ...summary(), choices);
    // The rest needs every quiz file. It is added around these nodes, so a focused button keeps the focus.
    const quizzes = await loadQuizzes();
    if (location.hash !== '#done' || !choices.isConnected) return; // left, or drawn again meanwhile
    const { rows, done: towers, total } = progressRows(LESSONS, quizzes, load);
    choices.before(tx(el('p', { className: 'msg ok' }), towersBuilt(towers, total)));
    const row = continueTarget(rows, load)?.row;
    if (!row) return;
    lessons.className = '';
    const onward = button(T(`Next lesson: ${row.title.en}`, `Keyingi dars: ${row.title.uz}`), `lesson.html?q=${row.quiz}`, all ? 'go' : '');
    if (all) choices.prepend(onward);
    else choices.insertBefore(onward, lessons);
  };

  const retryResult = async () => {
    fill(finish);
    const quizzes = await loadQuizzes();
    if (location.hash !== '#retried') return;
    const fixed = queue.filter(i => quizzes[i.quiz] && earned(quizzes[i.quiz], load(i.quiz).subs).has(i.qid)).length;
    const back = tx(el('button', { type: 'button', className: 'go' }), UI.lessons);
    back.onclick = () => { location.href = './'; };
    fill(finish, tx(el('h2'), T(`You fixed ${fixed} of ${queue.length}`, `${queue.length} tadan ${fixed} tasini tuzatdingiz`)),
      ...(fixed < queue.length ? [tx(el('p'), UI.rest)] : []), back);
  };

  // The open question is kept in the address, so a reload stays on it.
  const show = () => {
    const retried = retrying && location.hash === '#retried';
    const ended = retried || location.hash === '#done';
    const asked = panels.find(p => `#${p.q.id}` === location.hash);
    // A retry run only opens its own questions.
    const open = ended ? null : retrying ? panels.find(p => p.q.id === (asked && place(asked.q.id) >= 0 ? asked.q.id : here[0].qid))
      : asked ?? panels[0];
    for (const p of panels) {
      p.section.hidden = p !== open;
      if (p === open) p.step.setAttribute('aria-current', 'step');
      else p.step.removeAttribute('aria-current');
    }
    finish.hidden = !ended;
    intro.hidden = retrying || open !== panels[0];
    paint();
    if (retried) {
      tx(crumb, UI.retry);
      return retryResult();
    }
    if (ended) {
      tx(crumb, quiz.title);
      return finishScreen();
    }
    const { part } = open;
    if (retrying) {
      const at = place(open.q.id) + 1;
      tx(crumb, T(`Retry ${at} of ${queue.length} · ${quiz.title.en}`, `Takrorlash ${at}/${queue.length} · ${quiz.title.uz}`));
      tx(open.next, at === queue.length ? UI.result : UI.next);
    } else tx(crumb, T(`${quiz.title.en} · ${part.title.en}`, `${quiz.title.uz} · ${part.title.uz}`));
    if (built().has(open.q.id) || open.box.matches('.right, .saved')) open.solved();
    if (!open.revealed) fill(open.art, tower(quiz, built()));
  };
  show();
  // A new question starts at its top: checking may have scrolled the last one down.
  addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
  addEventListener('pageshow', e => { if (e.persisted) isMe(); });
  addEventListener('storage', e => { if (e.key === 'pz:student') isMe(); });
}
