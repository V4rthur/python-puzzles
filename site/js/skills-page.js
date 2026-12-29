// The main page of a student who has signed in: first the rank scene (rank-view.js), and for each skill a page with a short program whose hills
// are seen from above while it runs and then from the side. Addresses: ./ the rank scene, ./#count a skill, ./#class the lessons from class.
// Everything but the hills is ordinary text and links. Nothing is drawn while a skill's page is still.
import { T, el, fill, tx } from './ui.js';
import { coloredLines } from './highlight.js';
import { rowOf } from './lessons.js';
import { PATH, skillUrl } from './skills.js';
import { LEVELS, SAYS, rowsOf, isOver, firstIn, onward, loadLevel, saveLevel } from './levels.js';
import { SCENES } from './skill-scenes.js';
import { turning } from './turn.js';
import { scene, setData, openRank, leaveRank, redraw } from './rank-view.js';

const root = document.documentElement, phone = matchMedia('(max-width: 859px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2;
const icon = d => { const box = el('span', { className: 'ico' }); box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return box; }; // only the two below
const link = (className, href, text) => tx(el('a', { className, href }), text);

const picture = el('div', { className: 'picture' }), canvas = el('canvas'), ghost = el('canvas', { className: 'ghost' }), marks = el('div', { className: 'marks' });
const heading = el('div', { className: 'heading' }), work = el('section', { className: 'work' }), names = el('nav', { className: 'names' });
const turn = el('button', { type: 'button', className: 'turn' }), again = el('button', { type: 'button', className: 'again' }, icon('M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 3.5v4.2h4.2'));
const painter = turning(canvas);
picture.append(canvas, ghost, marks);
picture.setAttribute('aria-hidden', 'true'); // the program and its output say the same in words
heading.setAttribute('aria-live', 'polite');
names.setAttribute('aria-label', "Eight skills / Sakkizta ko'nikma");
again.title = 'Run it again / Qayta ishga tushirish';
again.setAttribute('aria-label', again.title);

// What home.js gives: { solved: { cut: [true, false, …], … }, last (a skill id or null), note, gaps (nodes or null), lessons() (the list as a node) }.
let data, chosen, now = null;
const skill = id => PATH.find(s => s.id === id), done = id => data.solved[id].filter(Boolean).length;
// Continue: the first exercise of the level that is not solved; in a finished level the first one.
const start = id => firstIn(skill(id), loadLevel(), data.solved[id]);
const open = id => skillUrl(skill(id), skill(id).exercises[start(id)]);

/* The eight names. */
const ROWS = {};
for (const { id, name } of PATH) {
  const row = ROWS[id] = el('a', { href: `#${id}` }, tx(el('b'), name), el('em'));
  names.append(row);
}
names.onkeydown = e => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], from = PATH.findIndex(s => ROWS[s.id] === document.activeElement);
  if (!by || from < 0) return;
  e.preventDefault();
  const { id } = PATH[(from + by + 8) % 8];
  location.hash = id;
  ROWS[id].focus();
};

/* A skill: its question, program, output, progress and links. */
let lines, bar, held, outs, tags, steps;
function card(id) {
  now = SCENES[id];
  const colored = coloredLines(now.code);
  held = now.items.flatMap(i => colored[i]).filter(x => x.className === 'tk-str' || x.className === 'tk-num'); // the values, so that the one in hand can be marked
  lines = colored.map(nodes => el('span', { className: 'line' }, ...nodes));
  bar = el('i', { className: 'bar' });
  outs = now.out.map(([, text]) => el('span', { textContent: text }));
  steps = el('div');
  fill(heading, back(), el('h2', {}, tx(el('span'), skill(id).name), again), tx(el('p', { className: 'ask' }), now.ask));
  fill(work, el('div', { className: 'card' }, el('pre', { className: 'code' }, bar, ...lines),
    el('div', { className: 'out' }, tx(el('span', { className: 'cap' }), T('Output', 'Natija')), el('pre', {}, ...outs))), steps);
  progress(id);
  tags = now.words(0).map(() => ({ big: el('b'), name: el('i') }));
  fill(marks, ...tags.flatMap(t => [t.big, t.name]), ...(now.hoop ? [el('i', { className: 'hoop', textContent: now.hoop.text })] : []));
}
function progress(id) {
  const it = skill(id), solved = data.solved[id], level = loadLevel(), i = start(id), rows = rowsOf(it, level), n = rows.length, at = rows.indexOf(i) + 1;
  const over = isOver(it, level, solved), to = over ? onward(it, level, solved) : -1, { number } = rowOf(it.exercises[i].quiz);
  const choose = next => { saveLevel(next); progress(id); steps.querySelectorAll('.levels button')[next].focus(); };
  const tabs = el('div', { className: 'levels' }, ...LEVELS.map((name, k) => {
    const mine = rowsOf(it, k), parts = el('span', { className: 'parts' }, ...mine.map(j => el('i', { className: solved[j] ? 'y' : j === i ? 'next' : '' })));
    const tab = el('button', { type: 'button', onclick: () => choose(k) },
      el('span', { className: 'name' }, tx(el('span'), name), el('em', { textContent: `${mine.filter(j => solved[j]).length}/${mine.length}` })), parts);
    tab.setAttribute('aria-pressed', String(k === level));
    return tab;
  }));
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Level / Daraja');
  const where = tx(el('p', { className: 'where' }), !over ? T(`Exercise ${at} of ${n}${number ? ` · from lesson ${number}` : ''}`, `${n} ta mashqdan ${at}-si${number ? ` · ${number}-darsdan` : ''}`)
    : n > 1 ? T(`All ${n} solved. `, `${n} tasi ham yechilgan. `) : T('Solved. ', 'Yechilgan. '));
  if (to >= 0) where.append(link('', open(id), T('Practise again', 'Yana mashq qilish')));
  fill(steps, tabs, tx(el('p', { className: 'says' }), SAYS[level]), el('div', { className: 'acts' },
    to >= 0 ? tx(el('button', { type: 'button', className: 'cta', onclick: () => choose(to) }), T(`Go on to ${LEVELS[to].en}`, `${LEVELS[to].uz} darajaga o'tish`))
      : link('cta', open(id), over ? T('Practise again', 'Yana mashq qilish') : at > 1 ? T('Continue', 'Davom etish') : T('Start', 'Boshlash')),
    link('plain', it.learn, T('Learn', "O'rganish"))), where);
}
const back = () => { const node = link('back', '#', T('All eight skills', "Sakkizala ko'nikma")); node.prepend(icon('M14.5 5.5L8 12l6.5 6.5')); return node; };
again.onclick = () => play(false);

function classes() {
  now = null;
  fill(heading, back(), tx(el('h2'), T('Lessons from class', 'Darsdagi mavzular')), tx(el('p', { className: 'ask' }), T('In the order of the course.', 'Kurs tartibida.')));
  fill(work, data.lessons());
}

/* Drawing. `shot`: what is on the screen; `ghost`: a copy of what it was before, which fades out; `view`: 1 from straight above, 0 from the side. */
const HOLD = 350, TILT = 1500, ends = () => now.end + HOLD + TILT; // when the program has ended, the view tilts
let box, shot = null, run = 0, moving = false, view = 1, cost = 0; // cost: how long a drawing takes, in ms
const slow = () => cost > 30; // then one picture fades into the next, instead of a tilt that stutters
function leave() {
  if (!shot || calm.matches) return;
  painter.copy(ghost);
  ghost.classList.remove('gone');
  void ghost.offsetWidth; // starts its animation over
  ghost.classList.add('gone');
}

// One moment: `t` ms into the program, `k` of the way in, seen from `v`.
function frame(t, k, v) {
  view = v;
  const at = now.line(t), item = now.item(t), over = t >= now.end;
  bar.style.transform = `translateY(${at * 100}%)`;
  lines.forEach((l, i) => { l.classList.toggle('at', i === at); l.classList.toggle('has', !over && Boolean(held[item]) && l.contains(held[item])); });
  held.forEach((x, i) => x.classList.toggle('in', !over && i === item));
  outs.forEach((x, i) => x.classList.toggle('on', t >= now.out[i][0]));
  work.classList.toggle('over', over);
  turn.classList.toggle('on', t >= ends());
  tx(turn, v < .5 ? T('See it from above', "Yuqoridan ko'rish") : T('See it from the side', "Yondan ko'rish"));
  shot = { ...now, hills: now.hills(t), amount: ease(k) };
  const from = performance.now();
  painter.draw(shot, v);
  cost += (performance.now() - from - cost) * .15;
  labels(t, k, v);
}
// A number stands in the middle of its rings. When the view tilts, it rises above the top, or sinks below the foot where a ring hangs in the air.
function labels(t, k, v) {
  const unit = painter.scale(), rise = 1 - v ** 3;
  marks.style.opacity = clamp(k * 2 - 1);
  now.words(t).forEach((word, i) => {
    const { big, name } = tags[i], p = painter.where(shot, word.place), said = word.name.en || word.name;
    const size = Math.max(phone.matches ? 12 : 14, mix(Math.min(word.size[1] * unit, p.hole * 1.3), word.size[0] * unit, rise));
    if (big.textContent !== word.big) big.textContent = word.big;
    if (name.dataset.is !== said) { name.dataset.is = said; if (word.name.en) tx(name, word.name); else fill(name, said); }
    name.classList.toggle('mono', !word.name.en);
    for (const node of [big, name]) { node.classList.toggle('off', word.on === false); node.style.left = `${p.x}px`; }
    big.style.fontSize = `${size}px`;
    big.style.top = `${now.hoop ? mix(p.y, p.foot + size * .5 + 4, rise) : p.top - (size * .5 + 6) * rise}px`;
    name.style.top = `${p.foot + 8}px`;
  });
  const hoop = marks.querySelector('.hoop');
  if (hoop) { const p = painter.where(shot, 2); hoop.style.left = `${p.x}px`; hoop.style.top = `${p.hoop - 22}px`; }
}

// Calls `tick` with the time since the first picture (also in a tab opened in the background) until it says there is no more, or something else starts.
function animate(tick) {
  const mine = ++run;
  let from;
  const next = time => {
    if (mine !== run) return;
    if (from === undefined) from = time;
    moving = tick(time - from);
    if (moving) requestAnimationFrame(next);
  };
  moving = true;
  requestAnimationFrame(next);
}
// Shows one moment and stays there.
const rest = v => { run++; moving = false; frame(ends(), 1, v); };
// First the picture changes, then the program runs while we look from above, then the view tilts. `change`: another skill, not the same one again.
function play(change = true) {
  const before = change ? 1 : view, wait = change ? 1150 : 850;
  if (calm.matches) return rest(0);
  animate(past => {
    const k = change ? Math.min(1, past / 900) : 1, first = ease(clamp(past / (change ? 900 : 700)));
    const t = clamp((past - wait) / ends()) * ends(), tilt = clamp((t - now.end - HOLD) / TILT);
    if (tilt && view === 1 && slow()) { leave(); frame(ends(), 1, 0); return false; }
    frame(t, k, tilt ? 1 - ease(tilt) : mix(before, 1, first));
    return t < ends();
  });
}
// The button: the same hills from the other side.
turn.onclick = () => {
  const from = view, goal = view < .5 ? 1 : 0;
  if (calm.matches || slow()) { leave(); return rest(goal); }
  animate(past => { const k = clamp(past / 1100); frame(ends(), 1, mix(from, goal, ease(k))); return k < 1; });
};
/* Where everything stands: the eight names and the drawing. */
function place() {
  const W = picture.clientWidth, H = picture.clientHeight, small = phone.matches, side = small ? 6 : Math.max(40, W / 2 - 648), slot = (W - side * 2) / 8;
  const left = small ? 0 : heading.offsetLeft + work.offsetWidth + 44, stage = small ? { x: 0, y: 4, w: W, h: H - 4 } : { x: left, y: 8, w: W - left - side, h: H - 118 };
  box = { width: W, height: H, ratio: Math.min(devicePixelRatio || 1, 1.5), dark: root.dataset.theme === 'dark', rose: { x: 0, y: 0, r: 1 }, stage }; // no flower here
  painter.fit(box);
  const set = (node, x, y, width = '') => { node.style.left = small ? '' : `${x}px`; node.style.top = small ? '' : `${y}px`; node.style.width = small ? '' : width; };
  PATH.forEach(({ id }, i) => {
    const row = ROWS[id];
    row.className = chosen === id ? 'on' : '';
    if (chosen === id) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current');
    set(row, side + slot * (i + .5), H - 92, `${slot - 6}px`);
  });
  set(turn, stage.x + stage.w / 2, H - 132);
}
// New answers, size, theme or language: everything stands where it belongs, and what is moving goes on.
function settle() {
  if (!picture.isConnected || !skill(chosen)) return;
  place();
  if (!moving) frame(ends(), 1, view);
}

// Opens what the address says. An unknown address is the rank scene.
function go() {
  const id = location.hash.slice(1), was = chosen, inside = heading.contains(document.activeElement);
  chosen = id === 'class' || skill(id) ? id : null;
  leaveRank();
  if (skill(was) && skill(chosen)) leave(); else shot = null;
  picture.parentNode.dataset.view = !chosen ? 'flower' : chosen === 'class' ? chosen : 'skill';
  document.body.classList.toggle('ranked', !chosen);
  turn.classList.remove('on');
  run++; moving = false;
  if (chosen === 'class') return classes();
  if (!chosen) { now = null; openRank(was); } else {
    card(chosen);
    if (!shot) view = 1;
    place();
    play();
  }
  if (!chosen && inside) scene.querySelector('.rank-skill .note a').focus({ preventScroll: true }); // "All eight skills" has gone, with the keyboard's place on it
}

// Draws the page, or, when it is already there, only what is new: a sync must not start an animation over.
export function showSkills(app, next) {
  const fresh = !picture.isConnected;
  data = next;
  for (const { id } of PATH) { const k = done(id), n = data.solved[id].length; tx(ROWS[id].lastChild, T(`${k} of ${n}`, `${n} tadan ${k}`)); }
  if (fresh) { leaveRank(true); fill(app, picture, scene, heading, work, names, turn); }
  setData(next, fresh);
  if (fresh) { shot = null; chosen = undefined; go(); }
  else if (chosen === 'class') classes();
  else if (chosen) { progress(chosen); settle(); }
}

addEventListener('hashchange', () => { if (picture.isConnected) { go(); scrollTo(0, 0); } });
let later, wide = innerWidth;
addEventListener('resize', () => {
  if (phone.matches && innerWidth === wide) return; // a phone's address bar changes only the height
  wide = innerWidth;
  clearTimeout(later);
  later = setTimeout(() => { settle(); redraw(); }, 150);
});
new MutationObserver(() => { settle(); redraw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-lang'] });
document.fonts.load('16px Figtree').then(settle, () => {}); // names have another width in the font that shows first
// The theme animation copies the page once in each theme (vendor/ink/capture). A canvas is copied as it is, so the copy gets its own drawing.
document.addEventListener('ink-copy', ({ detail: { doc, theme } }) => {
  const twin = doc.querySelector('.picture canvas');
  if (!twin || !shot || !skill(chosen)) return;
  const other = turning(twin);
  other.fit({ ...box, dark: theme === 'dark' });
  other.draw(shot, view);
});
