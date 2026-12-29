// After a sign-in the star does not disappear with the form: it travels to the main page, lies down there and turns into the flower.
// home.js calls takeOff() before the sign-in screen goes and letGo() when the new screen stands; rank-view.js opens the flower on the star's clock.
import { mark, PIECES, CORE } from './logo.js';
import { SLOPE } from './turn.js';

const SIDE = Math.asin(SLOPE), STAR = 95.5; // how far the star's tip is from its middle, in its own drawing
const clamp = v => Math.min(1, Math.max(0, v)), ease = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, soft = k => 1 - (1 - k) ** 3;
const FORM = 180, LAND = 1050, OPEN = 800, DONE = 2300, END = 2650; // ms: the form is gone; then, from the start of the flight: the star has landed, begins to open, is a flower, has given way to the real one
let star = null, leaving = null, flying = false;

// The form fades. From now on the star is a layer of its own, exactly where the screen had it. Resolves when the form is gone; null: nothing to wait for.
export function takeOff() {
  const logo = document.querySelector('.welcome > .logo');
  if (leaving || !logo || matchMedia('(prefers-reduced-motion: reduce)').matches) return leaving;
  const { left, top, width, height } = logo.getBoundingClientRect(), film = logo.parentNode.classList.contains('playing');
  star = mark();
  star.classList.add('hero');
  star.setAttribute('data-html2canvas-ignore', '');
  Object.assign(star.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  document.body.append(star);
  if (film) star.animate([{ opacity: 0 }, { opacity: 1 }], FORM); // signed in before the film was over
  document.body.classList.add('leaving');
  return leaving = new Promise(done => setTimeout(done, FORM));
}

// One half of a petal (`side` 1 or -1) comes out of one half of a side of the star's two squares: 16 halves, 16 halves of petals.
// The place of its line in the star, `v` from the middle of that side to the tip; `deep`: 0 the outer edge of the star's stroke, 1 the inner one.
export function inStar(i, side, deep, v) {
  const a = (i * 45 - 90) * Math.PI / 180, b = a + side * Math.PI / 4, tip = (i % 2 ? 87 : STAR) - 8.4 * deep, mid = tip * Math.SQRT1_2;
  return [mid * Math.cos(b) + (tip * Math.cos(a) - mid * Math.cos(b)) * v, mid * Math.sin(b) + (tip * Math.sin(a) - mid * Math.sin(b)) * v];
}
// The star's way to the flower with its middle at x, y and petals of the length r, and there the change: its arms wind into the circle, its dots
// fly out, and its two squares split into the lines of the petals (`petals`, from orbit.js), which rise. Null when no star is waiting; else
// a clock: for a time in ms, whether the flower's own picture may open now, and whether all is over.
export function blossom({ x, y, r }, petals) {
  if (!star || flying) return null;
  const from = star.getBoundingClientRect(), dx = from.left + from.width / 2 - x, dy = from.top + from.height / 2 - y, small = from.width * STAR / 200 / r;
  const ink = getComputedStyle(star.querySelector('path')).fill, warm = getComputedStyle(star.querySelector('circle')).fill;
  const q = Math.min(2, devicePixelRatio || 1), half = Math.ceil(r * 1.25), unit = r / STAR, sheet = document.createElement('canvas'), g = sheet.getContext('2d');
  sheet.width = sheet.height = half * 2 * q;
  sheet.className = 'hero';
  sheet.setAttribute('aria-hidden', 'true');
  sheet.setAttribute('data-html2canvas-ignore', '');
  Object.assign(sheet.style, { left: `${x - half}px`, top: `${y - half}px`, width: `${half * 2}px`, height: `${half * 2}px` });
  const shapes = PIECES.map(p => ({ ...p, path: new Path2D(p.d) }));
  // Every third line of a petal and every third point of it are enough while they move.
  const lines = petals.flatMap(({ lines, lit }, i) => lines.filter((_, n) => (n >> 1) % 3 === 0).map((to, m) => {
    const n = (m >> 1) * 3, many = lines.length / 2, last = to.length / 3 - 1, points = []; // six numbers for each point: its place in the star, in the petal and how high there, how near the middle
    for (let k = 0; k <= last; k += k + 3 > last && k < last ? last - k : 3) {
      const [sx, sz] = inStar(i, m % 2 ? -1 : 1, n / (many - 1), k / last);
      points.push(sx * unit, sz * unit, to[k * 3], to[k * 3 + 1], to[k * 3 + 2], 1 - k / last);
    }
    return { i, p: Float32Array.from(points), bright: many - n <= lit };
  }));
  const each = 5.9 * unit / (lines.length / 16) * 1.5; // so wide, the lines of one bundle look like the star's stroke

  function paint(past) {
    const way = ease(clamp(past / LAND)), size = small + (1 - small) * way, back = 1 - way, open = clamp((past - OPEN) / (DONE - OPEN));
    sheet.style.transform = `translate(${dx * back}px, ${dy * back - Math.sin(Math.PI * way) * r * .16}px) scale(${size})`;
    const angle = SIDE + (Math.PI / 2 - SIDE) * (1 - ease(clamp(past / (LAND * 1.15)))), S = Math.sin(angle), C = Math.cos(angle);
    const spin = (ease(clamp(past / 1700)) - 1) * Math.PI / 2; // a quarter turn, after which the star looks as before
    g.setTransform(q, 0, 0, q, half * q, half * q);
    g.clearRect(-half, -half, half * 2, half * 2);
    const lay = (turn, big, out = 0) => { g.setTransform(q, 0, 0, q * S, half * q, half * q); g.rotate(spin + turn); g.scale(unit * big, unit * big); if (out) g.translate(-36.4 * out, -36.4 * out); };
    // The star's pieces. The arms go first, while the squares are still whole: they are never seen without the star.
    const gone = clamp(open / .24), whole = 1 - clamp((open - .05) / .09);
    shapes.forEach(({ kind, k, path }) => {
      const turn = k * Math.PI / 2, dot = kind === 'dot', arm = kind === 'arm';
      g.globalAlpha = arm ? (1 - gone) ** 2 : dot ? 1 - clamp((open - .2) / .4) : whole;
      if (g.globalAlpha < .01) return;
      if (arm) lay(turn + gone * gone * 1.9, 1 - .72 * ease(gone));
      else lay(turn, 1, dot ? 1.35 * soft(clamp(open / .6)) : 0);
      g.fillStyle = ink;
      g.fill(path);
    });
    // The circle becomes the flower's warm ring.
    const ring = ease(clamp((open - .3) / .65));
    lay(0, 1 + .16 * Math.sin(Math.PI * clamp(open / .5)));
    g.globalAlpha = 1 - .3 * ring; g.fillStyle = warm;
    g.beginPath(); g.arc(0, 0, CORE + (10.8 - CORE) * ring, 0, 7); g.arc(0, 0, 5.7 * ring, 7, 0, true); g.fill('evenodd');
    if (!open) return;
    // The squares split into lines, the petals at the back first. Neighbours start close together, or the star would show a gap.
    g.setTransform(q, 0, 0, q, half * q, half * q);
    g.strokeStyle = ink; g.lineJoin = 'round';
    const cos = Math.cos(spin), sin = Math.sin(spin), rise = Array.from({ length: 8 }, (_, i) => clamp((open - Math.min(i, 8 - i) * .035) / .86));
    for (const bright of [false, true]) {
      g.beginPath();
      for (const l of lines) {
        if (l.bright !== bright) continue;
        const t = rise[l.i], m = ease(t), up = m * (1 + .22 * Math.sin(Math.PI * t)), curl = .5 * Math.sin(Math.PI * t);
        for (let n = 0; n < l.p.length; n += 6) {
          const sx = l.p[n], sz = l.p[n + 1], X = (sx * cos - sz * sin) * (1 - m) + l.p[n + 2] * m, Z = (sx * sin + sz * cos) * (1 - m) + l.p[n + 3] * m;
          const w = curl * l.p[n + 5], c = Math.cos(w), s = Math.sin(w), px = X * c - Z * s, py = (X * s + Z * c) * S - l.p[n + 4] * up * C;
          if (n) g.lineTo(px, py); else g.moveTo(px, py);
        }
      }
      const thin = soft(clamp((open - .04) / .3)), calm = ease(clamp((open - .3) / .6)); // first the threads come apart, then they grow quiet
      g.lineWidth = each + (1 - each) * thin;
      g.globalAlpha = clamp(open / .05) * (1 - calm * (bright ? .1 : .5));
      g.stroke();
    }
  }
  paint(0);
  document.body.append(sheet);
  star.remove();
  star = sheet;
  flying = true;
  document.body.classList.add('arriving');
  return past => {
    paint(past);
    sheet.style.opacity = 1 - clamp((past - DONE) / (END - DONE)); // the flower's own picture stands behind it, line on line
    if (past >= END) letGo(true);
    return { opens: past >= OPEN + 330, over: past >= END };
  };
}

// The flight as it was, for a browser that still holds the old rank-view.js. It can go with the next release.
// The star's way to the flower with its middle at x, y and petals of the length r. Null when no star is waiting; else a clock:
// for a time in ms, how far the flower has risen (k) and from where it is seen (view: 1 above, 0 the side). The star is moved to match.
export function flight(x, y, r) {
  if (!star || flying) return null;
  const one = star, from = one.getBoundingClientRect(), dx = from.left + from.width / 2 - x, dy = from.top + from.height / 2 - y, wide = r / (95.5 / 200), small = from.width / wide;
  // It has its last size and place from the start and is only moved, so the browser paints it once and it stays sharp.
  Object.assign(one.style, { left: `${x - wide / 2}px`, top: `${y - wide / 2}px`, width: `${wide}px`, height: `${wide}px` });
  flying = true;
  document.body.classList.add('arriving');
  return past => {
    const way = ease(clamp(past / 1000)), view = 1 - ease(clamp(past / 1150)), size = small + (1 - small) * way, back = 1 - way;
    one.style.transform = `translate(${dx * back}px, ${dy * back}px) scale(${size}, ${size * Math.sin(SIDE + (Math.PI / 2 - SIDE) * view)})`;
    one.style.opacity = 1 - clamp((past - 780) / 520);
    if (past >= 1750) letGo(true);
    return { k: clamp((past - 620) / 900), view, over: past >= 1750 };
  };
}

// Takes the star away: at the end, when something else opens on the way (`now`), or when there is no flower to become.
export function letGo(now = false) {
  if (!star || (flying && !now)) return;
  const one = star, seen = getComputedStyle(one).opacity;
  star = leaving = null;
  flying = false;
  document.body.classList.remove('leaving', 'arriving');
  one.animate([{ opacity: seen }, { opacity: 0 }], 200).onfinish = () => one.remove();
}
