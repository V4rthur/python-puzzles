import { LESSONS, LEARN, loadQuizzes } from './lessons.js';
import { checkGroup, claim, signInClaim, history, reviewHistory } from './api.js';
import { schedule, dueNow, coming, daysUntil } from './review.js';
import { nextTwin, dayOf } from './twins.js';
import { autoItems } from './core.js';
import IDEAS from '../concepts/python.js';
import * as store from './store.js';
import { storage, getStudent, setStudent, same, syncStudent, clearStudent, load, merge, forget, showCode, progressRows,
  continueTarget, reviewUrl, saveRun, loadLearn, loadChecks, loadSeen, syncReviews } from './store.js';
import { PATH, solvedIn } from './skills.js';
import { showSkills } from './skills-page.js';
import { cover, tower } from './figures.js';
import { T, el, tx, configured, NOT_CONFIGURED, startSync, towersBuilt } from './ui.js';

const app = document.getElementById('app');
const STATES = {
  started: T('Started', 'Boshlangan'),
  done: T('Done', 'Bajarildi'),
  unknown: T('Score not available', "Natija ko'rinmayapti"),
};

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

// A quiet button that opens the code screen, the code field or "My gaps".
function opens(screen, student, text) {
  const button = tx(el('button', { type: 'button', className: 'link' }), text);
  button.onclick = () => { shown = { screen, student }; render(); };
  return button;
}

// The site's name at the left of the top bar, on the main page only: the other screens have it as their heading.
const brand = el('a', { className: 'brand', href: './' }, el('span', { className: 'en', lang: 'en' }, 'Python ', el('b', { textContent: 'puzzles' })),
  el('span', { className: 'uz', lang: 'uz' }, 'Python ', el('b', { textContent: 'boshqotirmalari' })));

// Behind the name in the top bar: the group, the personal code and the way out.
let menu = null;
function nameMenu(student) {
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
  const lost = !student.key && taken && same(taken), open = Boolean(menu && menu.open);
  if (menu) menu.remove();
  menu = el('details', { className: lost ? 'me due' : 'me', open }, el('summary', {}, el('span', { textContent: student.name })),
    el('div', {}, el('p', { className: 'note' }, tx(el('span'), T('Group', 'Guruh')), ` ${student.code}`),
      ...(lost ? [tx(el('p', { className: 'note' }), T('Sign in again with your code to see your progress on other devices.',
        "Boshqa qurilmadagi natijalarni ko'rish uchun kodingiz bilan qayta kiring.")), opens('enter', student, T('Enter my code', 'Kodimni kiritish'))] : []),
      ...(student.key ? [opens('code', student, T('My code', 'Mening kodim'))] : []), out));
  document.querySelector('.prefs').prepend(brand);
  document.querySelector('.prefs .lang').before(menu);
}
document.addEventListener('click', e => { if (menu && !menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !menu || !menu.open) return;
  menu.open = false;
  menu.firstChild.focus();
});

// The 24 lessons from class, in the teaching order, under a line that says how many are finished.
function classList({ rows, done, total }) {
  const target = continueTarget(rows, load);
  const title = row => T(row.no ? `${row.no}. ${row.title.en}` : row.title.en, row.no ? `${row.no}. ${row.title.uz}` : row.title.uz);
  // The link to a lesson's learning screens, if it has them.
  const study = row => {
    if (!LEARN.includes(row.quiz)) return [];
    const named = title(row), link = tx(el('a', { className: 'study', href: `learn.html?l=${row.quiz}` }), T('Learn', "O'rganish"));
    link.append(tx(el('span', { className: 'vh' }), T(`: ${named.en}`, `: ${named.uz}`)));
    if (loadLearn(row.quiz)?.done) {
      const tick = el('span', { textContent: ' ✓' });
      tick.setAttribute('aria-hidden', 'true');
      link.append(tick, tx(el('span', { className: 'vh' }), T(', finished', ', tugallangan')));
    }
    return [link];
  };
  const bar = el('progress', { max: total, value: done });
  bar.setAttribute('aria-label', 'Progress / Natija');
  return el('div', { className: 'class-list' }, tx(el('p', { className: 'built' }), towersBuilt(done, total)), bar, el('ol', {}, ...rows.filter(r => r.quiz).map(row => {
    // A lesson not begun says nothing: 24 rows of "Not started, Best 0/9" would bury the next step.
    const info = el('span', { className: 'info' });
    if (row.state !== 'new') info.append(tx(el('span'), STATES[row.state]));
    if (row.state !== 'new' && row.max != null) info.append(tx(el('span'), T(`Best ${row.best}/${row.max}`, `Eng yaxshi: ${row.best}/${row.max}`)));
    return el('li', { className: row === target?.row ? `${row.state} next` : row.state },
      el('a', { href: `lesson.html?q=${row.quiz}` }, tx(el('span', { className: 'title' }), title(row)), info), ...study(row));
  })));
}

function mainPage(student, loaded) {
  const progress = progressRows(LESSONS, loaded, load), items = gaps(loaded), count = dueNow(items, dayOf(new Date())).length;
  const last = store.loadSkill ? store.loadSkill() : null; // for some minutes after a release a browser may still have the old store.js
  const review = opens('gaps', student, count ? T(`Review ${count} today`, `Bugun takrorlash (${count})`) : T('My gaps', "Bo'shliqlarim"));
  review.className = count ? 'review due' : 'review';
  nameMenu(student);
  showSkills(app, { solved: Object.fromEntries(PATH.map(s => [s.id, solvedIn(s, loaded, load)])), last: PATH.some(s => s.id === last) ? last : null,
    note: null, gaps: items.length ? review : null, lessons: () => classList(progress) });
}

// The screen that was asked for, or null: the main page.
const screenOf = student => shown && same(shown.student) && student ? shown.screen : null;

async function render() {
  const { classList: classes } = document.body, before = getStudent();
  classes.toggle('eight', Boolean(before) && !screenOf(before)); // before the wait: the colours must not flash
  const loaded = await quizzes, student = getStudent(), screen = screenOf(student);
  classes.toggle('eight', Boolean(student) && !screen);
  if (student && !screen) return mainPage(student, loaded);
  if (menu) menu.remove();
  menu = null;
  brand.remove();
  app.textContent = '';
  if (!student) return void app.append(welcome(loaded, tx(el('h1'), T('Python puzzles', 'Python boshqotirmalari'))));
  app.append(screen === 'code' ? codeScreen(student) : screen === 'enter' ? codeEntry(student) : gapsScreen(loaded));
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
