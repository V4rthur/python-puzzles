// The exam: what one save holds, and how the teacher's "Exam" tab reads it. The caller gives the time, so tests can set the clock.
import { TASKS } from './cinema.js';

export const QUIZ = 'exam', PART = 'cinema'; // in the `submissions` table
export const CODE = 3000, PASTED = 1500; // characters kept of each program and of each pasted text
export const LARGE = 40; // a paste from this many characters on is written down
export const SHORT = 2; // and an absence from this many seconds on
const MOST = 60, PASTES = 10; // absences and pastes kept
const ROOM = 17000; // the server refuses answers over 20000 characters, and counts a few spaces more than we do
const QUIET = 5 * 60000; // a page that is open saves every 2 minutes

export const ALL = TASKS.reduce((n, t) => n + t.points, 0);
export const sum = list => list.reduce((a, b) => a + b, 0);

// PostgreSQL refuses a zero byte and half an emoji, and would then refuse the whole save.
const clean = (text, most) => String(text).replace(/\0/g, '').slice(0, most)
  .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, found => found.length > 1 ? found : '');

export const spent = (run, now) => Math.round(Math.max(0, Math.min((now - run.began) / 1000, run.limit)));

// Back after an absence that began at `run.gone`. Gives its seconds, or 0 if it was too short to count.
export function cameBack(run, now) {
  if (run.gone === null) return 0;
  // Nobody is away before the start or after the end.
  const from = Math.max(run.gone, run.began), long = Math.round((Math.min(now, run.began + run.limit * 1000) - from) / 1000);
  run.gone = null;
  if (long < SHORT) return 0;
  // shortcut: from the 61st absence on they are added to the last one, so the number stops at 60
  if (run.left.length < MOST) run.left.push({ at: spent(run, from), for: long });
  else run.left[MOST - 1].for += long;
  return long;
}

// A large text from somewhere else. The student's own lines and the task's may move around.
export function pastedIn(run, task, text, now) {
  const bare = text.trim();
  if (bare.length < LARGE || [TASKS[task].code, ...run.code].some(own => own.includes(bare)) || run.pastes.length >= PASTES) return false;
  run.pastes.push({ at: spent(run, now), task, size: bare.length, text: clean(bare, PASTED) });
  return true;
}

// `run` is the state of js/exam.js: { run, name, began, limit, at, code, left, gone, pastes, points, over }.
export function rowOf(run, { id, group }, now) {
  const answers = { run: run.run, began: run.began, spent: run.points ? run.spent : spent(run, now), task: run.at, ended: Boolean(run.points), over: Boolean(run.over),
    left: run.left, pastes: run.pastes.map(p => ({ ...p })), code: run.code.map(text => clean(text, CODE)) };
  // Too long: first the pasted text goes, its size stays; then the ends of the programs.
  const size = () => JSON.stringify(answers).length;
  for (let i = answers.pastes.length; i-- && size() > ROOM;) answers.pastes[i].text = '';
  for (let most = CODE; size() > ROOM && most > 100;) { most = Math.floor(most / 2); answers.code = answers.code.map(text => clean(text, most)); }
  return { id, group_code: group, name: clean(run.name, 60).trim(), quiz: QUIZ, part: PART, answers,
    results: run.points ? Object.fromEntries(TASKS.map((t, i) => [t.id, run.points[i]])) : {}, checked_at: new Date(now).toISOString() };
}

// Anyone with the link can send a row, so nothing in it is taken as it comes.
const number = n => Number.isFinite(n) && n >= 0 && n < 1e5 ? Math.round(n) : 0;
const string = (text, most) => typeof text === 'string' ? text.slice(0, most) : '';
const place = n => Number.isInteger(n) && n >= 0 && n < TASKS.length ? n : 0;
const items = (list, most) => Array.isArray(list) ? list.filter(x => x && typeof x === 'object').slice(0, most) : [];
function read(row) {
  const a = row.answers, r = row.results || {};
  if (!a || typeof a.run !== 'string' || !/^[0-9a-f-]{36}$/i.test(a.run) || !Array.isArray(a.code)) return null;
  const ended = a.ended === true;
  return { run: a.run, name: row.name, at: Date.parse(row.checked_at), seen: Date.parse(row.received_at || row.checked_at), ended, over: ended && a.over === true, task: place(a.task), spent: number(a.spent),
    // null: Python could not judge it, or the exam goes on.
    points: TASKS.map(t => ended && Number.isInteger(r[t.id]) && r[t.id] >= 0 && r[t.id] <= t.points ? r[t.id] : null),
    left: items(a.left, MOST).map(l => ({ at: number(l.at), for: number(l.for) })),
    pastes: items(a.pastes, PASTES).map(p => ({ at: number(p.at), task: place(p.task), size: number(p.size), text: string(p.text, PASTED) })),
    code: TASKS.map((_, i) => string(a.code[i], CODE)) };
}
// The newest save of each run, by name. A finished run stays finished, whatever arrives late.
export function runsOf(rows) {
  const newest = new Map();
  for (const row of rows) {
    const run = row.quiz === QUIZ && row.part === PART ? read(row) : null, old = run && newest.get(run.run);
    if (run && !(old && (old.ended !== run.ended ? old.ended : old.at > run.at))) newest.set(run.run, run);
  }
  return [...newest.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)) || a.seen - b.seen);
}
export const quiet = (run, now) => !run.ended && now - run.seen > QUIET;
export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
