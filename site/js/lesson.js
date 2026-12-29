import { LESSONS, EXTRA, rowOf, loadQuizzes } from './lessons.js';
import { isFilled, pointsOf, levelState, summarize, autoMax, earned, nextRun, firstTries } from './core.js';
import { tower, EXPLAIN } from './figures.js';
import { board, piecesOf, isTopic } from './logo.js';
import { createRunner, checkPart, runCode } from './checker.js';
import { getReady, showWait } from './loading.js';
import { TRACES } from './traces.js';
import IDEAS from '../concepts/python.js';
import { fixCard } from './fix-view.js';
import { ideaFor, dayOf } from './twins.js';
import { schedule, daysUntil } from './review.js';
import { runView } from './run-view.js';
import { codeBox, colored } from './highlight.js';
import { advice, markLine, showStop } from './errors.js';
import { loadOwn, askOwn, ownCard } from './own-question.js';
import { PATH, solvedIn, skillUrl, goalOf } from './skills.js';
import { LEVELS, levelOf, rowsOf, isOver, firstIn, nextIn, onward, loadLevel, saveLevel } from './levels.js';
import { betterLine } from './better.js';
import { storage, getStudent, load, save, progressRows, continueTarget, loadRun, saveRun, reviewUrl, loadSeen, saveSeen, loadChecks, saveCheck, saveSkill } from './store.js';
import { T, el, tx, tabLabel, indentAfter, makeId, startSync, startChecks, tooLong, heading, panelState, panelText, fill, CODE_KEYS, typeKey } from './ui.js';

const UI = {
  predict: T('Output', 'Natija'), written: T('Your answer', 'Javobingiz'), code: T('Your code', 'Kodingiz'),
  check: T('Check', 'Tekshirish'), // the quiz intros name this button
  next: T('Next', 'Keyingisi'), finish: T('See my result', "Natijamni ko'rish"), why: T('Why?', 'Nega?'),
  watch: T('See it run', "Ishlashini ko'ring"),
  again: T('Try again', 'Qayta urinish'), more: T('Show hint', "Maslahatni ko'rsatish"),
  complete: T('Tower complete', 'Minora tayyor'), over: T('Lesson complete', 'Dars tugadi'), missing: T('The faint blocks are still missing.', 'Xira bloklar hali yetishmayapti.'),
  all: T('Every block is in place.', 'Hamma bloklar joyida.'), back: T('Back to lessons', 'Darslarga qaytish'),
  lessons: T('All lessons', 'Barcha darslar'), mend: T('Try the missing ones', 'Qolganlarini bajarish'),
  practise: T('To practise', 'Mashq qilish uchun'), tryIt: T('Try', 'Bajarish'),
  legend: T('✓ first try · ↻ after another try · ✗ not yet', "✓ birinchi urinishda · ↻ boshqa urinishdan keyin · ✗ hali emas"),
  daily: T('Daily review', 'Kundalik takrorlash'), result: T('See result', "Natijani ko'rish"),
  leaves: T('Done: it leaves your list.', "Tayyor: ro'yxatdan chiqdi."), still: T('Still due', 'Hali takrorlanmagan'),
  gone: T('Off your list', "Ro'yxatdan chiqdi"), skills: T('Back to the skills', "Ko'nikmalarga qaytish"),
  run: T('Run', 'Ishga tushirish'),
  running: T('Running…', 'Ishlamoqda…'),
  checking: T('Checking…', 'Tekshirilmoqda…'),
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
if (!student || !id || !rowOf(id)) home();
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
  // A walk through one of the eight skills: only its exercises, which lie in several lessons.
  const skill = params.has('review') ? null : PATH.find(s => s.id === params.get('skill') && s.exercises.some(e => e.quiz === id));
  const quizzes = skill && await loadQuizzes(), solved = () => solvedIn(skill, quizzes, load), before = skill && solved();
  const spot = qid => skill.exercises.findIndex(e => e.quiz === id && e.qid === qid), levelAt = qid => levelOf({ quiz: id, qid });
  // Its level was finished when the page opened: it is walked through once more.
  const redo = qid => Boolean(skill) && isOver(skill, levelAt(qid), before);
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

  $('who').textContent = student.name;
  document.querySelector('.prefs .lang').before($('who')); // into the top bar
  const steps = el('nav', { className: 'steps' });
  steps.setAttribute('aria-label', 'Questions / Savollar');
  $('steps-bar').append(steps);
  const intro = tx(el('p', { className: 'intro' }), quiz.intro);
  const crumb = el('h1', { className: 'crumb' });
  $('steps-bar').before(crumb); // above the bar, as on the learning page
  $('app').append(intro);

  const all = quiz.parts.flatMap(part => part.items.map(q => ({ part, q })));
  // A daily review walks through due items, which may be in several lessons. An idea is asked as a similar question.
  const queue = params.has('review') ? loadRun() : [];
  const twinPart = twin => ({ id: 'review', title: UI.daily, items: [twin] });
  const here = queue.filter(i => i.quiz === id).flatMap(i => {
    if (!i.idea) return all.filter(x => x.q.id === i.qid);
    const twin = Object.prototype.hasOwnProperty.call(IDEAS, i.idea) && IDEAS[i.idea].twins?.find(t => t.id === i.qid);
    return twin ? [{ part: twinPart(twin), q: twin, idea: i.idea }] : [];
  });
  const reviewing = here.length > 0, alone = reviewing || Boolean(skill); // alone: outside the lesson, so no tower and no levels
  if (!alone && id === EXTRA.quiz) return home(); // these are no lesson
  const questions = reviewing ? here : skill ? skill.exercises.filter(e => e.quiz === id).flatMap(e => all.filter(x => x.q.id === e.qid)) : all;
  if (!reviewing && all.some(({ q }) => q.own)) loadOwn();
  document.title = reviewing ? UI.daily.en : skill ? skill.name.en : quiz.title.en;
  if (skill) {
    saveSkill(skill.id);
    const back = document.querySelector('header a');
    back.href = `./#${skill.id}`;
    tx(back, T(`← ${skill.name.en}`, `← ${skill.name.uz}`));
  }
  // Python starts for the next question that needs it, while the one before is read.
  const warm = index => {
    const code = questions.slice(index).find(({ q }) => q.type === 'code');
    if (code) getReady(runner, code.q.data[0].before);
  };
  const scored = questions.filter(({ part, q }) => part.id !== 'warmup' && q.type !== 'written' && pointsOf(q) > 0);
  const built = () => earned(quiz, load(id).subs);
  const place = qid => queue.findIndex(i => i.quiz === id && i.qid === qid);
  // Outside the lesson the question buttons would name its levels: one pill per item shows how far along it is.
  const meter = el('div', { className: 'meter' }, ...queue.map(() => el('i'))); // in a skill show() puts in the pills of the level
  meter.setAttribute('aria-hidden', 'true'); // the line under it says the same in words
  if (alone) fill($('steps-bar'), meter);
  document.body.classList.toggle('reviewing', reviewing);
  const answered = () => {
    const got = skill && solved(), done = queue.filter(i => typeof i.right === 'boolean').length;
    [...meter.children].forEach((pill, i) => pill.classList.toggle('on', got ? got[rowsOf(skill, loadLevel())[i]] : i < done));
  };

  // Saves one review answer and says when the item comes back.
  const record = (q, idea, right, subs) => {
    const at = place(q.id), now = new Date();
    const row = { id: makeId(), group_code: student.code, name: student.name, concept: idea ?? quiz.id, item_id: q.id,
      source: 'review', correct: right, checked_at: now.toISOString() };
    saveCheck(row);
    sendCheck(row);
    if (typeof queue[at].right !== 'boolean') queue[at].right = right; // the finish screen counts first checks
    saveRun(queue);
    answered();
    const item = schedule({ [quiz.id]: quiz }, () => subs, [...loadChecks(), row], IDEAS)
      .find(i => i.key === (idea ?? `${quiz.id}:${q.id}`));
    const days = item && daysUntil(item.due, dayOf(now));
    const when = !item ? UI.leaves : days <= 1 ? T('Comes back tomorrow.', 'Ertaga qaytadi.')
      : T(`Comes back in ${days} days.`, `${days} kundan keyin qaytadi.`);
    const lesson = rowOf(quiz.id);
    const named = lesson.number ? T(`Lesson ${lesson.number}, ${lesson.title.en}`, `${lesson.number}-dars, ${lesson.title.uz}`) : lesson.title;
    return T(`${named.en} · ${when.en}`, `${named.uz} · ${when.uz}`);
  };

  const panels = questions.map(({ part, q, idea }, index) => {
    const again = redo(q.id);
    const step = el('button', { type: 'button' });
    const name = tabLabel(part.title);
    step.setAttribute('aria-label', `${name.en} / ${name.uz}: ${part.items.indexOf(q) + 1}`);
    if (index && questions[index - 1].part !== part) step.className = 'gap';
    step.onclick = () => { location.hash = q.id; };
    steps.append(step);

    const task = el('div', { className: 'task' }, tx(el('h2'), heading(q.type))), art = el('div', { className: 'art' });
    const section = el('section', { className: alone ? 'stage reviewing' : 'stage' }, task, art);
    const goal = alone && goalOf(part, q);
    if (goal) task.append(tx(el('p', { className: 'prompt' }), goal));
    if (q.prompt) task.append(tx(el('p', { className: 'prompt' }), q.prompt));
    // The same code window as on the learn screens.
    if (q.code) task.append(el('div', { className: 'win' }, el('pre', {}, ...colored(q.code))));
    const prose = q.type === 'written';
    // No id: the address holds #<question>, and the browser would scroll to a field with that id.
    const field = q.type === 'predict'
      ? el('input', { name: q.id, className: 'code', maxLength: 200, autocomplete: 'off' })
      : el('textarea', { name: q.id, className: prose ? '' : 'code', rows: prose ? 4 : 9, maxLength: 5000 });
    field.spellcheck = prose;
    // Phone keyboards must not capitalise or "correct" code.
    if (!prose) for (const a of ['autocapitalize', 'autocorrect']) field.setAttribute(a, 'off');
    field.value = (reviewing || again ? q.start : saved[q.id] ?? q.start) ?? ''; // practising again never shows the old answer
    const feedback = el('p', { className: 'fb' });
    const stopped = el('div', { className: 'halt' }); // where Python stopped: under the code, because nothing was judged
    stopped.setAttribute('role', 'status');
    feedback.setAttribute('role', 'status');
    task.append(el('label', {}, tx(el('span'), UI[q.type]), q.type === 'predict' || prose ? field : codeBox(field)));

    const row = el('div', { className: 'row' });
    // The feedback line and the buttons: tinted after a result, stuck to the bottom of a phone screen.
    const box = el('div', { className: 'panel' }, feedback, row);
    if (innerWidth < 900) box.setAttribute('data-ink-live', ''); // at the bottom of a phone it stays above the theme animation's snapshot
    // One question about the student's own program, under the result (own-question.js). Not again once it was answered or skipped.
    const asked = el('div', { className: 'fix asked' });
    let coming, askedDone = false;
    // "I don't know where to start" (start-help.js): an extra, so without its files there is no button.
    let starting;
    // "What should come out?" (by-hand.js): the results worked out by hand, compared with the program's. An extra too.
    let hand;
    const begin = el('div', { className: 'begin' }), extra = name => `${q.id}.${name}`; // saved beside the answers
    const retry = tx(el('button', { type: 'button', hidden: true }), UI.again);
    const more = tx(el('button', { type: 'button', hidden: true }), UI.more);
    let run;
    const check = tx(el('button', { type: 'button', className: 'go check' }), UI.check);
    const why = tx(el('button', { type: 'button', hidden: true }), UI.why);
    const trace = q.trace && TRACES[quiz.id]?.[q.id];
    const watch = tx(el('button', { type: 'button', hidden: true }), UI.watch);
    let pending; // the picture that follows a correct answer
    const next = tx(el('button', { type: 'button', className: 'next' }), index === questions.length - 1 ? UI.finish : UI.next);
    next.onclick = () => {
      if (skill) {
        const got = solved(), to = skill.exercises[nextIn(skill, got, spot(q.id), again)];
        if (to) goTo(to);
        else if (isOver(skill, levelAt(q.id), got)) location.hash = 'level';
        else location.href = `./#${skill.id}`; // one was left out: the skill page says which
        return;
      }
      if (!reviewing) return void (location.hash = questions[index + 1]?.q.id ?? 'done');
      const item = queue[place(q.id) + 1];
      if (!item) location.hash = 'reviewed';
      else if (item.quiz === id) location.hash = item.qid;
      else location.href = reviewUrl(item);
    };
    checks.push(check);
    // The one green button: Check while answering, then Next or Try again.
    const main = button => [check, next, retry].forEach(b => b.classList.toggle('go', b === button));
    // Back to answering: no result, Check and Run in their places.
    const close = () => {
      clearTimeout(coming);
      if (asked.firstChild) { fill(asked); section.classList.remove('helping'); }
      row.hidden = false;
      box.className = 'panel';
      feedback.textContent = '';
      retry.hidden = more.hidden = true;
      check.hidden = false;
      if (run) run.hidden = false;
      row.insertBefore(next, why);
      main(check);
    };
    const over = () => { close(); main(next); };
    const openResult = (state, message, cheer) => {
      // A similar question is worth nothing: no points in its title lines, nor on the first line of a failed task.
      const rest = text => text.split('\n').slice(1).join('\n');
      const shown = idea && q.type === 'code' && state !== 'right' && message ? T(rest(message.en), rest(message.uz)) : message;
      const { title, body } = panelText(idea ? { ...q, points: 0 } : q, state, shown, tagged);
      const done = state === 'right' || state === 'saved';
      box.className = `panel ${state}${tagged ? ' explains' : ''}`;
      feedback.textContent = '';
      if (title) feedback.append(tx(el('strong', { className: done ? 'ok' : 'no' }), title));
      if (title && cheer) feedback.lastChild.append(tx(el('span', { className: 'in-row' }), T(`${cheer} in a row`, `Ketma-ket ${cheer} ta`)));
      if (body) feedback.append(tx(el('span'), body));
      check.hidden = true;
      if (run) run.hidden = true;
      retry.hidden = done;
      more.hidden = state !== 'wrong' || hints.every(h => h.open);
      main(done ? next : retry);
      // After a wrong answer Next comes last, as a quiet link: trying again and the help come first.
      if (state === 'wrong') row.append(next);
      else row.insertBefore(next, why);
    };
    // The sticky buttons and the screen edge can hide what just changed.
    // Text goes to the centre: before Safari 14.1 'nearest' leaves it behind the sticky buttons.
    const reveal = (node, block = 'center') => node.scrollIntoView({ block });

    // The card has the way on, so the panel's own buttons stay hidden until close().
    const askAbout = (facts, source) => {
      row.hidden = true;
      coming = setTimeout(() => { // the block lands first
        if (section.hidden) return; // the student has moved on
        const card = ownCard(facts, q, source, { done: () => { askedDone = true; }, next: () => next.click() });
        section.classList.add('helping');
        fill(asked, card);
        card.focus({ preventScroll: true });
        box.scrollIntoView({ block: 'start' }); // on wide screens too: the card can lie below the edge
      }, 1400);
    };

    const panel = { part, q, idea, step, section, art, box, next, over, revealed: false };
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
      if (!idea) keep(data => { data.answers[q.id] = field.value; }); // a similar question keeps no answer
      close();
    });
    retry.onclick = () => { close(); field.focus(); reveal(field, 'nearest'); };
    // Enter keeps the indentation in code boxes. In a one-line answer it checks.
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
        showStop(stopped, field);
        if (!source.trim()) return void reveal(tx(out, UI.empty));
        checks.forEach(b => { b.disabled = true; });
        showWait(out, runner, UI.running);
        try {
          let shown = await runCode(q, source, runner);
          if (shown.stop) {
            out.hidden = true;
            if (field.value !== source) return; // edited meanwhile
            out.hidden = !shown.printed;
            tx(out, T(shown.printed, shown.printed));
            return showStop(stopped, field, shown.stop);
          }
          if (hand) shown = await hand.compare(source, shown) || shown;
          tx(out, shown);
          if (shown.image) out.append(el('img', { src: `data:image/png;base64,${shown.image}`, alt: 'Your chart / Diagrammangiz', className: 'chart' }));
          reveal(out);
        } finally {
          checks.forEach(b => { b.disabled = false; });
          warm(index); // a program that was stopped took Python with it
        }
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
      task.append(begin, keys, out, stopped); // outside the label, which would pass taps on to the field
      const extras = { read: name => load(id).answers[extra(name)], keep: (name, text) => { if (isMe()) keep(data => { data.answers[extra(name)] = text; }); } };
      if (q.byHand && !reviewing) import('./by-hand.js').then(m => m.byHand({ quiz: id, q, field, runner, begin, section, art, again, ...extras, solved: () => built().has(q.id) }))
        .then(card => { hand = card; }).catch(error => console.warn('No answers by hand:', error));
      if (q.begin && !reviewing) import('./start-help.js').then(m => m.startHelp({
        quiz: id, field, begin, art, section, again, solved: !again && built().has(q.id), ...extras,
        rest: () => { panel.revealed = false; fill(art, ...(skill ? [] : [tower(quiz, built())])); },
      })).then(help => { starting = help; }).catch(error => console.warn('No start help:', error));
    }
    // One fixed order that puts the green button first in every result.
    row.append(retry, more, ...(run ? [run] : []), check, next, why, watch);

    // Each hint appears once the one before it has been opened.
    const hints = (q.hints || []).map((hint, i) => el('details', { hidden: i > 0 },
      tx(el('summary'), T(`Hint ${i + 1}`, `Maslahat ${i + 1}`)), tx(el('p'), hint)));
    hints.forEach((h, i) => h.addEventListener('toggle', () => {
      // How many were opened goes with the answer (better.js). After a reload they are closed again, so the number never falls.
      const count = hints.filter(x => x.open).length, name = `${q.id}.hints`;
      if (!idea && count > Number(load(id).answers[name] ?? 0) && isMe()) keep(data => { data.answers[name] = String(count); });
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
    task.append(box, asked, ...hints, fix);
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
    // The lesson note goes next to the answer box, not above the question.
    if (!index) box.before(intro);

    check.onclick = async () => {
      if (!isMe()) return;
      const answer = field.value, pressed = document.activeElement === check;
      let halted = false;
      close();
      showStop(stopped, field);
      if (!isFilled(q, answer)) return void tx(feedback, UI.empty);
      const checked_at = new Date().toISOString();
      checks.forEach(b => { b.disabled = true; });
      if (q.type === 'code') showWait(feedback, runner, UI.checking);
      else tx(feedback, UI.checking);
      try {
        const { results, messages } = await checkPart({ items: [q] }, { [q.id]: answer }, runner, IDEAS, true);
        const before = load(id).subs;
        let sub, cheer = 0;
        // A similar question is not part of a lesson: only its review row is saved.
        if (!idea) {
          const state = levelState(before, part.id, part.items.map(i => i.id), q.id, answer, results[q.id]);
          if (tooLong(state.answers)) return void tx(feedback, UI.tooLong);
          // The teacher sees how many steps of the start help were finished, and what was wrong at first by hand. After the size check: these few characters may never stop an answer.
          for (const { id: qid, begin: steps, byHand } of part.items) {
            const name = `${qid}.${byHand ? 'hand' : 'help'}`, told = (steps || byHand) && load(id).answers[name];
            if (told) state.answers[name] = told;
          }
          if (hints.length) state.answers[`${q.id}.hints`] = load(id).answers[`${q.id}.hints`] ?? '0';
          sub = { id: makeId(), group_code: student.code, name: student.name, quiz: quiz.id, part: part.id, ...state, checked_at };
          // Queued first, under the student who pressed Check, whatever happens to this page next.
          const queued = sync.add(sub);
          if (!isMe()) return;
          keep(data => { data.subs.push(sub); });
          if (!reviewing) {
            const longer = nextRun(streak, quiz, [...before, ...sent], q.id, results[q.id]);
            cheer = longer.length > streak.length && longer.length >= CHEER ? longer.length : 0;
            streak = longer;
            sent.push(sub);
          }
          if (!queued) tx($('notice'), UI.keepOpen); // after keep, which resets the notice
          sync.flush(true);
          paint();
        } else if (!isMe()) return;
        // After saving: the question is an extra, and null if there is none.
        const facts = q.own && !reviewing && !askedDone && results[q.id] === pointsOf(q) ? await askOwn(q, answer, runner) : null;
        if (hand && results[q.id] != null) await hand.compare(answer, messages[q.id]);
        if (field.value !== answer) return close(); // edited during the check
        const { stop, names } = messages[q.id] ?? {};
        if (stop && results[q.id] === null) { // the program stopped by itself: no result, and Check stays
          feedback.textContent = '';
          halted = pressed;
          return showStop(stopped, field, stop);
        }
        const state = panelState(results[q.id], messages[q.id]);
        openResult(state, hand ? hand.add(state, messages[q.id]) : messages[q.id], cheer);
        feedback.append(...advice({ stop, names }, answer));
        if (sub && !reviewing && state === 'right' && q.type === 'code') {
          const title = feedback.firstChild; // gone when the student has moved on before the other lessons are loaded
          Promise.resolve(quizzes || loadQuizzes()).then(all => {
            const line = title.isConnected && betterLine(all, load, id, q.id);
            if (line) feedback.append(tx(el('span', { className: 'when' }), line));
          });
        }
        if (stop) markLine(field, stop.line);
        if (reviewing && results[q.id] != null)
          feedback.append(tx(el('span', { className: 'when' }), record(q, idea, results[q.id] === pointsOf(q), sub ? [...before, sub] : before)));
        if (!reviewing && q.concepts && part.id !== 'warmup' && results[q.id] != null) {
          if (results[q.id] < pointsOf(q)) help(ideaFor(q, messages[q.id]));
          else { fix.textContent = ''; section.classList.remove('helping'); }
        }
        // The hidden Check button takes the keyboard focus with it.
        if (pressed && [check, document.body].includes(document.activeElement)) (retry.hidden ? next : retry).focus();
        if (starting && results[q.id] === pointsOf(q)) starting.done();
        if (!reviewing && results[q.id] === pointsOf(q) && scored.some(x => x.q === q)) { // the block lands first, then the picture
          why.hidden = true;
          watch.hidden = !trace;
          panel.revealed = false;
          fill(art, ...(skill ? [] : [tower(quiz, built(), q.id)]));
          reveal(art, 'nearest');
          clearTimeout(pending);
          if (q.show) pending = setTimeout(explain, skill ? 400 : 1400);
          if (facts) askAbout(facts, answer);
        } else {
          if (results[q.id] != null) {
            why.hidden = !q.show;
            if (!art.querySelector('.run-view')) watch.hidden = !trace;
          }
          if (section.classList.contains('helping')) reveal(box, 'start');
          else reveal(field, 'nearest'); // the panel may have grown over the answer
        }
      } finally {
        checks.forEach(b => { b.disabled = false; });
        warm(index);
        if (halted && document.activeElement === document.body) check.focus({ preventScroll: true }); // it lost the focus while it was off
      }
    };
    $('app').append(section);
    return panel;
  });

  const finish = el('section', { className: 'finish' });
  $('app').append(finish);
  // Whether this lesson's piece of the logo is already in its place: it comes down once, on the first finish.
  let placed = summarize(quiz, load(id).subs).finished;

  function paint() {
    const done = built();
    panels.forEach(p => {
      p.step.classList.toggle('done', done.has(p.q.id));
      p.step.classList.toggle('run', streak.length >= CHEER && streak.includes(p.q.id));
    });
    answered();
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
    // A finished lesson shows the student's logo in place of the tower. It needs every quiz file, so its room is kept first.
    const art = finished ? el('div', { className: 'board' }) : tower(quiz, done);
    const title = tx(el('h2'), finished ? (all ? UI.over : T(`${done.size} of ${scored.length} right`, `${scored.length} tadan ${done.size} tasi to'g'ri`))
      : all ? UI.complete : T(`${done.size} of ${scored.length} blocks`, `${scored.length} blokdan ${done.size} tasi`));
    const score = tx(el('p'), T(`Best score: ${best} of ${max}`, `Eng yaxshi natija: ${max} balldan ${best}`));
    // With blocks still missing, going to the first of them is the main thing to do.
    const mend = all ? [] : [tx(el('button', { type: 'button', className: 'go' }), UI.mend)];
    if (!all) mend[0].onclick = () => { location.hash = scored.find(x => !done.has(x.q.id)).q.id; };
    if (!finished) return fill(finish, art, title, tx(el('p'), all ? UI.all : UI.missing), score, ...summary(),
      el('div', { className: 'choices' }, ...mend, button(UI.back, './#class', all ? 'go' : '')));
    const lessons = button(UI.lessons, './#class', all ? 'go' : ''), choices = el('div', { className: 'choices' }, ...mend, lessons);
    fill(finish, art, title, score, ...summary(), choices);
    // The rest needs every quiz file. It is added around these nodes, so a focused button keeps the focus.
    const quizzes = await loadQuizzes();
    if (location.hash !== '#done' || !choices.isConnected) return; // left, or drawn again meanwhile
    const { rows } = progressRows(LESSONS, quizzes, load), count = piecesOf(rows);
    art.replaceWith(board(count, placed ? 0 : isTopic(id) ? 1 : 2));
    placed = true;
    const row = continueTarget(rows, load)?.row;
    if (!row) return;
    lessons.className = '';
    const onward = button(T(`Next lesson: ${row.title.en}`, `Keyingi dars: ${row.title.uz}`), `lesson.html?q=${row.quiz}`, all ? 'go' : '');
    if (all) choices.prepend(onward);
    else choices.insertBefore(onward, lessons);
  };

  const goTo = to => { if (to.quiz === id) location.hash = to.qid; else location.href = skillUrl(skill, to); };
  // The end of a level: on to the next one that has something left, or to another skill.
  const levelEnd = () => {
    const level = loadLevel(), got = solved(), to = onward(skill, level, got), name = LEVELS[level];
    const button = (text, onclick, className = '') => tx(el('button', { type: 'button', className, onclick }), text), home = () => { location.href = './'; };
    if (to < 0) return fill(finish, tx(el('h2'), T(`${skill.name.en}: all solved`, `${skill.name.uz}: hammasi yechildi`)), el('div', { className: 'choices' }, button(UI.skills, home, 'go')));
    const next = LEVELS[to], n = rowsOf(skill, to).filter(i => !got[i]).length, many = `${n} ${n === 1 ? 'exercise' : 'exercises'}`;
    const lead = to > level ? T(`Next is ${next.en}: ${many}.`, `Keyingisi ${next.uz} daraja: ${n} ta mashq.`) : T(`${next.en} still has ${many}.`, `${next.uz} darajada hali ${n} ta mashq bor.`);
    fill(finish, tx(el('h2'), T(`${name.en} is finished`, `${name.uz} daraja tugadi`)),
      tx(el('p'), T(`${lead.en} You can also stay on ${name.en} and choose another skill.`,
        `${lead.uz} ${name.uz} darajada qolib, boshqa ko'nikmani tanlashingiz ham mumkin.`)),
      el('div', { className: 'choices' }, button(T(`Go on to ${next.en}`, `${next.uz} darajaga o'tish`), () => goTo(skill.exercises[firstIn(skill, to, got)]), 'go'),
        button(T('Another skill', "Boshqa ko'nikma"), home)));
  };

  const reviewResult = async () => {
    fill(finish);
    const quizzes = await loadQuizzes();
    if (location.hash !== '#reviewed') return;
    const items = schedule(quizzes, quizId => load(quizId).subs, loadChecks(), IDEAS), today = dayOf(new Date());
    // How many of this review come back when, soonest first.
    const counts = new Map();
    for (const run of queue) {
      const item = items.find(i => i.key === (run.idea ?? `${run.quiz}:${run.qid}`));
      const days = typeof run.right !== 'boolean' ? 0 : item ? Math.max(1, daysUntil(item.due, today)) : Infinity;
      counts.set(days, (counts.get(days) ?? 0) + 1);
    }
    const label = days => days === 0 ? UI.still : days === Infinity ? UI.gone : days === 1 ? T('Back tomorrow', 'Ertaga qaytadi')
      : T(`Back in ${days} days`, `${days} kundan keyin`);
    const list = el('ul', { className: 'returns' }, ...[...counts].sort(([a], [b]) => a - b)
      .map(([days, n]) => el('li', {}, tx(el('span'), label(days)), el('span', { textContent: n }))));
    const right = queue.filter(i => i.right === true).length;
    const back = tx(el('button', { type: 'button', className: 'go' }), UI.lessons);
    back.onclick = () => { location.href = './'; };
    fill(finish, tx(el('h2'), T(`${right} of ${queue.length} right`, `${queue.length} tadan ${right} tasi to'g'ri`)), list, back);
  };

  // The open question is kept in the address, so a reload stays on it.
  const show = () => {
    const reviewed = reviewing && location.hash === '#reviewed';
    const level = Boolean(skill) && location.hash === '#level' && isOver(skill, loadLevel(), solved());
    const ended = reviewed || level || (!alone && location.hash === '#done');
    // In a review or a skill `panels` holds only its own questions.
    const open = ended ? null : panels.find(p => `#${p.q.id}` === location.hash) ?? panels[0];
    for (const p of panels) {
      p.section.hidden = p !== open;
      if (p === open) p.step.setAttribute('aria-current', 'step');
      else p.step.removeAttribute('aria-current');
    }
    if (skill) {
      if (open) saveLevel(levelAt(open.q.id));
      const rows = rowsOf(skill, loadLevel());
      fill(meter, ...rows.map(() => el('i')));
    }
    finish.hidden = !ended;
    intro.hidden = alone || open !== panels[0];
    paint();
    if (reviewed) {
      tx(crumb, UI.daily);
      return reviewResult();
    }
    if (level) {
      tx(crumb, T(`${skill.name.en} · ${LEVELS[loadLevel()].en}`, `${skill.name.uz} · ${LEVELS[loadLevel()].uz}`));
      return levelEnd();
    }
    if (ended) {
      tx(crumb, quiz.title);
      return finishScreen();
    }
    warm(panels.indexOf(open));
    const { part } = open;
    if (reviewing) {
      // No lesson name here: knowing it would give the idea away. It appears with the result.
      const at = place(open.q.id) + 1;
      [...meter.children].forEach((pill, i) => pill.classList.toggle('now', i === at - 1));
      tx(crumb, T(`${UI.daily.en} · ${at} of ${queue.length}`, `${UI.daily.uz} · ${at}/${queue.length}`));
      tx(open.next, at === queue.length ? UI.result : UI.next);
      if (open.idea) saveSeen({ ...loadSeen(), [open.q.id]: dayOf(new Date()) });
      return;
    }
    if (skill) {
      const at = spot(open.q.id), mine = levelAt(open.q.id), rows = rowsOf(skill, mine), nth = rows.indexOf(at), name = LEVELS[mine], got = solved();
      tx(crumb, T(`${skill.name.en} · ${name.en} · ${nth + 1} of ${rows.length}`, `${skill.name.uz} · ${name.uz} · ${nth + 1}/${rows.length}`));
      tx(open.next, nextIn(skill, got, at, redo(open.q.id)) < 0 && rows.some(i => i !== at && !got[i]) ? UI.skills : UI.next);
      [...meter.children].forEach((pill, i) => pill.classList.toggle('now', i === nth));
    } else tx(crumb, T(`${quiz.title.en} · ${part.title.en}`, `${quiz.title.uz} · ${part.title.uz}`));
    if ((!redo(open.q.id) && built().has(open.q.id)) || open.box.matches('.right, .saved')) open.over();
    if (!open.revealed && !skill) fill(open.art, tower(quiz, built()));
  };
  show();
  if (alone) import('./side.js').then(m => m.beside(skill && skill.id)).catch(() => {}); // only a picture: the page works without it
  // A new question starts at its top: checking may have scrolled the last one down.
  addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
  addEventListener('pageshow', e => { if (e.persisted && isMe()) paint(); }); // another exercise may have been solved since
  addEventListener('storage', e => { if (e.key === 'pz:student') isMe(); });
}
