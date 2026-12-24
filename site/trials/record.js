// "Count by name" done alone: what one save holds, and how the teacher's table reads it.
// The caller gives the time, so tests can set the clock.
import { SCREENS, isDone } from './count-by-name.js';

export const QUIZ = 'try-count'; // the page's name in the `submissions` table
export const TASKS = SCREENS.length - 2; // without the start and the finish
export const CUT = 600; // characters kept of each program
export const WORDS = 500; // and of each typed answer
const MIN = 60000;
export const LONG = 2 * MIN; // a shorter pause is thinking, not a stop (the printed kit also waits two minutes)
const AWAY = 10 * MIN; // a longer pause means the student has left the chair
const QUIET = 30 * MIN; // no sign for this long: the student has left

// Time, longest stop and time away for each task. `at(i)` says which task is open (-1: none) and also counts as a sign of life.
export function createClock(saved = []) {
  const times = Array.from({ length: TASKS }, (_, i) => Object.assign({ time: 0, stop: 0, away: 0 }, saved[i]));
  let on = -1, last = 0, hidden = false;
  const add = (row, gap) => hidden || gap > AWAY ? Object.assign({}, row, { away: row.away + gap })
    : Object.assign({}, row, { time: row.time + gap, stop: Math.max(row.stop, gap) });
  const count = now => {
    if (times[on]) times[on] = add(times[on], now - last);
    last = now;
  };
  return { at(i, now) { count(now); on = i; }, sign: count, hide(now) { count(now); hidden = true; }, show(now) { count(now); hidden = false; },
    // With the pause so far, which goes on.
    read: now => times.map((row, i) => i === on ? add(row, now - last) : row) };
}

// PostgreSQL refuses a zero byte and half an emoji, and would then refuse the whole save.
const clean = (text, most) => String(text).replace(/\0/g, '').slice(0, most)
  .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, found => found.length > 1 ? found : '');

// `page` is the state of try-count.html: { run, began, at, from, direct, feel, words, states }.
// `task` is the one that is open, 0 to 8; `result` is '', 'first' (first try, no hint), 'later' or 'shown'.
export function makeRun(page, times) {
  const ended = page.at > TASKS;
  return { run: page.run, began: page.began, ended, task: Math.max((ended ? page.from : page.at) - 1, 0), direct: page.direct, feel: page.feel,
    words: page.words.map(text => clean(text, WORDS)),
    tasks: times.map((row, i) => {
      const q = SCREENS[i + 1], s = page.states[i + 1], typed = q.kind !== 'tap';
      return Object.assign({ result: !isDone(s) ? '' : s.status === 'shown' ? 'shown' : s.first ? 'first' : 'later', wrong: s.wrong, hints: s.hints, peeked: Boolean(s.peeked) }, row,
        { code: typed && s.code !== q.start ? clean(s.code, CUT) : '', tried: typed ? clean(s.tried || '', CUT) : '', missed: q.choices && s.missed !== undefined ? q.choices[s.missed].en : '' });
    }) };
}
export const rowOf = (run, { id, group, name }, now) => ({ id, group_code: group, name: clean(name, 60).trim(), quiz: QUIZ, part: 'run',
  answers: run, results: {}, checked_at: new Date(now).toISOString() });

// Anyone with the link can send a row, so nothing in it is taken as it comes.
const number = n => Number.isFinite(n) && n >= 0 && n < 1e9 ? n : 0;
const string = (text, most) => typeof text === 'string' ? text.slice(0, most) : '';
function read(row) {
  const a = row.answers;
  if (!a || typeof a.run !== 'string' || !/^[0-9a-f-]{36}$/i.test(a.run) || !Array.isArray(a.tasks) || a.tasks.length !== TASKS || !a.tasks.every(t => t && typeof t === 'object')) return null;
  const words = Array.isArray(a.words) ? a.words : [];
  return { run: a.run, name: row.name, key: row.name_key, at: Date.parse(row.checked_at),
    // The server's own time where there is one: a phone's clock can be wrong.
    seen: Date.parse(row.received_at || row.checked_at), ended: a.ended === true, task: a.task >= 0 && a.task < TASKS && a.task % 1 === 0 ? a.task : 0,
    direct: a.direct === true, feel: [0, 1, 2].includes(a.feel) ? a.feel : null, words: [string(words[0], WORDS), string(words[1], WORDS)],
    tasks: a.tasks.map(t => ({ result: ['first', 'later', 'shown'].includes(t.result) ? t.result : '', wrong: number(t.wrong), hints: number(t.hints), peeked: t.peeked === true,
      time: number(t.time), stop: number(t.stop), away: number(t.away), code: string(t.code, CUT), tried: string(t.tried, CUT), missed: string(t.missed, 60) })) };
}
// The newest save of each run, the student seen last first. Two students with one name have two runs.
export function runsOf(rows) {
  const newest = new Map();
  for (const row of rows) {
    const run = row.quiz === QUIZ ? read(row) : null;
    if (run && !(newest.has(run.run) && newest.get(run.run).at > run.at)) newest.set(run.run, run);
  }
  return [...newest.values()].sort((a, b) => b.seen - a.seen);
}

export const working = (run, now) => !run.ended && now - run.seen < QUIET;
const left = (run, now) => !run.ended && !working(run, now);

export function longest(run) {
  let found = null;
  run.tasks.forEach((t, i) => { if (t.stop >= LONG && (!found || t.stop > found.ms)) found = { task: i, ms: t.stop }; });
  return found;
}
// Leaving is the longest stop of all.
function stuckAt(run, now) {
  if (left(run, now)) return run.task;
  const stop = longest(run);
  return stop ? stop.task : -1;
}

const solved = t => t.result === 'first' || t.result === 'later';
export const alone = run => solved(run.tasks[TASKS - 1]) && !run.tasks[TASKS - 1].peeked;
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export function lastTask(run, now) {
  const t = run.tasks[TASKS - 1];
  if (solved(t)) return t.peeked ? 'solved after the explained solution' : t.hints > 2 ? 'solved with the smaller step' : t.hints ? `solved with ${some(t.hints, 'hint')}` : 'solved alone';
  if (working(run, now)) return `working on task ${run.task + 1}`;
  if (run.ended && run.task === TASKS - 1) return 'not solved';
  return `${run.ended ? 'stopped' : 'left'} at task ${run.task + 1}`;
}
export const minutes = ms => ms < MIN ? 'under 1 min' : `${Math.round(ms / MIN)} min`;
export const total = run => run.tasks.reduce((sum, t) => sum + t.time, 0);
export const hintsUsed = run => run.tasks.reduce((sum, t) => sum + t.hints, 0);

// The "What it means" table of the printed trial kit. The first rule that fits wins.
export function verdict(runs, now) {
  const over = runs.filter(r => !working(r, now)), n = over.length, half = Math.ceil(n / 2);
  if (n < 3) return { title: 'Too early to say', text: `${n} of at least 3 students ${n === 1 ? 'has' : 'have'} finished or left.` };
  const at = over.map(r => stuckAt(r, now)), times = i => at.filter(x => x === i).length;
  let worst = 0;
  for (let i = 1; i < TASKS - 1; i++) if (times(i) > times(worst)) worst = i;
  // Two of five say something about a task, two of twenty do not.
  if (times(worst) >= Math.max(2, Math.ceil(n / 3))) return { title: `Task ${worst + 1} is unclear`, text: `${times(worst)} of ${n} students got stuck there longest, or left. Change this task and try it with two new students.` };
  const froze = over.filter(r => r.tasks.slice(0, -1).every(t => t.result) && !alone(r)).length;
  if (froze >= half) return { title: 'The steps do not prepare them for an empty box', text: `${froze} of ${n} students did tasks 1 to 8 but not task 9. Change the steps before writing a second skill.` };
  const did = over.filter(alone).length, yes = over.filter(r => r.feel === 0).length;
  if (did >= half && yes >= half) return { title: 'The three steps work for these students', text: `${did} of ${n} solved task 9 without the explained solution, and ${yes} said Yes. The second skill can be built.` };
  if (at.every(i => i < 0)) return { title: 'Nobody stopped anywhere', text: 'These students were not stuck, or the page is too easy. Try two who struggle more.' };
  return { title: 'No clear answer yet', text: `${did} of ${n} solved task 9 without the explained solution, and ${yes} said Yes. Read their own words below.` };
}
