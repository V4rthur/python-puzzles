import { LESSONS, LEARN, loadQuizzes } from './lessons.js';
import { checkGroup, claim, signInClaim, history, reviewHistory } from './api.js';
import { schedule, dueNow, coming, daysUntil } from './review.js';
import { nextTwin, dayOf } from './twins.js';
import { autoItems } from './core.js';
import IDEAS from '../concepts/python.js';
import { storage, getStudent, setStudent, same, syncStudent, clearStudent, load, merge, forget, showCode, progressRows,
  continueTarget, reviewUrl, saveRun, loadLearn, loadChecks, loadSeen, syncReviews } from './store.js';
import { cover, tower, connector } from './figures.js';
import { T, el, tx, configured, NOT_CONFIGURED, startSync, towersBuilt } from './ui.js';

const app = document.getElementById('app');
const STATES = {
  new: T('Not started', 'Boshlanmagan'),
  started: T('Started', 'Boshlangan'),
  done: T('Done', 'Bajarildi'),
  soon: T('Soon', 'Tez orada'),
  unknown: T('Score not available', "Natija ko'rinmayapti"),
};

// How far right each stop on the path sits, as a share of the width set in CSS; repeats.
const OFFSETS = [0, 1, .35, .9, .2];

const queue = startSync(document.getElementById('status'), storage);

const quizzes = loadQuizzes();

const CLOSED = T('This group code is unknown or closed.', "Bu guruh kodi noma'lum yoki yopilgan.");
const NO_SAVE = T('This browser does not allow saving. Leave private mode or allow site data.',
  "Bu brauzer saqlashga ruxsat bermayapti. Maxfiy rejimdan chiqing yoki sayt ma'lumotlariga ruxsat bering.");
const REMOVE = T('Remove your answers from this browser? Typing you have not checked will be lost.',
  "Javoblaringiz bu brauzerdan o'chirilsinmi? Tekshirilmagan yozuvlar yo'qoladi.");
const failure = e => e.message === 'bad_group' ? CLOSED
  : T('Cannot connect. Check the internet connection and try again.', "Ulanib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.");

// {screen: 'code' | 'enter' | 'gaps', student}: shows that screen, only while that student is signed in.
let shown = null;
// The signed-in student whose name already has a code that this browser does not know.
let taken = null;

// Asked before a code is claimed: a code that cannot be saved is lost.
function canSave() {
  try {
    storage.setItem('pz:probe', '1');
    storage.removeItem('pz:probe');
    return true;
  } catch { return false; }
}

function codeField() {
  const input = el('input', { id: 'key', className: 'code', maxLength: 20, autocomplete: 'off', spellcheck: false });
  input.setAttribute('autocapitalize', 'characters');
  const box = el('div', {}, el('label', {}, tx(el('span'), T('Your code', 'Kodingiz')), input),
    tx(el('p', { className: 'note' }), T('This name already has a code. Lost it? Ask your teacher.',
      "Bu ismga kod berilgan. Yo'qotdingizmi? O'qituvchingizga ayting.")));
  return { box, input };
}

// Checks a typed code; a right one signs the student in with their history. Resolves the problem to show, if any.
async function useCode(student, typed, unchanged) {
  const key = typed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  // Not sent: the server would count it as a wrong try.
  if (!key) return T('Write your code.', 'Kodingizni yozing.');
  const reply = await history(student.code, student.name, key);
  if (!unchanged()) return;
  if (reply.status === 'bad') return T('Wrong code.', "Kod noto'g'ri.");
  if (reply.status === 'locked') return T('Too many tries. Wait 15 minutes.', "Urinishlar ko'p. 15 daqiqa kuting.");
  // 'off': the database has no codes, so sign in without one.
  if (!setStudent(reply.status === 'ok' ? { ...student, key } : student)) return NO_SAVE;
  merge(reply.subs);
  if (reply.status === 'ok') await syncReviews({ reviewHistory }, getStudent());
  shown = null;
  render();
}

// Runs on each visit. Gets a code for a student who has none, or brings in work checked elsewhere.
async function sync() {
  if (!configured) return;
  try {
    await syncStudent({ claim, history, reviewHistory }, (what, student) => {
      if (what === 'taken') {
        // The line is already there: drawing again would clear a code being typed.
        if (taken && same(taken)) return;
        taken = student;
      }
      if (what === 'code') shown = { screen: 'code', student };
      render();
    });
  } catch { /* no connection or a closed group: the next visit asks again */ }
}

// A message below a small screen is brought into view, or nothing seems to happen.
const complain = (message, text) => {
  tx(message, text);
  if (message.getBoundingClientRect().bottom > innerHeight) message.scrollIntoView({ block: 'center' });
};

function signIn() {
  const code = el('input', { id: 'code', required: true, maxLength: 20, autocomplete: 'off', spellcheck: false });
  code.setAttribute('autocapitalize', 'characters');
  const name = el('input', { id: 'name', required: true, maxLength: 60, autocomplete: 'off', spellcheck: false });
  const button = tx(el('button', { type: 'submit', className: 'go' }), T('Sign in', 'Kirish'));
  const message = el('p', { className: 'msg no' });
  message.setAttribute('role', 'alert');
  const own = codeField();
  own.box.hidden = true;
  // A code belongs to one group and name.
  code.oninput = name.oninput = () => { own.box.hidden = true; };
  const form = el('form', {},
    el('label', {}, tx(el('span'), T('Group code', 'Guruh kodi')), code),
    el('label', {}, tx(el('span'), T('Your name', 'Ismingiz')), name),
    tx(el('p', { className: 'note' }), T('If two students have the same name, add an initial.',
      "Ikki talabaning ismi bir xil bo'lsa, familiyaning bosh harfini qo'shing.")),
    own.box, button, message);
  if (!configured) {
    button.disabled = true;
    tx(message, NOT_CONFIGURED);
  }

  // Nobody is saved until the last step succeeds, so a lost connection leaves the form as typed.
  async function enter(student) {
    const unchanged = () => form.isConnected && same(null);
    if (!own.box.hidden) return useCode(student, own.input.value, unchanged);
    const open = await checkGroup(student.code);
    if (!unchanged()) return;
    if (!open) return CLOSED;
    const key = await signInClaim(student.code, student.name);
    if (!unchanged()) return;
    if (key === null) {
      // Typed over while waiting: the answer was about another group or name.
      if (code.value.trim() !== student.code || name.value.trim() !== student.name) return;
      own.box.hidden = false;
      own.input.focus();
      return;
    }
    // undefined: no codes in the database, or it answered with an error.
    if (!setStudent({ ...student, key })) return NO_SAVE;
    if (key) shown = { screen: 'code', student: getStudent() };
    render();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const student = { code: code.value.trim(), name: name.value.trim() };
    if (!student.code || !student.name) return void complain(message, T('Write the group code and your name.', 'Guruh kodi va ismingizni yozing.'));
    if (!canSave()) return void complain(message, NO_SAVE);
    button.disabled = true;
    message.textContent = '';
    try {
      const problem = await enter(student);
      if (problem) complain(message, problem);
    } catch (error) { complain(message, failure(error)); }
    finally { button.disabled = false; }
  });
  return form;
}

function codeScreen(student) {
  const go = tx(el('button', { type: 'button', className: 'go' }), T('Continue', 'Davom etish'));
  go.onclick = () => { shown = null; render(); sync(); };
  return el('div', { className: 'welcome' }, tx(el('h1'), T('Your code', 'Kodingiz')),
    el('p', { className: 'mycode', textContent: showCode(student.key) }),
    tx(el('p', { className: 'lead' }), T('Write it down: you need it on another device.',
      "Yozib oling: boshqa qurilmada kerak bo'ladi.")), go);
}

// For a student already signed in here whose code this browser does not know.
function codeEntry(student) {
  const own = codeField();
  const button = tx(el('button', { type: 'submit', className: 'go' }), T('Sign in', 'Kirish'));
  const back = tx(el('button', { type: 'button', className: 'link' }), T('Back', 'Orqaga'));
  back.onclick = () => { shown = null; render(); };
  const message = el('p', { className: 'msg no' });
  message.setAttribute('role', 'alert');
  const form = el('form', {}, own.box, button, message, back);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    button.disabled = true;
    message.textContent = '';
    try {
      const problem = await useCode(student, own.input.value, () => form.isConnected && same(student));
      if (problem) tx(message, problem);
    } catch (error) { tx(message, failure(error)); }
    finally { button.disabled = false; }
  });
  return el('div', { className: 'welcome' }, tx(el('h1'), T('Sign in with your code', 'Kodingiz bilan kiring')),
    el('p', { className: 'lead', textContent: `${student.name} · ${student.code}` }), form);
}

// Everything this student has to review, worked out from what this browser holds.
const gaps = loaded => schedule(loaded, quizId => load(quizId).subs, loadChecks(), IDEAS);

function gapName(item, loaded) {
  if (item.kind === 'idea') return IDEAS[item.concept].title;
  const lesson = LESSONS.find(l => l.quiz === item.quiz), at = autoItems(loaded[item.quiz]).findIndex(q => q.id === item.qid) + 1;
  return T(`${lesson.title.en}: question ${at}`, `${lesson.title.uz}: ${at}-savol`);
}

function startReview(items) {
  const today = dayOf(new Date()), seen = loadSeen();
  const run = dueNow(items, today).map(item => {
    if (item.kind === 'question') return { quiz: item.quiz, qid: item.qid };
    const { twins } = IDEAS[item.concept];
    return { quiz: item.quiz, idea: item.concept, qid: (nextTwin(twins, seen, today) ?? twins[0]).id };
  });
  if (run.length && saveRun(run)) location.href = reviewUrl(run[0]);
}

// "My gaps": what is due today and what comes back later.
function gapsScreen(loaded) {
  const items = gaps(loaded), today = dayOf(new Date());
  const due = items.filter(i => i.due <= today), later = coming(items, today);
  const back = tx(el('button', { type: 'button', className: 'link' }), T('Back', 'Orqaga'));
  back.onclick = () => { shown = null; render(); };
  const list = (rows, note) => el('ul', { className: 'gaps' }, ...rows.map(item =>
    el('li', {}, tx(el('span'), gapName(item, loaded)), tx(el('span', { className: 'note' }), note(item)))));
  const lesson = item => {
    const row = LESSONS.find(l => l.quiz === item.quiz);
    return row.no ? T(`Lesson ${row.no}`, `${row.no}-dars`) : T('Review', 'Takrorlash');
  };
  const when = item => {
    const days = daysUntil(item.due, today);
    return days === 1 ? T('tomorrow', 'ertaga') : T(`in ${days} days`, `${days} kundan keyin`);
  };
  const start = tx(el('button', { type: 'button', className: 'go' }), T('Start review', 'Takrorlashni boshlash'));
  start.onclick = () => startReview(items);
  return el('div', { className: 'gapscreen' }, back, tx(el('h1'), T('My gaps', "Bo'shliqlarim")),
    ...(due.length ? [tx(el('h2'), T(`Due today · ${due.length}`, `Bugun · ${due.length}`)), list(due, lesson)]
      : [tx(el('p'), T('Nothing to review today. Nice work.', "Bugun takrorlaydigan narsa yo'q. Barakalla."))]),
    ...(later.length ? [tx(el('h2'), T('Coming up', 'Keyingilari')), list(later, when)] : []),
    ...(due.length ? [start] : []));
}

function lessonList(student, loaded, heading) {
  const { rows, done, total } = progressRows(LESSONS, loaded, load);
  const target = continueTarget(rows, load);
  const out = tx(el('button', { type: 'button', className: 'link' }), T('Not you?', 'Bu siz emasmisiz?'));
  out.onclick = () => {
    // Saved answers are removed only when nothing is still waiting to be sent. Both are asked again after the dialog.
    const removable = () => Boolean(student.key) && !queue.status().waiting;
    if (removable()) {
      if (!confirm(REMOVE[document.documentElement.dataset.lang === 'uz' ? 'uz' : 'en'])) return;
      if (same(student)) removable() ? forget() : clearStudent();
    } else if (same(student)) clearStudent();
    render();
  };
  // A quiet button that opens the code screen or the code field.
  const opens = (screen, text) => {
    const button = tx(el('button', { type: 'button', className: 'link' }), text);
    button.onclick = () => { shown = { screen, student }; render(); };
    return button;
  };
  const mine = student.key ? [opens('code', T('My code', 'Mening kodim'))] : [];
  const again = !student.key && taken && same(taken) ? [el('p', { className: 'note' },
    tx(el('span'), T('Sign in again with your code to see your progress on other devices.',
      "Boshqa qurilmadagi natijalarni ko'rish uchun kodingiz bilan qayta kiring.")),
    opens('enter', T('Enter my code', 'Kodimni kiritish')))] : [];
  const title = row => T(row.no ? `${row.no}. ${row.title.en}` : row.title.en, row.no ? `${row.no}. ${row.title.uz}` : row.title.uz);
  const href = row => `lesson.html?q=${row.quiz}`;
  // The link to a lesson's learning screens, if it has them.
  const study = row => {
    if (!LEARN.includes(row.quiz)) return [];
    const named = title(row);
    const link = tx(el('a', { className: 'study', href: `learn.html?l=${row.quiz}` }), T('Learn', "O'rganish"));
    link.append(tx(el('span', { className: 'vh' }), T(`: ${named.en}`, `: ${named.uz}`)));
    if (loadLearn(row.quiz)?.done) {
      const tick = el('span', { textContent: ' ✓' });
      tick.setAttribute('aria-hidden', 'true');
      link.append(tick, tx(el('span', { className: 'vh' }), T(', finished', ', tugallangan')));
    }
    return [link];
  };
  // Puzzles that are ready are stops on the path; the rest wait in a short list. Both keep the teaching order.
  const ready = rows.filter(r => r.quiz), offset = i => OFFSETS[i % OFFSETS.length];
  const path = el('ol', { className: 'path' }, ...ready.map((row, i) => {
    // A lesson not begun says nothing: 24 rows of "Not started, Best 0/9" would bury the next step.
    const info = el('span', { className: 'info' });
    if (row.state !== 'new') info.append(tx(el('span'), STATES[row.state]));
    if (row.state !== 'new' && row.max != null) info.append(tx(el('span', { className: 'best' }), T(`Best ${row.best}/${row.max}`, `Eng yaxshi: ${row.best}/${row.max}`)));
    // A finished stop's drawing turns green and gets a tick; its "Done" text tells screen readers.
    const art = [cover(row.quiz)];
    if (row.state === 'done') {
      const badge = el('span', { className: 'badge', textContent: '✓' });
      badge.setAttribute('aria-hidden', 'true');
      art.push(badge);
    }
    const stop = el('li', { className: 'stop' }, ...(i < ready.length - 1 ? [connector(offset(i), offset(i + 1))] : []),
      el('a', { href: href(row) }, el('span', { className: 'disc' }, ...art),
        el('span', { className: 'text' }, tx(el('span', { className: 'title' }), title(row)), info)), ...study(row));
    stop.style.setProperty('--o', offset(i));
    if (row.state === 'done') stop.classList.add('done');
    if (row === target?.row) stop.classList.add('now');
    return stop;
  }));
  let next = null;
  if (target) {
    const { row, label } = target;
    // Not '.next': the lesson page's Next button has that class.
    const go = tx(el('a', { className: 'go', href: href(row) }), label === 'start' ? T('Start', 'Boshlash') : T('Continue', 'Davom etish'));
    // On a phone the title above is hidden, so a screen reader gets it from the link itself.
    const named = title(row);
    go.append(tx(el('span', { className: 'vh' }), T(`: ${named.en}`, `: ${named.uz}`)));
    next = el('div', { className: 'upnext' }, cover(row.quiz),
      tx(el('p', { className: 'crumb' }), T(`Lesson ${row.no} · ${row.best} of ${row.max} points`, `${row.no}-dars · ${row.max} balldan ${row.best} ball`)),
      tx(el('h2'), row.title), go, ...study(row));
    next.setAttribute('data-ink-live', ''); // stays above the theme animation's snapshot
  }
  const soon = el('ol', { className: 'lessons' }, ...rows.filter(r => !r.quiz).map(row =>
    el('li', {}, el('div', { className: 'soon' }, tx(el('span'), title(row)), tx(el('span', { className: 'info' }), STATES.soon)))));
  const bar = el('progress', { max: total, value: done });
  bar.setAttribute('aria-label', 'Progress / Natija');
  const items = gaps(loaded), today = dayOf(new Date()), count = dueNow(items, today).length;
  // Quiet: Continue stays the one green button.
  const retry = opens('gaps', count ? T(`Review ${count} today`, `Bugun takrorlash (${count})`) : T('My gaps', "Bo'shliqlarim"));
  retry.className = 'retry';
  return el('div', {},
    el('p', { className: 'who' }, el('strong', { textContent: student.name }), ` · ${student.code} `, ...mine, out),
    el('div', { className: 'cols' },
      el('div', {}, heading, ...(next ? [next] : []),
        tx(el('p', { className: 'progress' }), towersBuilt(done, total)),
        bar, ...(items.length ? [retry] : []), ...again),
      el('div', {}, path, ...(soon.childElementCount ? [tx(el('h2'), T('Coming soon', 'Tez orada')), soon] : []))));
}

async function render() {
  const loaded = await quizzes, student = getStudent();
  app.textContent = '';
  const heading = tx(el('h1'), T('Python puzzles', 'Python boshqotirmalari'));
  if (!student) return void app.append(welcome(loaded, heading));
  const screen = shown && same(shown.student) ? shown.screen : null;
  app.append(screen === 'code' ? codeScreen(student) : screen === 'enter' ? codeEntry(student)
    : screen === 'gaps' ? gapsScreen(loaded) : lessonList(student, loaded, heading));
}

// The first screen: a finished tower, what students will do, and the sign-in form.
function welcome(loaded, heading) {
  const quiz = loaded['lesson-01'], count = LESSONS.filter(l => l.quiz).length;
  const art = quiz ? tower(quiz, new Set(quiz.parts.flatMap(p => p.items.map(q => q.id)))) : cover('lesson-01');
  return el('div', { className: 'welcome' }, art, heading,
    tx(el('p', { className: 'lead' }), T(`${count} lessons. Predict, fix and write code.`,
      `${count} ta dars. Natijani taxmin qiling, kodni tuzating va yozing.`)),
    signIn());
}

render();
sync();
// Coming back with the Back button, or signing in or out in another tab.
addEventListener('pageshow', e => { if (e.persisted) { render(); sync(); } });
addEventListener('storage', e => { if (e.key === 'pz:student') render(); });
