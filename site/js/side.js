// The flower of the main page beside an exercise of a skill or the daily review (lesson.js), on wide screens. It gives way to the picture that explains the answer.
import { PATH, solvedIn } from './skills.js';
import { loadQuizzes } from './lessons.js';
import { load } from './store.js';
import { turning, reach, FLAT } from './turn.js';
import { el } from './ui.js';

// `id`: the skill whose petal is orange; none in a review.
export async function beside(id) {
  const root = document.documentElement, app = document.getElementById('app'), canvas = el('canvas'), side = el('div', { className: 'side' }, canvas);
  const quizzes = await loadQuizzes(), painter = turning(canvas), shares = () => PATH.map(s => { const got = solvedIn(s, quizzes, load); return got.filter(Boolean).length / got.length; });
  let goal = shares(), now = goal, run = 0, later;
  side.setAttribute('aria-hidden', 'true');
  document.body.append(side);

  const box = theme => {
    const width = canvas.clientWidth, height = canvas.clientHeight, up = reach(now[0]), r = Math.min(width * .44, (height - 60) / (FLAT + up));
    return { width, height, ratio: Math.min(devicePixelRatio || 1, 1.5), dark: theme === 'dark', rose: { x: width / 2, y: (height + r * (up - FLAT)) / 2, r }, stage: { x: 0, y: 0, w: width, h: height } };
  };
  const paint = (one, theme) => {
    if (!canvas.clientWidth) return; // a phone
    one.fit(box(theme));
    one.draw({ home: true, amount: 1, things: PATH.map((s, i) => ({ share: now[i], hot: s.id === id ? 1 : 0 })) }, 0);
  };
  const draw = () => paint(painter, root.dataset.theme);
  // A solved exercise: its petal grows once.
  const grow = () => {
    const from = now, to = shares();
    if (to.every((v, i) => v === goal[i])) return;
    goal = to;
    const mine = ++run, start = performance.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      if (mine !== run) return;
      const k = calm ? 1 : Math.min(1, (performance.now() - start) / 700);
      now = from.map((v, i) => v + (to[i] - v) * (1 - (1 - k) ** 3));
      draw();
      if (k < 1) requestAnimationFrame(tick);
    };
    tick();
  };
  const look = () => {
    const open = app.querySelector('.stage:not([hidden])');
    side.classList.toggle('gone', !open || open.querySelector('.art').childNodes.length > 0 || open.classList.contains('with-outs')); // the card of by-hand.js stands there
    if (open && open.querySelector('.panel.right')) grow();
  };
  // Only these: watching the whole page would count all answers again at every key a student presses.
  const watch = new MutationObserver(look);
  for (const stage of app.querySelectorAll('.stage')) {
    watch.observe(stage, { attributes: true, attributeFilter: ['hidden', 'class'] });
    watch.observe(stage.querySelector('.panel'), { attributes: true, attributeFilter: ['class'] });
    watch.observe(stage.querySelector('.art'), { childList: true });
  }
  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('resize', () => { clearTimeout(later); later = setTimeout(draw, 150); });
  addEventListener('pageshow', e => { if (e.persisted) grow(); }); // back from another exercise
  // The theme animation copies the page once in each theme (vendor/ink/capture). A canvas is copied as it is, so the copy gets its own drawing.
  document.addEventListener('ink-copy', ({ detail: { doc, theme } }) => {
    const twin = doc.querySelector('.side canvas');
    if (twin) paint(turning(twin), theme);
  });
  look();
  draw();
}
