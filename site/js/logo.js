// The logo, drawn by the teacher: an eight-pointed star of 20 loose pieces around a circle. Centre 0 0, box -100 -100 200 200.
// Never show the arms without the star or brighter than it: small and alone they can be read as a swastika.
import { T, el, tx, fill } from './ui.js';

// One quarter of the drawing; the rest are turns of it.
const QUARTER = [
  ['square', 'M-43.1 -61.5H-61.5V-37.1L-55.6 -43V-55.6H-46.2Z'],
  ['square', 'M3 -61.5H22.5L28.4 -55.6H3Z'],
  ['diamond', 'M-25.2 -70.3L0 -95.5L48.9 -46.6H40.5L0 -87.1L-16.6 -70.5Z'],
  ['arm', 'M-43.6 -48.6C-45 -56 -41.5 -62 -34.5 -65C-26.5 -68.6 -14 -67 -7 -70.4C-2.8 -72.4 -.4 -75.5 .8 -80.5V-38.3C-12.2 -38 -22.3 -29.5 -23.3 -1.5'
    + 'L-19.9 12.1C-21.8 10.2 -23.2 8 -24.2 4C-30.2 -22 -17.4 -48.3 -7.6 -62C-14 -58.6 -22 -56.8 -29.5 -56.6C-36.5 -56.4 -40.5 -53 -43.6 -48.6Z'],
  ['dot', 'M-32.6 -45.9L-23.2 -36.4L-32.6 -26.9L-42.1 -36.4Z'],
];
export const CORE = 23.3;
export const PIECES = QUARTER.flatMap(([kind, d]) => [0, 1, 2, 3].map(k => ({ kind, d, k })));
// The order in which finished lessons place them: the star first.
export const ORDER = [0, 4, 1, 5, 2, 6, 3, 7, ...PIECES.map((_, i) => i).slice(8)];

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = (tag, attrs, ...kids) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
};

// The flat logo. Pieces not yet earned are faint.
export const mark = (placed = PIECES.length) => S('svg', { viewBox: '-100 -100 200 200', class: 'logo', 'aria-hidden': 'true', 'data-ink-live': '' },
  ...PIECES.map(({ d, k }, i) => S('path', { d, transform: `rotate(${k * 90})`, ...(ORDER.indexOf(i) < placed ? {} : { class: 'ghost' }) })),
  S('circle', { r: CORE }));

// The small logo and the name in the top bar. `home`: it leads to the home page.
export const brand = home => el(home ? 'a' : 'span', { className: 'brand', ...(home ? { href: './' } : {}) }, mark(), el('span', {},
  el('span', { className: 'en', lang: 'en' }, 'Python ', el('b', { textContent: 'puzzles' })),
  el('span', { className: 'uz', lang: 'uz' }, 'Python ', el('b', { textContent: 'boshqotirmalari' }))));

// What a finished lesson earns: one piece for a topic, two for a mixed practice. The 14 topics and 3 practices of the students' list make the 20.
// A hidden lesson finished earlier still counts, so nobody loses a piece.
export const isTopic = quizId => !quizId.startsWith('review');
export function piecesOf(rows) {
  const earned = rows.filter(r => r.quiz && r.state === 'done').reduce((n, r) => n + (isTopic(r.quiz) ? 1 : 2), 0);
  return { placed: Math.min(PIECES.length, earned), total: PIECES.length };
}

const COMPLETE = T('Your logo is complete', "Logotipingiz to'liq");
export const placedText = ({ placed, total }) => placed === total ? COMPLETE
  : T(`${placed} of ${total} pieces in place`, `${total} ta bo'lakdan ${placed} tasi joyida`);
export const landedText = ({ placed, total }, lands = 1) => placed === total ? COMPLETE
  : lands > 1 ? T(`Pieces ${placed - 1} and ${placed} of ${total} are yours`, `${total} ta bo'lakdan ${placed - 1}-si va ${placed}-si sizniki`)
  : T(`Piece ${placed} of ${total} is yours`, `${total} ta bo'lakdan ${placed}-si sizniki`);

// The student's own logo. `lands`: how many of its newest pieces come down now.
export function board(count, lands = 0) {
  const art = el('div', { className: 'board-art' });
  import('./logo-film.js').then(m => m.showBoard(art, count.placed, calm() ? 0 : lands))
    .catch(() => fill(art, mark(count.placed))); // no WebGL or no connection
  return el('div', { className: 'board' }, art, tx(el('p'), (lands ? landedText : placedText)(count, lands)));
}

// The film beside the sign-in form, each time the form is shown. It ends as `logo`, the page's own, which is hidden meanwhile.
export async function opening(logo) {
  const box = logo.parentNode, canvas = el('canvas', { className: 'film' });
  try {
    if (calm()) return;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-html2canvas-ignore', '');
    box.classList.add('playing');
    const { playFilm } = await import('./logo-film.js');
    logo.before(canvas);
    const middle = r => r.top + r.height / 2, to = logo.getBoundingClientRect();
    if (!await playFilm(canvas, to.width, middle(to) - middle(canvas.getBoundingClientRect()))) return; // signed in before the end
    logo.animate([{ opacity: 0 }, { opacity: 1 }], 300); // over the film's last picture, which is the same and goes only afterwards
  } catch { /* no WebGL or connection: the flat logo shows */ } finally {
    box.classList.remove('playing');
    canvas.style.opacity = 0;
    setTimeout(() => canvas.remove(), 600);
  }
}
