// The main path: eight things a program can do, and which exercises practise each. Design: docs/superpowers/specs/2026-12-25-new-main-page-design.md
import { LESSONS, EXTRA } from './lessons.js';
import { earned } from './core.js';
import { SKILLS } from '../trials/stuck.js';
import { T } from './ui.js';

const quizOf = no => no === 'x' ? EXTRA.quiz : LESSONS.find(l => l.no === Number(no)).quiz;
const S = (id, learn, list, name = SKILLS[id].name) => ({ id, name, learn: Number(learn) ? `learn.html?l=${quizOf(learn)}` : learn,
  exercises: list.split(' ').map(e => { const [no, qid] = e.split('.'); return { quiz: quizOf(no), qid }; }) });

// `6.p1` is question p1 of lesson 6, `x.votes` an exercise that is in no lesson. Plain Python comes first; the later ones need files, pandas or SQL. No exercise is in two skills.
export const PATH = [
  S('cut', 2, '2.p1 2.p2 7.p2 x.signup x.settings 9.p3 12.p2 13.p3 14.p1 15.table', T('Cut it', 'Kesing')), // the check "Where are you stuck?" does not ask for this one
  S('clean', 2, '1.p4 2.p4 2.fix x.mid-yes 2.decode x.mid-date 13.fix 18.fix'),
  S('keep', 5, '5.p2 5.fix 6.p3 7.fix x.flats x.visitors 17.p2 19.p1 19.p2 19.p4 19.fix 24.p2'),
  S('add', 6, '4.p4 6.p1 6.fix x.basket x.account 8.p3 8.fix 11.route 14.p4 17.p4 21.p3'),
  S('count', 'try-count.html', '2.p3 7.p4 x.votes x.register 12.p4 20.p1 20.p2 20.p4 21.p4 24.p1 20.report'),
  S('best', 3, '3.p2 3.fix x.easy-high x.easy-loop 6.diary 8.shop 16.p2 16.p4 18.p1 18.p4 18.rank'),
  S('look', 4, '4.p1 4.p2 4.fix 7.day 21.office 22.p2 22.p3 22.p4 22.join'),
  S('survive', 9, '5.p3 9.p1 9.p2 9.fix x.mid-ages 9.rescue 14.fix x.mid-mean 17.repair 24.library'),
];

// One yes or no for each exercise: full points in any try. `quizzes`: loaded quiz objects by id, null for one that did not load.
export const solvedIn = (skill, quizzes, loadData) => skill.exercises.map(({ quiz, qid }) =>
  Boolean(quizzes[quiz]) && earned(quizzes[quiz], loadData(quiz).subs).has(qid));

// Where Next goes from exercise `at`: the next one that is not solved, or -1, back to the flower. `again`: a finished skill is walked through once more.
export const after = (solved, at, again) => solved.findIndex((done, i) => i > at && (again || !done));

export const skillUrl = (skill, { quiz, qid }) => `lesson.html?q=${quiz}&skill=${skill.id}#${qid}`;

// What the code of a "Fix the code" question has to do is said in the question before it. Outside the lesson it has to be said here (null: nothing to add).
export const goalOf = (part, q) => {
  const why = q.id === 'fix' && part.items.find(i => i.id === 'why');
  return why ? T(why.prompt.en.split(' The code below')[0], why.prompt.uz.split(' Quyidagi kod')[0]) : null;
};
