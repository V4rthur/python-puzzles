// Learning progress for the teacher: one row in the submissions for each step forward, and what the teacher page reads from them.
import { LEARN } from './lessons.js';

export const QUIZ = 'learn';

// How many ideas are finished. `starts`: the first screen of each idea (createLesson().starts).
export const ideasDone = ({ at, done }, starts) => done ? starts.length : starts.filter(s => s > 0 && s <= at).length;

// Numbers go as text: the student's own history keeps nothing else.
export const rowOf = (lesson, { ideas, of }, { id, group, name }, now = Date.now()) => ({ id, group_code: group, name, quiz: QUIZ, part: lesson,
  answers: { ideas: String(ideas), of: String(of) }, results: {}, checked_at: new Date(now).toISOString() });

// Anyone can send any row: only a learning lesson and a possible number count.
function stepOf({ quiz, part, answers }) {
  if (quiz !== QUIZ || !LEARN.includes(part) || !answers) return null;
  const { ideas, of } = answers;
  if (typeof ideas !== 'string' || typeof of !== 'string' || !/^\d$/.test(ideas) || !/^[1-9]$/.test(of) || Number(ideas) > Number(of)) return null;
  return { ideas: Number(ideas), of: Number(of), done: ideas === of };
}

// One entry for each student, `lessons` by id with the furthest step. `known`: [{ key, name }], students to list even without a row.
export function learningOf(rows, known = []) {
  const all = new Map(known.map(({ key, name }) => [key, { key, name, lessons: {} }]));
  for (const row of rows.slice().sort((a, b) => Date.parse(a.checked_at) - Date.parse(b.checked_at))) {
    const step = stepOf(row);
    if (!step) continue;
    if (!all.has(row.name_key)) all.set(row.name_key, { key: row.name_key, lessons: {} });
    const student = all.get(row.name_key), before = student.lessons[row.part];
    student.name = row.name;
    if (!before || step.ideas / step.of > before.ideas / before.of) student.lessons[row.part] = step;
  }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
}
