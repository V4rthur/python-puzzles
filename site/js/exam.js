// The exam page (exam.html?g=GROUP): three tasks and a clock. Nothing is blocked: absences and large pastes are written down, and the student is told.
import { T, el, tx, fill, indentAfter, makeId, CODE_KEYS, typeKey } from './ui.js';
import { codeBox, colored } from './highlight.js';
import { createRunner, runCode, checkPart } from './checker.js';
import { getReady, showWait } from './loading.js';
import { showStop } from './errors.js';
import { storage, getStudent } from './store.js';
import { checkGroup, submit } from './api.js';
import { createQueue } from './queue.js';
import { TASKS, TITLE, MINUTES } from '../exams/cinema.js';
import { rowOf, cameBack, pastedIn, spent, clock, sum, ALL, CODE } from '../exams/record.js';

const TAB = Date.now(); // of two tabs with one exam, the one opened last goes on
const EVERY = 120000, AGAIN = 20000; // how often an open page saves, and tries again to send
const group = (new URLSearchParams(location.search).get('g') || '').trim().toUpperCase().slice(0, 20), KEY = `pz:exam-run:${group}`;
const app = document.getElementById('app'), runner = createRunner(), queue = createQueue(storage, row => submit(row), 'pz:exam:');
const button = (text, onclick, className = '') => tx(el('button', { type: 'button', onclick, className }), text);
const long = s => { const m = Math.floor(s / 60), r = s % 60; return m ? T(`${m} min ${r} s`, `${m} daqiqa ${r} soniya`) : T(`${r} s`, `${r} soniya`); };

// `busy`: the work is being checked. `elsewhere`: the exam went on in another tab, and this one may not save over it.
let run = null, kept = true, busy = false, elsewhere = false, sentAt = 0, timers = [];
const keep = () => {
  if (elsewhere) return;
  try { storage.setItem(KEY, JSON.stringify({ ...run, tab: TAB })); kept = true; } catch { kept = false; }
};
function load() {
  try {
    const old = JSON.parse(storage.getItem(KEY));
    return old && typeof old.run === 'string' && Number.isFinite(old.began) && Array.isArray(old.code) && old.code.length === TASKS.length ? old : null;
  } catch { return null; }
}
const save = leaving => {
  if (elsewhere) return;
  const row = rowOf(run, { id: makeId(), group }, Date.now());
  sentAt = Date.now();
  queue.add(row);
  queue.flush();
  if (leaving) submit(row, true).catch(() => {}); // the queue may not finish before the page is gone; a second copy does no harm
};
const stopTimers = () => { timers.forEach(clearInterval); timers = []; };

if (!group) message(T('Open the exam with the link from your teacher.', "Imtihonni o'qituvchingiz bergan havola orqali oching."));
else {
  run = load();
  if (!run) front(); else if (run.points) result(); else exam();
  addEventListener('online', () => queue.flush());
}

function message(text, ...more) { fill(app, el('section', { className: 'front' }, tx(el('h1'), T('Exam', 'Imtihon')), tx(el('p', { className: 'lead' }), text), ...more)); }

function front() {
  const student = getStudent(), msg = el('p', { className: 'msg' });
  const name = el('input', { maxLength: 60, autocomplete: 'off', value: student && student.code === group ? student.name : '' });
  msg.setAttribute('role', 'alert');
  const rule = (title, text) => el('li', {}, tx(el('strong'), title), tx(el('span'), text));
  const start = async () => {
    const who = name.value.trim().replace(/\s+/g, ' ');
    if (!who) { tx(msg, T('Write your name first', 'Avval ismingizni yozing')); return name.focus(); }
    full(); // before the wait: a browser allows it only right after the press
    go.disabled = true;
    msg.textContent = '';
    let open;
    try { open = await checkGroup(group); } catch { open = null; }
    go.disabled = false;
    if (!open) {
      noFull();
      return void tx(msg, open === null ? T('No connection. Check the internet and press Start again.', "Internet yo'q. Uni tekshirib, yana Boshlash tugmasini bosing.")
        : T('This exam is closed. Ask your teacher.', "Bu imtihon yopiq. O'qituvchingizga murojaat qiling."));
    }
    run = { run: makeId(), name: who, began: Date.now(), limit: MINUTES * 60, at: 0, code: TASKS.map(() => ''), left: [], gone: null, pastes: [], points: null };
    keep();
    save();
    exam();
  };
  const go = button(T('Start the exam', 'Imtihonni boshlash'), start, 'go');
  name.onkeydown = e => { if (e.key === 'Enter' && !go.disabled) start(); };
  fill(app, el('section', { className: 'front' },
    tx(el('h1'), TITLE), tx(el('p', { className: 'lead' }), T(`Exam: ${TASKS.length} tasks, ${MINUTES} minutes, ${ALL} points`, `Imtihon: ${TASKS.length} ta topshiriq, ${MINUTES} daqiqa, ${ALL} ball`)),
    el('ul', {},
      rule(T('You work alone', 'Mustaqil ishlaysiz'), T('Run works as always. There are no hints, and you see your points at the end.', "Ishga tushirish odatdagidek ishlaydi. Maslahatlar yo'q, ballaringizni oxirida ko'rasiz.")),
      rule(T('Your teacher sees when you leave this page', "Sahifadan chiqsangiz, o'qituvchingiz ko'radi"), T('How many times, for how long, and long text that you paste from somewhere else.', "Necha marta, qancha vaqtga chiqqaningizni va boshqa joydan qo'ygan uzun matningizni.")),
      rule(T('The clock does not stop', "Vaqt to'xtamaydi"), T('Your work is kept if the page closes. When the time is up, it is sent as it is.', "Sahifa yopilib qolsa ham ishingiz saqlanadi. Vaqt tugaganda u o'z holicha yuboriladi."))),
    el('label', {}, tx(el('span'), T('Your name', 'Ismingiz')), name), msg, el('div', { className: 'row' }, go)));
  getReady(runner, '');
}

// Not every browser can: iPhones have no full screen for pages.
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
const canFull = () => document.fullscreenEnabled || document.webkitFullscreenEnabled;
const quietly = (node, ask) => { try { const done = ask && ask.call(node); if (done) done.catch(() => {}); } catch { /* the exam goes on without it */ } };
function full() { const root = document.documentElement; quietly(root, root.requestFullscreen || root.webkitRequestFullscreen); }
function noFull() { if (isFull()) quietly(document, document.exitFullscreen || document.webkitExitFullscreen); }

function exam() {
  const steps = el('nav', { className: 'steps' }), time = el('div', { className: 'clock' }), crumb = el('h1', { className: 'crumb' }), notice = el('div'), trouble = el('p', { className: 'msg no' });
  steps.setAttribute('aria-label', 'Tasks / Topshiriqlar');
  notice.setAttribute('role', 'status');
  const kept_ = () => kept ? void (trouble.textContent = '') : tx(trouble, T('This browser cannot keep your work. Do not close or reload this page.', "Bu brauzer ishingizni saqlay olmayapti. Sahifani yopmang va qayta yuklamang."));
  const parts = TASKS.map((task, i) => {
    const step = el('button', { type: 'button', onclick: () => show(i) });
    step.setAttribute('aria-label', `Task ${i + 1} / ${i + 1}-topshiriq`);
    steps.append(step);
    const area = el('textarea', { className: 'code', rows: 14, maxLength: CODE, spellcheck: false, value: run.code[i] || '' });
    for (const a of ['autocapitalize', 'autocorrect']) area.setAttribute(a, 'off');
    const out = el('pre', { className: 'out', hidden: true }), stopped = el('div', { className: 'halt' }), send = el('div');
    out.setAttribute('role', 'status');
    stopped.setAttribute('role', 'status');
    area.addEventListener('input', () => { run.code[i] = area.value; keep(); kept_(); out.hidden = true; showStop(stopped, area); mark(); });
    area.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const line = area.value.slice(0, area.selectionStart).split('\n').pop(), text = '\n' + indentAfter(line);
      if (typeKey(area, text)) area.dispatchEvent(new Event('input'));
    });
    const outside = data => { if (data && pastedIn(run, i, data.getData('text') || '', Date.now())) keep(); };
    area.addEventListener('paste', e => outside(e.clipboardData));
    area.addEventListener('drop', e => outside(e.dataTransfer));
    const go = button(T('Run', 'Ishga tushirish'), async () => {
      const source = area.value;
      out.hidden = false;
      showStop(stopped, area);
      if (!source.trim()) return void tx(out, T('Write some code first', 'Avval kod yozing'));
      go.disabled = true;
      showWait(out, runner, T('Running…', 'Ishlamoqda…'));
      const shown = await runCode(task, source, runner);
      go.disabled = false;
      if (area.value !== source) return void (out.hidden = true); // edited meanwhile
      if (shown.stop) { out.hidden = true; return showStop(stopped, area, shown.stop); }
      tx(out, shown);
    }, 'run');
    const next = i === TASKS.length - 1 ? button(T('Finish the exam', 'Imtihonni yakunlash'), () => ask(send), 'go') : button(T('Next task', 'Keyingi topshiriq'), () => show(i + 1), 'go');
    const keys = el('div', { className: 'keys' }, ...CODE_KEYS.map(text => {
      const indent = !text.trim(), key = el('button', { type: 'button', textContent: indent ? '⇥' : text });
      if (indent) key.setAttribute('aria-label', 'indent / chekinish');
      key.onmousedown = e => e.preventDefault(); // the field keeps the focus, so the phone keyboard stays open
      key.onclick = () => { area.focus(); if (typeKey(area, text)) area.dispatchEvent(new Event('input')); };
      return key;
    }));
    const title = tx(el('h2', { tabIndex: -1 }), task.name);
    const section = el('section', { className: 'stage exam', hidden: true },
      el('div', {}, title, tx(el('p', { className: 'prompt' }), task.prompt), ...(task.code ? [el('div', { className: 'win given' }, el('pre', {}, ...colored(task.code)))] : [])),
      el('div', { className: 'work' }, el('label', {}, tx(el('span'), T('Your code', 'Kodingiz')), codeBox(area)), keys, out, stopped,
        el('div', { className: 'panel' }, el('div', { className: 'row' }, go, next)), send));
    return { step, section, send, title };
  });
  const mark = () => parts.forEach((p, i) => p.step.classList.toggle('done', Boolean(run.code[i].trim())));
  const show = i => {
    run.at = i;
    keep();
    parts.forEach((p, k) => {
      p.section.hidden = k !== i;
      if (k === i) p.step.setAttribute('aria-current', 'step'); else p.step.removeAttribute('aria-current');
      fill(p.send);
    });
    tx(crumb, T(`${TITLE.en} · task ${i + 1} of ${TASKS.length} (${TASKS[i].points} points)`, `${TITLE.uz} · ${i + 1}/${TASKS.length}-topshiriq (${TASKS[i].points} ball)`));
    scrollTo(0, 0);
    parts[i].title.focus({ preventScroll: true });
  };
  const ask = box => {
    const empty = run.code.flatMap((code, i) => code.trim() ? [] : [i + 1]).join(', ');
    const card = el('div', { className: 'send' },
      tx(el('p'), empty ? T(`Empty: task ${empty}. After sending you cannot change anything.`, `Bo'sh: ${empty}-topshiriq. Yuborganingizdan keyin hech narsani o'zgartirib bo'lmaydi.`)
        : T('After sending you cannot change anything.', "Yuborganingizdan keyin hech narsani o'zgartirib bo'lmaydi.")),
      el('div', { className: 'row' }, button(T('Send my work', 'Ishimni yuborish'), () => finish(false), 'go'), button(T('Go on working', 'Ishlashda davom etish'), () => fill(box))));
    fill(box, card);
    card.scrollIntoView({ block: 'nearest' });
  };

  const bar = (text, act, press) => fill(notice, el('div', { className: 'away' }, tx(el('span'), text), button(act, press)));
  const screen = () => canFull() && !isFull() ? bar(T('Full screen is off.', "To'liq ekran o'chiq."), T('Turn it on', 'Yoqish'), full) : fill(notice);
  // Another tab, another window, a closed page: all of it is an absence, from the first sign of leaving to the first of return.
  const over = () => busy || elsewhere || run.points;
  const leave = () => { if (!over() && run.gone === null) { run.gone = Date.now(); keep(); } };
  const back = () => {
    if (over() || document.hidden) return;
    const away = cameBack(run, Date.now());
    keep();
    if (!away) return;
    const t = long(away);
    bar(T(`You were away for ${t.en}. Your teacher sees this.`, `Siz ${t.uz} sahifada bo'lmadingiz. O'qituvchingiz buni ko'radi.`), T('OK', 'Tushunarli'), screen);
  };
  const closing = () => { leave(); if (!over() && Date.now() - sentAt > 30000) save(true); };
  document.onvisibilitychange = () => document.hidden ? closing() : back();
  onblur = leave;
  onfocus = back;
  onpagehide = closing; // some browsers close a page without the event above
  document.onfullscreenchange = document.onwebkitfullscreenchange = () => { if (!over() && !notice.textContent || isFull()) screen(); };
  // Opened a second time: that tab goes on, this one stops.
  onstorage = e => {
    if (e.key !== KEY || elsewhere || busy || run.points) return;
    let other = null;
    try { other = JSON.parse(e.newValue); } catch { /* cannot be read: stop */ }
    if (other && other.tab < TAB) return keep(); // the last save of the older tab, which is stopping
    elsewhere = true;
    stopTimers();
    message(T('The exam is open in another tab. Go on there.', 'Imtihon boshqa oynada ochiq. U yerda davom eting.'),
      el('div', { className: 'row' }, button(T('Go on here', 'Shu yerda davom etish'), () => location.reload(), 'go')));
  };

  fill(app, crumb, el('div', { className: 'bar' }, steps, time), trouble, notice, ...parts.map(p => p.section));
  mark();
  show(run.at < TASKS.length ? run.at : 0);
  back(); // the page was closed or loaded again
  kept_();
  getReady(runner, '');
  const tick = () => {
    const rest = Math.max(0, Math.ceil(run.limit - (Date.now() - run.began) / 1000));
    time.textContent = clock(rest);
    time.classList.toggle('late', rest <= 300);
    if (!rest) finish(true); else if (Date.now() - sentAt > EVERY) save();
  };
  timers.push(setInterval(tick, 500));
  tick();
}

async function finish(over) {
  if (busy) return;
  busy = true;
  stopTimers();
  const now = Date.now(), line = el('p', { className: 'lead' });
  cameBack(run, now); // the time ran out during an absence
  Object.assign(run, { spent: spent(run, now), over });
  keep();
  save(); // the programs are safe, whatever Python does next
  noFull();
  fill(app, el('section', { className: 'front' }, tx(el('h1'), over ? T('The time is up', 'Vaqt tugadi') : T('Your work is finished', 'Ishingiz tugadi')), line));
  showWait(line, runner, T('Checking your work…', 'Ishingiz tekshirilmoqda…'));
  const { results, messages } = await checkPart({ items: TASKS }, Object.fromEntries(TASKS.map((t, i) => [t.id, run.code[i]])), runner, {}, true);
  // A program that stops by itself has no points. Without Python nothing can be said: null.
  run.points = TASKS.map(t => results[t.id] === null && messages[t.id].stop ? 0 : results[t.id]);
  keep();
  save();
  result();
}

function result() {
  busy = false;
  const got = sum(run.points.map(p => p || 0)), title = el('h1'), state = el('p', { className: 'lead' });
  state.setAttribute('role', 'status');
  fill(app, el('section', { className: 'front' }, title, state,
    tx(el('p', { className: 'score' }), T(`${got} of ${ALL}`, `${ALL} dan ${got}`)),
    el('ul', {}, ...TASKS.map((task, i) => el('li', { className: 'line' }, tx(el('span'), task.name),
      tx(el('span'), run.points[i] === null ? T('not checked', 'tekshirilmadi') : T(`${run.points[i]} of ${task.points}`, `${task.points} dan ${run.points[i]}`))))),
    el('div', { className: 'row other' }, button(T('Another student starts here', "Boshqa o'quvchi boshlaydi"), async () => {
      if ((await queue.flush()).waiting) return paint(); // nobody's unsent work is left behind
      try { storage.removeItem(KEY); } catch { /* it was never kept */ }
      location.reload();
    }))));
  tx(title, run.over ? T('The time is up', 'Vaqt tugadi') : T('Your work is finished', 'Ishingiz tugadi'));
  const paint = async () => {
    const { waiting, rejected } = await queue.flush();
    tx(state, rejected ? T('Your work was not accepted. Do not close this page, and show it to your teacher.', "Ishingiz qabul qilinmadi. Sahifani yopmang va uni o'qituvchingizga ko'rsating.")
      : waiting ? T('Not sent yet. Keep this page open: it sends your work when the connection is back.', "Hali yuborilmadi. Sahifani yopmang: internet qaytganda ishingiz yuboriladi.")
        : T('Sent. You can close this page.', 'Yuborildi. Sahifani yopishingiz mumkin.'));
    if (waiting) return;
    stopTimers();
  };
  tx(state, T('Sending…', 'Yuborilmoqda…'));
  timers.push(setInterval(paint, AGAIN));
  paint();
}
