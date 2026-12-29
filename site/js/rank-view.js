// The first screen of the main page: the rank scene. orbit.js draws it; here are the words beside it, what the buttons open, and what is asked
// from the database. Everything the picture shows also stands here as text. Design: docs/superpowers/specs/2026-12-29-clans-ranks-design.md
import { T, el, fill, tx } from './ui.js';
import { LESSONS } from './lessons.js';
import { PATH, skillUrl } from './skills.js';
import { LEVELS } from './levels.js';
import { GOLD_SKILLS } from './gold-model.js';
import { storage, getStudent, dataKey } from './store.js';
import { keyed } from './account.js';
import { blossom, letGo } from './hero.js';
import { readMe, skillsOf, nextOf, rankOf, newGold, remember, recall } from './rank-model.js';
import { mount, show, pick, unfold, renew, gild, rest, middle, petals } from './orbit.js';

const root = document.documentElement, link = (className, href, text) => tx(el('a', { className, href }), text);
const orbit = el('div', { className: 'orbit' }), now = el('p', { className: 'rank-now' }), choice = el('div', { className: 'rank-pick' }), panel = el('section', { className: 'rank-skill' });
const acts = el('div', { className: 'rank-acts' }), letter = el('div', { className: 'rank-letter' }), foot = el('div', { className: 'rank-foot' });
now.setAttribute('role', 'status');
choice.setAttribute('role', 'group');
choice.setAttribute('aria-label', "Eight skills / Sakkizta ko'nikma");
export const scene = el('section', { className: 'rank' }, orbit,
  el('div', { className: 'rank-words' }, tx(el('h1'), T('Your skills,\nin orbit', "Ko'nikmalaringiz\norbitada")), now, choice, panel, acts, letter), foot);
mount(orbit, choose);

// `mine`: what the database said last. `skills`: what is true now, `drawn`: what the picture shows, both as text to compare.
let data, owner = null, mine = null, skills, facts = '', drawn = '', arm = -1, touched = false, earned = null;
let open = false, turn = 0, ready = Promise.resolve(); // `ready`: when the picture has finished moving
let kept = null, news = null; // `kept`: the reply this browser remembers; `news`: the moon that turned gold since then, until its spark has been seen
const here = () => open && scene.isConnected;
const place = () => { const s = getStudent(); return s ? dataKey(s, 'rank') : ''; };
function keep() { news = null; if (mine && owner && owner === place()) remember(storage, getStudent(), kept = mine); } // not after "Not you?"
// Writes a part again only when it says something else: the keyboard's place, or a press that has begun, would go with the old one.
const wrote = new Map();
function put(node, says, make) { const text = JSON.stringify(says); if (wrote.get(node) !== text) { wrote.set(node, text); fill(node, ...make()); } }

fill(choice, ...PATH.map((p, i) => tx(el('button', { type: 'button', onclick: () => choose(i) }), p.name)));

const KIND = [T('not solved', 'yechilmagan'), T('solved', 'yechilgan'), T('gold', 'oltin')], LOOK = ['', 'half', 'gold'];
function words() {
  const s = skills[arm], skill = PATH[arm], next = nextOf(s), rank = rankOf(mine), lang = root.dataset.lang === 'uz' ? 'uz' : 'en';
  const said = earned ? T(`${PATH[earned.skill].name.en}: ${LEVELS[earned.level].en} is yours now.`, `${PATH[earned.skill].name.uz}: ${LEVELS[earned.level].uz} daraja endi sizniki.`)
    : skills.every(x => x.moons.every(l => l.every(k => k === 2))) ? T('Every moon is gold.', 'Barcha oylar oltin.')
    : T('Solve an exercise and its moon lights up. Still know it 7 days later, and it turns gold.', "Mashqni yeching, uning oyi yorishadi. 7 kundan keyin ham bilsangiz, u oltinga aylanadi.");
  const number = l => el('span', { className: rank === null ? 'no wait' : 'no' }, ...(l === 'en' ? ['Rank ', el('b', { textContent: rank || 0 }), ' of 24'] : ['Unvon: 24 dan ', el('b', { textContent: rank || 0 })]));
  put(now, [rank, said], () => ['en', 'uz'].map(l => el('span', { className: l, lang: l }, number(l), el('span', { className: 'said', textContent: said[l] }))));
  [...choice.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === arm)));
  let k = 0;
  put(panel, [lang, s], () => [tx(el('h2'), s.name),
    el('ul', {}, ...s.moons.map((list, l) => el('li', {}, tx(el('span'), LEVELS[l]), ...list.map((kind, j) => {
      const at = s.rows[l][j], moon = el('a', { href: skillUrl(skill, skill.exercises[at]), className: `m ${LOOK[kind]} ${at === next ? 'next' : ''}` }, el('i'));
      moon.title = `${lang === 'uz' ? 'Mashq' : 'Exercise'} ${++k}: ${KIND[kind][lang]}`;
      moon.setAttribute('aria-label', moon.title);
      return moon;
    }), ...(s.held[l] ? [tx(el('em'), T('yours', 'sizniki'))] : [])))),
    el('p', { className: 'note' }, link('', `#${s.id}`, T('How it works', 'Qanday ishlaydi'))),
    tx(el('p', { className: 'note later' }), GOLD_SKILLS.includes(skill) ? T('', '') : T('Gold questions for this skill come later.', "Bu ko'nikmaning oltin savollari keyinroq qo'shiladi."))]);
  const ways = [...(next >= 0 ? [[skillUrl(skill, skill.exercises[next]), T('Solve the next one', 'Keyingisini yechish')]] : []),
    ...(mine && mine.ready ? [['gold.html', T(`Turn one gold (${mine.ready} ready)`, `Bittasini oltin qiling (${mine.ready} ta tayyor)`)]] : [])];
  if (!ways.length) ways.push([skillUrl(skill, skill.exercises[s.rows.flat()[0]]), T('Practise this skill again', "Bu ko'nikmani yana mashq qilish")]);
  put(acts, ways, () => ways.map(([href, text], i) => link(i ? 'outline' : 'cta', href, text)));
}
// What does not depend on the chosen skill.
function around() {
  const before = letter.firstChild, count = LESSONS.filter(l => !l.hidden).length;
  put(letter, [owner, data.note && data.note.textContent], () => (data.note ? [el('details', { className: 'wrote', open: Boolean(before && before.open) }, tx(el('summary'), T('Your teacher wrote to you', "O'qituvchingiz sizga yozdi")), data.note)] : []));
  put(foot, [owner, data.gaps && data.gaps.textContent], () => [link('', 'try-stuck.html', T('Not sure? Find my skill', "Bilmayapsizmi? Ko'nikmamni topish")), link('', '#class', T(`${count} lessons from class`, `${count} ta darsdagi mavzu`)),
    ...(data.gaps ? [data.gaps] : [])]);
}
function choose(i) {
  arm = i; touched = true; earned = null;
  if (drawn) pick(i);
  words();
}

// New facts: the words change at once, the picture when it has finished what it is doing.
function reckon() { skills = skillsOf(data.solved, mine); facts = JSON.stringify(skills); if (arm < 0) arm = first(); }
const first = () => { const last = PATH.findIndex(s => s.id === data.last), left = skills.findIndex(s => nextOf(s) >= 0); return last >= 0 ? last : Math.max(0, left); };
async function refresh() {
  if (!here()) return;
  const id = turn, who = owner;
  words(); around();
  await ready;
  if (id !== turn || !here() || (facts === drawn && !news)) return;
  drawn = facts;
  if (!news) { ready = renew(skills); return; }
  const it = news;
  news = null; // another call must not play it too
  if (!touched && arm !== it.skill) { arm = it.skill; pick(arm); words(); }
  await (ready = new Promise(done => setTimeout(done, 600)).then(() => id === turn && here() ? gild(skills, it) : null));
  if (id !== turn || !here()) { if (!news && owner === who) news = it; return; } // left before the end: it plays at the next opening
  keep();
  if (it.level >= 0) { earned = it; words(); }
}
// Asked on every visit, and when a code was entered. The page does not wait for the reply, and nothing that goes wrong there may show here.
function ask() {
  const who = owner, student = getStudent();
  if (student) keyed('me').then(reply => {
    const next = readMe(reply);
    if (!next || who !== owner || who !== place()) return;
    mine = next;
    news = newGold(kept, next);
    if (!news) keep();
    reckon();
    refresh();
  }).catch(() => {});
}
addEventListener('pageshow', e => { if (e.persisted && data) ask(); }); // back from a gold question

// What home.js gives; `skills-page.js` calls this first, also when another view is open. `fresh`: the page is drawn anew.
export function setData(next, fresh) {
  const student = getStudent(), who = place(), other = who !== owner;
  data = next;
  if (other) { owner = who; news = null; mine = kept = student ? recall(storage, student) : null; arm = -1; touched = false; earned = null; turn++; ready = Promise.resolve(); }
  reckon();
  if (other && open) { leaveRank(); openRank(); } else refresh();
  if (other || fresh) ask();
}
// Opens the view. `from`: the skill whose page was open before, or nothing.
export function openRank(from) {
  const id = ++turn, was = PATH.findIndex(s => s.id === from);
  open = true;
  if (was >= 0) arm = was;
  words(); around();
  drawn = '';
  const draw = () => { show(skills, arm); drawn = facts; };
  if (!document.body.classList.contains('leaving')) { // the words first: on a weak computer the drawing takes a moment
    ready = new Promise(done => setTimeout(done, 30)).then(() => { if (id === turn && here()) { draw(); return unfold(); } });
    if (news) refresh();
    return;
  }
  draw();
  scrollTo(0, 0);
  const star = blossom(middle(), petals());
  if (!star) { ready = unfold(); if (news) refresh(); return; }
  // After a sign-in the star comes down here, and turns into the flower. Everything is drawn already, so nothing holds the star up.
  orbit.classList.add('or-waiting');
  ready = new Promise(done => {
    let past = 0, began, last, opened = false;
    requestAnimationFrame(function tick(time) {
      if (id !== turn) return done();
      if (began === undefined) began = last = time;
      past = Math.max(past + Math.min(50, time - last), time - began - 1200); // a weak computer stops now and then: the star waits and does not jump, but not longer than this in all
      last = time;
      const { opens, over } = star(past);
      if (opens && !opened) { opened = true; orbit.classList.remove('or-waiting'); unfold(true).then(done); }
      if (!over) requestAnimationFrame(tick);
    });
  });
  if (news) refresh();
}
// `landing`: the page is drawn anew, perhaps for the star of a sign-in, which must go on.
export function leaveRank(landing) {
  if (!open) return;
  open = false; turn++; earned = null;
  if (!landing) letGo(true); // a link was pressed while the star was on its way
  orbit.classList.remove('or-waiting');
  rest();
}
// Another size, theme or language.
export function redraw() { if (here() && skills) { words(); show(skills, arm); drawn = facts; } }
