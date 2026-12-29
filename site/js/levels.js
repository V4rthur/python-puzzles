// Three levels in each of the eight skills. Design: docs/superpowers/specs/2026-12-29-levels-design.md
import { EXTRA, rowOf } from './lessons.js';
import { after } from './skills.js';
import { storage, getStudent, dataKey } from './store.js';
import { T } from './ui.js';

export const LEVELS = [T('Easy', 'Oson'), T('Medium', "O'rta"), T('Hard', 'Qiyin')];
export const SAYS = [T('Say what a short program prints', 'Qisqa dastur nima chiqarishini ayting'),
  T('Fix a program, or read one from a later lesson', "Dasturni tuzating yoki keyingi darslardagisini o'qing"),
  T('Write your own program', "O'z dasturingizni yozing")];

// p1 to p4 are read, `fix` is mended, the others are written. From lesson 10 on (classes, SQL, pandas) each is one level harder.
export function levelOf({ quiz, qid }) {
  if (quiz === EXTRA.quiz) return qid.startsWith('easy-') ? 0 : qid.startsWith('mid-') ? 1 : 2; // its ids name the level
  const late = rowOf(quiz).no >= 10;
  return /^p\d$/.test(qid) ? Number(late) : qid === 'fix' && !late ? 1 : 2;
}
// The places of a level's exercises in the skill's list.
export const rowsOf = (skill, level) => skill.exercises.flatMap((e, i) => levelOf(e) === level ? [i] : []);
export const isOver = (skill, level, solved) => rowsOf(skill, level).every(i => solved[i]);
// The first one that is not solved; in a finished level the first one.
export const firstIn = (skill, level, solved) => { const rows = rowsOf(skill, level), i = rows.find(j => !solved[j]); return i === undefined ? rows[0] : i; };
// Where Next goes from exercise `at` without leaving its level, or -1.
export function nextIn(skill, solved, at, again) {
  const rows = rowsOf(skill, levelOf(skill.exercises[at])), i = after(rows.map(j => solved[j]), rows.indexOf(at), again);
  return i < 0 ? -1 : rows[i];
}
// The level to offer after `level`: the next harder one with something left, else an easier one that was left out, or -1.
export const onward = (skill, level, solved) => {
  const left = [0, 1, 2].filter(n => n !== level && !isOver(skill, n, solved)), harder = left.find(n => n > level);
  return harder !== undefined ? harder : left.length ? left[0] : -1;
};

// The level used last, in this browser for each student. Without a sign-in or storage it is Easy.
const key = () => { const s = getStudent(); return s && dataKey(s, 'skill~level'); };
export function loadLevel() {
  try { const n = Number(storage.getItem(key())); return n === 1 || n === 2 ? n : 0; } catch { return 0; }
}
export function saveLevel(level) {
  try { if (key()) storage.setItem(key(), String(level)); } catch { /* blocked: every skill opens on Easy */ }
}
