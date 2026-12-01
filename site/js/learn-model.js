// Rules of a learning lesson's screens (see learn.html): no DOM or storage here.
// An idea has these screens, but `order` only if its content has an `order` part.
export const SCREENS = ['guess', 'watch', 'learn', 'tap', 'build', 'order', 'write'];
// What a saved position means: bump it when screens are added or removed, so an old position is not misread.
export const VERSION = 2;
const screensOf = idea => SCREENS.filter(kind => kind !== 'order' || idea.order);

const clean = s => s.split('\n').map(l => l.trimEnd()).join('\n').replace(/\n+$/, '');
export const sameOutput = (printed, expected) => typeof printed === 'string' && clean(printed) === clean(expected);

const validAt = (at, total) => Number.isInteger(at) && at >= 0 && at <= total;
// What to save: another tab may have got further than this one since it loaded.
// A position saved under another VERSION is dropped, but the finished mark is kept.
export const mergeProgress = (saved, { at, done }, total) => ({
  at: saved?.v === VERSION && validAt(saved.at, total) ? Math.max(saved.at, at) : at,
  done: done || saved?.done === true,
  v: VERSION,
});

// view(), for the screen showing now:
//   index, total  screen number over all ideas; index === total is the last screen (done true)
//   idea, kind    the lesson's idea object and a SCREENS name; both null on the last screen
//   n, part       the idea's number (1 for the first) and the screen's number inside it; null on the last screen
//   status        tap, build, write: 'open' | 'right' | 'wrong' | 'shown' (answer revealed); else 'open'
//   wrong         number of wrong tries on this screen; Show answer is offered from 2 unless right or shown
//   picked        guess, tap: chosen choice index or null; null on other screens
//   slots         build: a chip or null per box (wrong box: status 'wrong' and not idea.build.answer[i]);
//                 order: the number of a line of idea.order.lines (its place in the intended order) or null per place
//                 (wrong place: status 'wrong' and not i); null on other screens
//   guessed       learn: was the guess right, null if unknown; null on other screens
//   passed        below the furthest screen reached, so it can be continued unanswered
//   canCheck, canNext, canBack  whether check(), next(), back() would act
//   token         give it to ran() with the result of a run started on this screen
// Write screen: call retry() when the code is edited after 'wrong'; on 'shown' the page fills in
// idea.write.solution.
// Order screen: `orders` is optional, the recorded run of every order of each idea's lines, as
// orders[ideaId][JSON of the slots] = [printed text, error]. An order is right when its run printed
// idea.order.output without an error. Without a recording only the intended order is right.
export function createLesson(lesson, saved, orders = {}) {
  const steps = lesson.ideas.flatMap((idea, i) => screensOf(idea).map((kind, k) => ({ i, kind, part: k + 1 })));
  const total = steps.length;
  const starts = steps.flatMap((s, at) => s.part === 1 ? [at] : []);
  const resumes = saved?.v === VERSION && validAt(saved.at, total);
  let finished = saved?.done === true;
  let at = resumes && !finished ? saved.at : 0;
  let furthest = at, token = 0, screen;
  const guesses = [];
  const idea = () => lesson.ideas[steps[at]?.i] || null;
  const kind = () => steps[at]?.kind ?? null;

  const enter = () => {
    token++;
    if (at === total) finished = true;
    screen = {
      status: 'open', wrong: 0, picked: null, watched: false, skipped: false,
      slots: kind() === 'build' ? idea().build.answer.map(() => null) : kind() === 'order' ? idea().order.lines.map(() => null) : null,
    };
  };
  const solved = () => screen.status === 'right' || screen.status === 'shown';
  const canCheck = () => screen.status === 'open'
    && (kind() === 'tap' ? screen.picked !== null : (kind() === 'build' || kind() === 'order') && !screen.slots.includes(null));
  const canNext = () => at < total && (at < furthest || {
    guess: () => screen.picked !== null,
    watch: () => screen.watched,
    learn: () => true,
    tap: solved,
    build: solved,
    order: solved,
    write: () => solved() || screen.skipped,
  }[kind()]());
  const judge = right => {
    screen.status = right ? 'right' : 'wrong';
    if (!right) screen.wrong++;
  };
  const setSlot = (box, chip) => {
    screen.slots[box] = chip;
    screen.status = 'open';
  };
  const orderRight = () => {
    const run = orders[idea().id]?.[JSON.stringify(screen.slots)];
    return run ? run[1] === '' && sameOutput(run[0], idea().order.output) : screen.slots.every((line, place) => line === place);
  };
  enter();

  return {
    view() {
      const i = steps[at]?.i;
      return {
        index: at, total, idea: idea(), kind: kind(), done: at === total, n: steps[at] ? steps[at].i + 1 : null, part: steps[at]?.part ?? null,
        status: screen.status, wrong: screen.wrong, picked: screen.picked,
        slots: screen.slots && screen.slots.slice(),
        guessed: kind() === 'learn' && i in guesses ? guesses[i] === idea().guess.answer : null,
        passed: at < furthest, canCheck: canCheck(), canNext: canNext(), canBack: at > 0, token,
      };
    },
    pick(i) {
      if ((kind() !== 'guess' && kind() !== 'tap') || solved() || i === screen.picked || idea()[kind()].choices[i] === undefined) return;
      screen.picked = i;
      screen.status = 'open';
    },
    place(chip) {
      if ((kind() !== 'build' && kind() !== 'order') || solved()) return;
      const box = screen.slots.indexOf(null);
      if (kind() === 'order') {
        if (box >= 0 && !screen.slots.includes(chip) && idea().order.lines[chip] !== undefined) setSlot(box, chip);
        return;
      }
      const count = list => list.filter(c => c === chip).length;
      if (box >= 0 && count(screen.slots) < count(idea().build.chips)) setSlot(box, chip);
    },
    empty(box) {
      if ((kind() === 'build' || kind() === 'order') && !solved() && screen.slots[box] !== null && screen.slots[box] !== undefined) setSlot(box, null);
    },
    check() {
      if (!canCheck()) return;
      judge(kind() === 'tap' ? screen.picked === idea().tap.answer
        : kind() === 'order' ? orderRight()
        : screen.slots.every((chip, i) => chip === idea().build.answer[i]));
    },
    // printed is null when the program failed or ran too long.
    ran(from, printed) {
      if (from === token && kind() === 'write' && !solved()) judge(sameOutput(printed, idea().write.output));
    },
    watched() { if (kind() === 'watch') screen.watched = true; },
    skip() { if (kind() === 'write') screen.skipped = true; },
    reveal() {
      if (screen.wrong < 2 || solved()) return;
      screen.status = 'shown';
      if (kind() === 'tap') screen.picked = idea().tap.answer;
      if (kind() === 'build') screen.slots = idea().build.answer.slice();
      if (kind() === 'order') screen.slots = idea().order.lines.map((_, i) => i);
    },
    retry() {
      if (screen.status !== 'wrong') return;
      screen.status = 'open';
      screen.picked = null;
      if (screen.slots) screen.slots = screen.slots.map((chip, i) => chip === (kind() === 'order' ? i : idea().build.answer[i]) ? chip : null);
    },
    next() {
      if (!canNext()) return;
      // Only the first time past a guess counts: later picks come after the answer was seen.
      if (kind() === 'guess' && at === furthest) guesses[steps[at].i] = screen.picked;
      at++;
      furthest = Math.max(furthest, at);
      enter();
    },
    back() {
      if (at === 0) return;
      at--;
      enter();
    },
    progress: () => ({ at: furthest, done: finished, v: VERSION }),
    starts,
  };
}
