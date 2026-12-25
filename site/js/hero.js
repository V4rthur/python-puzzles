// After a sign-in the star does not disappear with the form: it travels to the main page, lies down there and opens into the flower.
// home.js calls takeOff() before the sign-in screen goes and letGo() when the new screen stands; skills-page.js draws the flower on the star's clock.
// The whole logo moves and fades as one, so the arms are never seen without the star.
import { mark } from './logo.js';
import { SLOPE } from './turn.js';

const SIDE = Math.asin(SLOPE), TIP = 95.5 / 200; // how far the star's tip is from its middle, in parts of its width
const clamp = v => Math.min(1, Math.max(0, v)), ease = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2;
const FORM = 180, END = 1750; // ms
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

// The star's way to the flower with its middle at x, y and petals of the length r. Null when no star is waiting; else a clock:
// for a time in ms, how far the flower has risen (k) and from where it is seen (view: 1 above, 0 the side). The star is moved to match.
export function flight(x, y, r) {
  if (!star || flying) return null;
  const one = star, from = one.getBoundingClientRect(), dx = from.left + from.width / 2 - x, dy = from.top + from.height / 2 - y, wide = r / TIP, small = from.width / wide;
  // It has its last size and place from the start and is only moved, so the browser paints it once and it stays sharp.
  Object.assign(one.style, { left: `${x - wide / 2}px`, top: `${y - wide / 2}px`, width: `${wide}px`, height: `${wide}px` });
  flying = true;
  document.body.classList.add('arriving');
  return past => {
    const way = ease(clamp(past / 1000)), view = 1 - ease(clamp(past / 1150)), size = small + (1 - small) * way, back = 1 - way;
    one.style.transform = `translate(${dx * back}px, ${dy * back}px) scale(${size}, ${size * Math.sin(SIDE + (Math.PI / 2 - SIDE) * view)})`;
    one.style.opacity = 1 - clamp((past - 780) / 520);
    if (past >= END) letGo(true);
    return { k: clamp((past - 620) / 900), view, over: past >= END };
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
