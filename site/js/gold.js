// The gold question page. The database chooses the question, keeps the time and checks the answer (db/gold.sql); this page only shows it.
// Design: docs/superpowers/specs/2026-12-29-clans-ranks-design.md
import { T, el, tx, fill, heading } from './ui.js';
import { colored } from './highlight.js';
import { LEVELS } from './levels.js';
import { getStudent } from './store.js';
import { keyed } from './account.js';
import { exerciseOf, dateText, daysAgo, GOLD_SKILLS } from './gold-model.js';
import { moon } from './moon.js';

const TIME = 600, app = document.getElementById('app'), who = document.getElementById('who'), student = getStudent();
if (student) {
  who.textContent = student.name;
  document.querySelector('.prefs .lang').before(who); // into the top bar, as in a lesson
}
let state = null, timer = 0; // state: the last reply of `me`

const button = (text, onclick, className = '') => tx(el('button', { type: 'button', className, onclick }), text);
const link = (text, href, className) => tx(el('a', { href, className }), text);
const say = (text, className = 'say') => tx(el('p', { className }), text);
const title = (tag, text) => { const h = tx(el(tag), text); h.tabIndex = -1; return h; };
const crumb = what => {
  const e = exerciseOf(what);
  return say(e ? T(`${e.skill.name.en} · ${LEVELS[e.level].en} · Gold question`, `${e.skill.name.uz} · ${LEVELS[e.level].uz} · Oltin savol`) : T('Gold question', 'Oltin savol'), 'crumb');
};

function show(kind, sky, ...inside) {
  clearInterval(timer);
  fill(app, el('section', { className: `stage ${kind}` }, ...(sky ? [sky.node] : []), el('div', { className: 'task' }, ...inside)));
  scrollTo(0, 0);
  const h = app.querySelector('h1, h2');
  if (h) h.focus({ preventScroll: true });
}
const front = (head, texts, ...acts) => show('front', moon(), title('h1', head), ...texts.map(t => say(t, 'lead')), el('div', { className: 'links' }, ...acts));

const signIn = () => front(T('Gold questions', 'Oltin savollar'),
  [T('Sign in with your personal code to get gold questions.', "Oltin savollarni olish uchun shaxsiy kodingiz bilan kiring.")], link(T('Go to the main page', "Bosh sahifaga o'tish"), './', 'btn go'));
const closed = () => front(T('Your group is closed', 'Guruhingiz yopiq'), [T('Ask your teacher.', "O'qituvchingizga murojaat qiling.")], button(T('Try again', 'Qayta urinish'), load, 'go'));
const offline = again => front(T('No connection', "Aloqa yo'q"), [T('Check the internet and try again.', "Internetni tekshirib, qayta urinib ko'ring.")], button(T('Try again', 'Qayta urinish'), again, 'go'));
const broken = again => front(T('The server has a problem', 'Serverda muammo bor'), [T('Try again in a minute.', "Bir daqiqadan keyin qayta urinib ko'ring.")], button(T('Try again', 'Qayta urinish'), again, 'go'));
// What to show when the server refuses, or does not answer.
const trouble = (e, again) => e.message === 'bad_group' ? closed() : e.message === 'bad_key' ? signIn() : e.status ? broken(again) : offline(again);

async function load() {
  show('front', null, say(T('Getting your question…', 'Savolingiz olinmoqda…'), 'lead'));
  try { state = await keyed('me'); } catch (e) { return trouble(e, load); }
  if (!state) return signIn();
  if (state.open) return ask(state.open);
  if (state.ready.length) return offer(state.ready[0]);
  const [a, b] = GOLD_SKILLS.map(s => s.name), next = state.next && dateText(new Date(state.next));
  front(T('No gold question now', "Hozir oltin savol yo'q"), [
    ...(next ? [T(`The next one is ready on ${next.en}.`, `Keyingisi ${next.uz} tayyor bo'ladi.`)] : []),
    T(`There are gold questions for two skills so far: "${a.en}" and "${b.en}". An exercise you solve there gets its question 7 days later.`,
      `Hozircha oltin savollar ikkita ko'nikma uchun bor: "${a.uz}" va "${b.uz}". U yerda yechgan mashqingiz 7 kundan keyin savolini oladi.`)],
  link(T('Solve something new', 'Yangi mashq yechish'), './', 'btn go'));
}

function offer({ what, at }) {
  const days = daysAgo(at, Date.now());
  show('front', moon(), crumb(what), title('h1', T('Do you still know it?', 'Hali ham bilasizmi?')),
    say(T(`You solved this exercise ${days} days ago. Here is a new program with the same idea. Get it right, and the moon turns gold.`,
      `Bu mashqni ${days} kun oldin yechgansiz. Mana shu g'oyadagi yangi dastur. To'g'ri javob bersangiz, oy oltinga aylanadi.`), 'lead'),
    el('ul', { className: 'rules' }, ...[
      [T('One try', 'Bitta urinish'), T('You answer once.', 'Faqat bir marta javob berasiz.')],
      [T('10 minutes', '10 daqiqa'), T('The time goes on when you close or reload the page.', "Sahifani yopsangiz yoki yangilasangiz ham vaqt to'xtamaydi.")],
      [T('Nothing to lose', "Hech narsa yo'qolmaydi"), T('Wrong? The moon stays half lit, and you get a new question tomorrow.', "Xato bo'lsa, oy yarim yorug'ligicha qoladi, ertaga yangi savol olasiz.")],
    ].map(([a, b]) => el('li', {}, tx(el('strong'), a), tx(el('span'), b)))),
    el('div', { className: 'links' }, button(T('Start', 'Boshlash'), () => ask(what), 'go'), link(T('Not now', 'Hozir emas'), './', 'plain')));
}

async function ask(what) {
  show('front', null, say(T('Getting your question…', 'Savolingiz olinmoqda…'), 'lead'));
  let q;
  try { q = await keyed('ask_gold', { p_what: what }); } catch (e) { return trouble(e, () => ask(what)); }
  if (!q) return signIn();
  if (q.status !== 'ok') return load(); // asked in another tab, or its time has just run out
  question(q);
}

function question(q) {
  const ends = Date.now() + q.left * 1000, sky = moon(); // a date, not a count: it stays right when the computer sleeps
  const input = el('input', { className: 'code', maxLength: 200, autocomplete: 'off', spellcheck: false });
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  const clock = el('p', { className: 'left' }), message = el('p', { className: 'fb' }), answer = button(T('Answer', 'Javob berish'), () => send(false), 'go');
  message.setAttribute('role', 'status');
  let busy = false;

  async function send(over) {
    if (busy) return;
    if (!over && !input.value.trim() && Date.now() < ends) { tx(message, T('Write the output first.', 'Avval natijani yozing.')); return input.focus(); }
    busy = answer.disabled = input.readOnly = true;
    tx(message, T('Checking…', 'Tekshirilmoqda…'));
    try {
      const reply = await keyed('answer_gold', { p_try: q.try, p_answer: input.value.replace(/[‘’“”]/g, "'") }); // an iPhone types curly quotes
      return reply ? result(q, reply, sky) : signIn();
    } catch (e) {
      busy = answer.disabled = input.readOnly = false;
      if (e.message === 'bad_group') return closed();
      if (e.message === 'bad_key') return signIn();
      if (e.message === 'bad_input') { // only brackets or quotes; or this clock is ahead of the server's
        if (Date.now() >= ends) return setTimeout(() => send(true), 1000);
        tx(message, T('Write the output first.', 'Avval natijani yozing.'));
        return input.focus();
      }
      tx(message, T('The server did not reply, so your answer may not have arrived. Keep this page open and send it again.',
        "Server javob bermadi, javobingiz yetib bormagan bo'lishi mumkin. Sahifani yopmang va uni qayta yuboring."));
      tx(answer, T('Send again', 'Qayta yuborish'));
    }
  }
  function tick() {
    const left = Math.max(0, Math.ceil((ends - Date.now()) / 1000)), minutes = Math.ceil(left / 60), soon = left <= 60;
    tx(clock, !left ? T('The time is over', 'Vaqt tugadi') : soon ? T(`${left} seconds left`, `${left} soniya qoldi`) : T(`${minutes} minutes left`, `${minutes} daqiqa qoldi`));
    clock.classList.toggle('soon', soon);
    sky.set({ left: left / TIME, soon });
    if (!left) { clearInterval(timer); send(true); }
  }
  input.onkeydown = e => { if (e.key === 'Enter') send(false); };
  show('asking', sky, crumb(q.what), clock, title('h2', heading('predict')), el('div', { className: 'win' }, el('pre', {}, ...colored(q.code))),
    el('label', {}, tx(el('span'), T('Output', 'Natija')), input),
    ...(q.lines > 1 ? [say(T(`${q.lines} lines: write them one after another, with a space between.`, `${q.lines} qator: ularni orasida bo'sh joy qoldirib, ketma-ket yozing.`), 'hint')] : []),
    el('div', { className: 'panel' }, message, el('div', { className: 'row' }, answer)));
  timer = setInterval(tick, 1000);
  tick();
  input.focus({ preventScroll: true });
}

// `wrote`: the answer the server kept. After a lost reply it can differ from what is in the box.
function result(q, { status, prints, wrote, gold, of, held }, sky) {
  const typed = wrote || '';
  const right = status === 'right', e = exerciseOf(q.what), more = state.ready.filter(r => r.what !== q.what).length;
  const rows = [...(typed.trim() ? [[T('You wrote', 'Siz yozdingiz'), typed]] : []), [T('It prints', 'Dastur chiqaradi'), prints]];
  const verdict = tx(el('strong', { className: right ? 'ok' : 'no' }), right ? T('✓ Right. This moon is gold.', "✓ To'g'ri. Bu oy endi oltin.")
    : status === 'late' ? T('✗ The 10 minutes are over', '✗ 10 daqiqa tugadi') : T('✗ Not this time', "✗ Bu safar bo'lmadi"));
  const said = el('p', { className: 'fb' });
  said.setAttribute('role', 'status');
  show('done', sky, crumb(q.what), title('h2', heading('predict')), el('div', { className: 'win' }, el('pre', {}, ...colored(q.code))),
    el('div', { className: `panel ${right ? 'right' : 'wrong'}` }, said,
      ...(right ? [
        ...(held && e ? [say(T(`You hold ${e.skill.name.en}: ${LEVELS[held.level].en}. Rank ${held.rank} of 24.`, `${e.skill.name.uz}: ${LEVELS[held.level].uz} darajasi sizniki. Unvon: 24 dan ${held.rank}.`), 'held')] : []),
        ...(e ? [say(T(`${e.skill.name.en}: ${gold} of ${of} moons are gold. A gold moon stays gold.`, `${e.skill.name.uz}: ${of} ta oydan ${gold} tasi oltin. Oltin oy oltinligicha qoladi.`))] : []),
      ] : [
        el('dl', { className: 'both' }, ...rows.flatMap(([name, text]) => [tx(el('dt'), name), el('dd', { textContent: text })])),
        say(T('The moon stays half lit. A new question is ready tomorrow.', "Oy yarim yorug'ligicha qoladi. Yangi savol ertaga tayyor bo'ladi.")),
      ]),
      el('div', { className: 'row' }, more ? button(T(`Next gold question (${more} ready)`, `Keyingi oltin savol (${more} ta tayyor)`), load, 'go') : link(T('Main page', 'Bosh sahifa'), './', 'btn go'),
        ...(right || !e ? [] : [link(T('Solve the exercise again', 'Mashqni qayta yechish'), e.url, 'btn')]))));
  said.append(verdict); // after it is on the page, so that a screen reader says it
  if (right) requestAnimationFrame(() => sky.set({ gold: true }));
}

load();
