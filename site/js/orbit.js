// The rank scene: the flower in the middle of a slow galaxy. Every petal has an arm, every exercise is a moon on it, and the 24 pieces of the dial are the 24 ranks.
// `skills` comes from rank-model.js: moons are 0 not solved, 1 solved, 2 gold. The words beside the picture are in rank-view.js.
import { LEVELS } from './levels.js';
import { turning, SLOPE } from './turn.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 859px)');
const n = v => v.toFixed(1), chance = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); }; // always the same for the same i
const line = (pts, shut) => `M${pts.map(p => `${n(p[0])} ${n(p[1])}`).join('L')}${shut ? 'Z' : ''}`;
const svg = (more, inside) => `<svg viewBox="0 0 ${W} ${H}" ${more}>${inside}</svg>`;

const R = 256, W = 1262, H = 850, X = 634, Y = 432, BANDS = [[1.33, 1.5], [1.6, 1.95], [2.04, 2.2]], END = 2.24, MID = [1.545, 1.99, 2.24];
const root = document.documentElement, dark = () => (copied || root.dataset.theme) === 'dark', lang = () => root.dataset.lang === 'uz' ? 'uz' : 'en';
const turnOf = i => (i * 45 - 90) * Math.PI / 180, soft = t => 1 - (1 - t) ** 4;
let host, dust, plane, wheel, dial, bloom, over, sparks, beam, near, comet, sheet, painter, quick = null, awake = false, skills = [], arm = 0, run = 0, choose, copied = '';

const on = (a, r) => [X + R * r * Math.cos(a), Y + R * r * SLOPE * Math.sin(a)];
// A place on arm i, `r` petals from the middle, and how near it is.
function spot(i, r) {
  const a = turnOf(i) + (r - 1.06) * .86;
  return [...on(a, r), Math.sin(a) * r];
}
const places = i => skills[i].moons.map((list, l) => list.map((_, k) => BANDS[l][0] + (list.length > 1 ? k / (list.length - 1) : .5) * (BANDS[l][1] - BANDS[l][0]))).flat();
const share = (i, least) => { const all = skills[i].moons.flat(); return all.filter(k => k >= least).length / all.length; };

const names = { dust: 'or-dust', plane: 'or-plane', dial: 'or-dial', bloom: 'or-bloom', arms: 'or-arms', comet: 'or-comet', near: 'or-near', beam: 'or-beam', sparks: 'or-sparks' };
export function mount(node, pressed) {
  host = node; choose = pressed;
  [dust, plane, wheel, near, beam, dial, sparks, bloom, over, comet, sheet] = ['canvas', 'div', 'canvas', 'canvas', 'canvas', 'div', 'div', 'canvas', 'div', 'i', 'canvas'].map(t => document.createElement(t));
  Object.entries({ dust, plane, dial, bloom, arms: over, comet, near, beam, sparks }).forEach(([name, node]) => { node.className = names[name]; });
  const wave = document.createElement('i');
  wave.className = 'or-wave';
  [beam, wave, sparks, comet].forEach(node => node.setAttribute('data-html2canvas-ignore', '')); // not in the copy for the theme animation
  plane.append(beam, wheel, near, wave);
  host.append(dust, plane, dial, bloom, sparks, over, comet); // the petals rise in front of the dial
  painter = turning(sheet);
  over.addEventListener('animationend', e => { if (e.target === over) host.classList.remove('or-opening'); });
  const press = e => { const g = e.target.closest('[data-arm]'); if (g) choose(Number(g.dataset.arm)); return g; };
  over.addEventListener('click', press);
  over.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && press(e)) e.preventDefault(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(list => { shown = list[list.length - 1].isIntersecting; }).observe(host);
}
// The flower on the screen, for the star that flies here after a sign-in.
export function middle() {
  const { left, top } = host.getBoundingClientRect(), k = host.clientWidth / W;
  return { x: left + X * k, y: top + Y * k, r: R * k };
}

export const petals = () => painter.petals();

// What lies in the plane of the orbits: the far dust with the dial's marks, the near dust, which turns faster, and a beam of light.
// Each is drawn once; the browser only turns it.
function paintPlane() {
  const k = host.clientWidth / W, r = R * 2.42, size = Math.round(r * 2 * k), q = Math.min(1.5, devicePixelRatio || 1), ink = dark() ? '#9fb5a8' : '#5d7265', warm = dark() ? '#f6c98a' : '#a8430f';
  Object.assign(plane.style, { left: `${n(X * k - size / 2)}px`, top: `${n(Y * k - size / 2)}px`, width: `${size}px`, height: `${size}px`, transform: `scaleY(${SLOPE.toFixed(4)})` });
  const [g, inner, light] = [wheel, near, beam].map(c => { if (!c) return null; c.width = c.height = size * q; const p = c.getContext('2d'); p.scale(q * k, q * k); p.translate(r, r); return p; });
  g.strokeStyle = ink;
  for (let i = 0; i < 240; i++) {
    const a = i / 240 * 2 * Math.PI, long = i % 30 ? i % 5 ? 1.225 : 1.24 : 1.27;
    g.globalAlpha = i % 5 ? .4 : .8; g.lineWidth = 1 / k;
    g.beginPath(); g.moveTo(R * 1.205 * Math.cos(a), R * 1.205 * Math.sin(a)); g.lineTo(R * long * Math.cos(a), R * long * Math.sin(a)); g.stroke();
  }
  for (let i = 0; i < 1500; i++) {
    const a = chance(i) * 2 * Math.PI, d = 1.28 + chance(i + 4000) * 1.1, s = .8 + chance(i + 90) * 1.3, p = d < 1.8 ? inner : g;
    p.globalAlpha = (.12 + chance(i + 700) ** 2 * .6) * Math.min(1, (2.4 - d) * 3); p.fillStyle = i % 7 ? ink : warm;
    p.beginPath(); p.arc(R * d * Math.cos(a), R * d * Math.sin(a), s, 0, 7); p.fill();
  }
  if (!light) return;
  const glow = light.createRadialGradient(0, 0, R * 1.05, 0, 0, R * 2.36);
  glow.addColorStop(0, dark() ? '#f6b25e' : '#e08a3c'); glow.addColorStop(1, dark() ? '#f6b25e00' : '#e08a3c00');
  light.fillStyle = glow;
  for (let i = 0; i < 90; i++) { // soft at both sides
    light.globalAlpha = Math.sin(Math.PI * (i / 90) ** 1.8) ** 2 * (dark() ? .2 : .26);
    light.beginPath(); light.moveTo(0, 0); light.arc(0, 0, R * 2.36, i * .0125, (i + 1) * .0125 + .001); light.fill();
  }
}
// Dust along the arms, thickest near the flower and warm where moons are gold.
function sow(g, i) {
  const night = dark(), cool = night ? '#9fb5a8' : '#4d6659', tones = night ? ['#f6c98a', '#fff0cf'] : ['#a8430f', '#e08a3c'], gold = share(i, 2);
  for (let j = 0; j < 560; j++) {
    const t = chance(i * 700 + j) ** .8, r = 1.14 + t * 1.2, off = (chance(i * 900 + j + 3) + chance(i * 900 + j + 5) + chance(i * 900 + j + 7) - 1.5) * (.16 + t * .3), [x, y] = spot(i, r), [x2, y2] = spot(i, r + .02);
    const l = Math.hypot(x2 - x, y2 - y) || 1, warm = t < gold, s = .7 + chance(j + i * 13) * 1.3;
    g.globalAlpha = (1 - t * .75) * (.1 + chance(i * 31 + j) * .5) * (warm ? 1 : .55) * (night ? 1 : .8); g.fillStyle = warm ? tones[j % 3 ? 0 : 1] : cool;
    g.fillRect(x - (y2 - y) / l * off * R * .55, y + (x2 - x) / l * off * R * .38, s, s);
  }
}
function dustOn(canvas) {
  const k = host.clientWidth / W, q = Math.min(2, devicePixelRatio || 1), g = canvas.getContext('2d');
  canvas.width = host.clientWidth * q; canvas.height = H * k * q;
  g.scale(q * k, q * k);
  return g;
}
let sowing = 0;
function paintDust() {
  if (!copied) sowing++; // the theme animation's copy leaves the live picture alone
  Object.assign(dust.style, { left: 0, top: 0, width: `${host.clientWidth}px`, height: `${n(H * host.clientWidth / W)}px` });
  const g = dustOn(dust);
  skills.forEach((_, i) => sow(g, i));
}
// The same while something moves: one arm in each picture, on a canvas nobody sees yet.
function renewDust() {
  const spare = document.createElement('canvas'), g = dustOn(spare), id = ++sowing;
  let i = 0;
  requestAnimationFrame(function next() {
    if (id !== sowing || !awake || !host.clientWidth) return; // drawn anew meanwhile, or hidden
    if (i < 8) { sow(g, i++); return requestAnimationFrame(next); }
    const to = dust.getContext('2d');
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.globalAlpha = 1;
    to.clearRect(0, 0, dust.width, dust.height);
    to.drawImage(spare, 0, 0);
  });
}
function paintBloom(amount, from, t) { if (host.clientWidth) { drawBloom(amount, from, t); clearPaper(); } } // no width: the page shows something else
function drawBloom(amount, from, t = 1) {
  const k = host.clientWidth / W, w = R * 2.2 * k, h = R * 1.62 * k;
  Object.assign(bloom.style, { left: `${n((X - R * 1.1) * k)}px`, top: `${n((Y - R * .97) * k)}px`, width: `${n(w)}px`, height: `${n(h)}px` });
  painter.fit({ width: w, height: h, ratio: Math.min(2, devicePixelRatio || 1), dark: dark(), rose: { x: w / 2, y: R * .97 * k, r: R * k }, stage: { x: 0, y: 0, w, h } });
  painter.draw({ home: true, amount, things: skills.map((_, i) => ({ share: share(i, 1), hot: from ? from[i] + (share(i, 2) - from[i]) * t : share(i, 2) })) }, 0);
}
// The drawing comes on plain paper. Paper becomes clear, so the glow and the dial show behind the petals.
function clearPaper() {
  bloom.width = sheet.width; bloom.height = sheet.height;
  const picture = sheet.getContext('2d').getImageData(0, 0, sheet.width, sheet.height), p = picture.data, [red, green, blue] = p;
  for (let i = 0; i < p.length; i += 4) p[i + 3] = Math.min(255, 5 * (Math.abs(p[i] - red) + Math.abs(p[i + 1] - green) + Math.abs(p[i + 2] - blue)));
  bloom.getContext('2d').putImageData(picture, 0, 0);
}

function moon(kind, next) {
  const rings = next ? '<circle class="or-ring" r="17"/>' : '';
  if (kind === 2) return `${rings}<circle fill="url(#or-glow)" r="25"/><circle fill="url(#or-gold)" r="9.8"/><circle class="or-pit" cx="3" cy="2.4" r="1.7"/><circle class="or-pit" cx="-2.6" cy="4" r="1.1"/><circle class="or-pit" cx="1" cy="-4" r="1.3"/>`;
  return `${rings}<circle class="or-dark" fill="url(#or-night)" r="9"/>${kind ? '<path fill="url(#or-bone)" d="M0 -9A9 9 0 0 1 0 9A3.4 9 0 0 0 0 -9Z"/>' : ''}`;
}
// A long name goes on two lines, split where they come out most even.
function lines(name) {
  const words = name.split(' ');
  if (name.length < 15 || words.length < 2) return [name];
  let best = [name], size = 99;
  for (let i = 1; i < words.length; i++) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], wide = Math.max(...two.map(s => s.length)); if (wide < size) { size = wide; best = two; } }
  return best;
}
// Every name is centred on the end of its arm: above it at the back and on the left, below it at the front, always as far away.
function label(i) {
  const [x, y, z] = spot(i, END), two = lines(skills[i].name[lang()]), top = z < 0 || i === 4 ? y - 26 - (two.length - 1) * 24 : y + 40;
  return `<text class="or-name" text-anchor="middle">${two.map((s, k) => `<tspan x="${n(x)}" y="${n(top + k * 24)}">${s}</tspan>`).join('')}</text>`;
}
function segment(i, l) {
  const from = turnOf(i) + (l * 14 - 20.5) * Math.PI / 180, arc = r => Array.from({ length: 7 }, (_, k) => on(from + k / 6 * 13 * Math.PI / 180, r));
  return line([...arc(1.105), ...arc(1.165).reverse()], true);
}
const called = ({ name, held }) => { const many = held.filter(Boolean).length; return `${name[lang()]}: ${lang() === 'uz' ? `3 darajadan ${many} tasi sizniki` : `${many} of 3 levels yours`}`; };
function chart() {
  const focused = over.contains(document.activeElement);
  const defs = `<defs>${[['night', '.36', '.3', '.9', '--night-a', '--night-b'], ['bone', '.5', '.3', '.9', '--lit-a', '--lit-b'], ['gold', '.38', '.32', '.8', '--gold-a', '--gold-b'], ['glow', '.5', '.5', '.5', '--glow-a', '--glow-0'], ['pool', '.5', '.5', '.5', '--pool', '--glow-0']]
    .map(([id, x, y, r, a, b]) => `<radialGradient id="or-${id}" cx="${x}" cy="${y}" r="${r}"><stop offset="0" style="stop-color:var(${a})"/><stop offset="1" style="stop-color:var(${b})"/></radialGradient>`).join('')}</defs>`;
  let s = '', under = `${defs}<ellipse cx="${X}" cy="${Y}" rx="${R * 2.2}" ry="${R * 1.3}" fill="url(#or-pool)"/>`;
  const oval = r => `<ellipse class="or-orbit" cx="${X}" cy="${Y}" rx="${n(R * r)}" ry="${n(R * r * SLOPE)}"/>`;
  // The names of the levels stand on one straight line from the middle, between two arms.
  MID.forEach((r, i) => { const [x, y] = on(1.395, r); under += oval(r); s += `<text class="or-level" x="${n(x)}" y="${n(y + 5)}">${LEVELS[i][lang()]}</text>`; });
  skills.forEach(({ held }, i) => held.forEach((h, l) => { under += `<path class="or-seg ${h ? 'or-held' : ''}" d="${segment(i, l)}"/>`; }));
  skills.forEach(({ moons }, i) => {
    const all = moons.flat(), next = i === arm ? all.indexOf(0) : -1;
    s += `<g class="or-arm ${i === arm ? 'or-on' : ''}" data-arm="${i}" tabindex="0" role="button" aria-pressed="${i === arm}" aria-label="${called(skills[i])}"><path class="or-grab"/><path class="or-way"/>${all.map((k, j) => `<g data-moon>${moon(k, j === next)}</g>`).join('')}${label(i)}</g>`;
  });
  dial.innerHTML = svg('aria-hidden="true"', under);
  over.innerHTML = svg(`role="group" aria-label="${lang() === 'uz' ? "Sakkizta ko'nikma" : 'Eight skills'}"`, defs + s);
  const size = phone.matches ? 1.35 : 1;
  over.querySelectorAll('[data-arm]').forEach((g, i) => {
    const d = line(Array.from({ length: 40 }, (_, k) => spot(i, 1.18 + k * (END - 1.18) / 39))), moons = g.querySelectorAll('[data-moon]');
    g.querySelectorAll('path[class]:not([d])').forEach(p => p.setAttribute('d', d));
    places(i).forEach((r, k) => {
      const [x, y, z] = spot(i, r), [x2, y2] = spot(i, r + .01);
      moons[k].setAttribute('transform', `translate(${n(x)} ${n(y)}) rotate(${n(Math.atan2(y2 - y, x2 - x) * 180 / Math.PI)}) scale(${((.78 + (z + 2.1) / 4.2 * .5) * size).toFixed(2)})`); // moons in front are larger
    });
  });
  if (focused) over.querySelector(`[data-arm="${arm}"]`).focus({ preventScroll: true }); // the keyboard's place went with the old drawing
}
// Calls `step` with 0 to 1 until the time is over, or something else begins: then the answer is false.
function play(ms, step) {
  const id = ++run, from = performance.now();
  return new Promise(done => requestAnimationFrame(function tick(now) {
    if (id !== run) return done(false);
    const t = Math.min(1, Math.max(0, (now - from) / ms));
    step(t);
    if (t < 1) requestAnimationFrame(tick); else done(true);
  }));
}
const still = () => calm.matches || !sparks.animate;
const stop = () => { run++; host.classList.remove('or-opening'); comet.style.opacity = 0; };
// Light runs out of the flower along every arm, behind the moons; on the chosen arm it is brighter and stops at the next exercise.
// The clock of the page places them, so nothing jumps when another arm is chosen.
const TRIP = 6400;
let first = -TRIP; // when the first light leaves; after an opening they set out one by one
let lights = []; // for each arm its light, where it stops and its animation: to start these is slow, so only what is new gets another one
const leaves = i => first + ((i * 3) % 8) * TRIP / 8;
function flow() {
  const k = host.clientWidth / W, now = skills[arm].moons.flat().indexOf(0), ring = sparks.querySelector('b');
  if (ring) ring.remove();
  if (still()) { sparks.textContent = ''; lights = []; return; }
  if (now >= 0) { // the ring that calls from the next exercise; in the drawing itself it would have everything painted again
    const ring = document.createElement('b'), [x, y, z] = spot(arm, places(arm)[now]), size = 34 * k * (.78 + (z + 2.1) / 4.2 * .5) * (phone.matches ? 1.35 : 1);
    ring.style.cssText = `left:${n(x * k - size / 2)}px;top:${n(y * k - size / 2)}px;width:${n(size)}px;height:${n(size)}px`;
    sparks.append(ring);
  }
  skills.forEach((s, i) => {
    const far = i === arm && now >= 0 ? places(i)[now] : END, key = `${far} ${k}`, many = 12;
    let light = lights[i];
    if (!light || light.key !== key) {
      if (light) light.node.remove();
      const node = document.createElement('i');
      sparks.append(node);
      const steps = Array.from({ length: many + 1 }, (_, j) => {
        const t = j / many, [x, y, z] = spot(i, 1.18 + (far - 1.18) * t * (2 - t));
        return { offset: t * .72, opacity: Math.min(1, t * 6, (1 - t) * 5), transform: `translate(${n(x * k)}px, ${n(y * k)}px) scale(${(.75 + (z + 2.1) / 4.2 * .5).toFixed(2)})` };
      });
      light = lights[i] = { key, node, run: node.animate([...steps, { ...steps[many], offset: 1 }], { duration: TRIP, iterations: Infinity }) };
    }
    light.node.className = i === arm ? 'or-on' : '';
    if (light.from !== leaves(i)) light.run.startTime = light.from = leaves(i);
  });
}
// The petals breathe. A quick computer draws them again, half as often as the screen can show; elsewhere the finished picture is only stretched a little (.or-breath).
let shown = true;
function breathe() {
  const id = ++run, from = performance.now(); // first, so that an earlier loop always ends
  host.classList.toggle('or-breath', !quick && !still());
  if (!quick || still()) return;
  let odd = false;
  requestAnimationFrame(function tick(now) {
    if (id !== run || !host.isConnected) return; // the page shows something else
    odd = !odd;
    if (odd && shown) paintBloom(1 - .11 * (1 - Math.cos((now - from) / 7000 * 2 * Math.PI)));
    requestAnimationFrame(tick);
  });
}
export function show(next, chosen) { stop(); awake = true; skills = next; arm = chosen; chart(); first = -TRIP; judge(); paintDust(); paintPlane(); flow(); breathe(); }
// Another arm: only its colours and the ring round the next exercise change.
export function pick(chosen) {
  stop();
  arm = chosen;
  moons(skills);
  if (quick) paintBloom(1);
  flow(); breathe();
}
// Puts right what `chart` drew: the moons that are others than in `old`, the ring, the chosen arm.
function moons(old) {
  over.querySelectorAll('[data-arm]').forEach((g, i) => {
    const all = skills[i].moons.flat(), was = old[i].moons.flat(), now = i === arm ? all.indexOf(0) : -1;
    g.querySelectorAll('[data-moon]').forEach((node, k) => { if (all[k] !== was[k] || (k === now) !== Boolean(node.querySelector('.or-ring'))) node.innerHTML = moon(all[k], k === now); });
    g.classList.toggle('or-on', i === arm);
    g.setAttribute('aria-pressed', String(i === arm));
    g.setAttribute('aria-label', called(skills[i]));
  });
}
// The view is hidden: nothing goes on behind it.
export function rest() { stop(); awake = false; sparks.textContent = ''; lights = []; }
// Draws the petals and, once, finds out how fast this computer is. The first drawing also works out their shapes, so a slow one is measured again.
function judge() {
  const time = () => { const from = performance.now(); paintBloom(1); return performance.now() - from; };
  let least = time();
  if (quick !== null) return;
  for (let i = 0; i < 2 && least >= 12 && least < 80; i++) least = Math.min(least, time());
  quick = least < 12;
}
// The arms turn into place as one finished picture, drawn by `show` before. Only on a quick computer are the petals drawn again and again
// while they rise; elsewhere they fade in. The answer comes when everything stands, or false when something else began.
// `landing`: the star turns into the petals itself (hero.js); the drawn ones only appear behind it when it is done.
export async function unfold(landing) {
  if (still() || document.hidden) return true;
  stop();
  if (!landing) host.offsetWidth; // so that the animation starts again
  host.classList.add('or-opening');
  host.classList.toggle('or-landing', Boolean(landing));
  first = performance.now() + 2200;
  flow();
  host.classList.remove('or-breath'); // else it would stand in for the fading in
  const grow = quick && !landing;
  if (grow) paintBloom(0);
  const over = await play(2200, t => { if (grow) paintBloom(Math.min(1, soft(t) * 1.02)); });
  if (over) breathe();
  return over;
}
// New facts while the picture stands: only what changes is drawn again, each thing in a picture of its own, or a weak computer would stop here.
// `fresh`: the piece of the dial that flashes.
const pause = () => new Promise(done => requestAnimationFrame(done));
export async function renew(next, fresh = -1) {
  const old = skills, before = old.map((_, j) => share(j, 2)), here = () => awake && skills === next && host.clientWidth;
  stop();
  skills = next;
  moons(old);
  dial.querySelectorAll('.or-seg').forEach((seg, j) => { seg.classList.toggle('or-held', skills[j / 3 | 0].held[j % 3]); if (j === fresh) seg.classList.add('or-fresh'); });
  await pause();
  if (!here()) return;
  flow();
  if (quick && !still()) await play(700, t => paintBloom(1, before, t));
  else {
    await pause(); if (!here()) return;
    drawBloom(1);
    await pause(); if (!here()) return;
    clearPaper();
  }
  if (!here()) return;
  renewDust(); breathe();
}
// A moon has just turned gold. When a level came with it, a spark runs down the arm and lights its piece of the dial.
export async function gild(next, { skill: i, at, level }) {
  const old = skills, r = places(i)[at], k = host.clientWidth / W;
  if (!still() && !document.hidden && level >= 0) {
    stop();
    await play(1500, t => {
      const [x, y] = spot(i, r + (1.13 - r) * t * t * (3 - 2 * t));
      comet.style.opacity = Math.sin(Math.PI * Math.min(1, t * 1.05 + .1)).toFixed(2);
      comet.style.transform = `translate(${n(x * k)}px, ${n(y * k)}px)`;
    });
  }
  if (!awake || skills !== old || !host.clientWidth) return; // the view was left or drawn anew meanwhile, and gets the new moons when it is drawn
  return renew(next, level < 0 ? -1 : i * 3 + level);
}

// The theme animation copies the page once in each theme (vendor/ink/capture). The copier keeps the drawing's present colours, so the copy is coloured and drawn again here.
document.addEventListener('ink-copy', ({ detail: { doc, theme } }) => {
  const box = doc.querySelector('.orbit'), live = [dust, wheel, near, beam, bloom, sheet, painter];
  if (!box || !awake) return;
  copied = theme;
  try {
    [dust, wheel, near, bloom] = ['.or-dust', '.or-plane canvas:not(.or-near):not(.or-beam)', '.or-near', '.or-bloom'].map(q => box.querySelector(q));
    beam = null; sheet = document.createElement('canvas'); painter = turning(sheet);
    paintDust(); paintPlane(); paintBloom(1);
  } finally { [dust, wheel, near, beam, bloom, sheet, painter] = live; copied = ''; }
  const nodes = [...box.querySelectorAll('svg *')];
  [...box.querySelectorAll('svg'), ...nodes].forEach(node => node.removeAttribute('style')); // the old theme's variables too
  // The stops of the gradients carry their colour in `style`: take it from the live drawing.
  const stops = host.querySelectorAll('stop');
  box.querySelectorAll('stop').forEach((stop, i) => stop.setAttribute('style', stops[i].getAttribute('style')));
  const keep = ['fill', 'stroke', 'stroke-width', 'stroke-opacity', 'opacity', 'stop-color', 'stop-opacity', 'font', 'text-anchor', 'paint-order', 'stroke-linejoin'];
  nodes.map(node => { const css = doc.defaultView.getComputedStyle(node); return keep.map(k => `${k}:${css.getPropertyValue(k)}`).join(';').replace(/"/g, "'"); })
    .forEach((text, i) => nodes[i].setAttribute('style', text));
});
