// "Am I getting better?": one line under a program solved with less help than the last one of the same skill. No page code here.
import { pointsOf, resultOf } from './core.js';
import { PATH } from './skills.js';
import { T } from './ui.js';

const timeOf = s => Date.parse(s.checked_at);

// What a question took until it was right: { tries, hints (null: not recorded), helped, at, id of the row that solved it }, or null.
// Every row repeats the older answers of its level, so only a changed answer is a new try.
export function effort(subs, { part, q }) {
  let tries = 0, last;
  for (const s of subs.filter(s => s.part === part.id && Number.isFinite(timeOf(s))).sort((a, b) => timeOf(a) - timeOf(b))) {
    const result = resultOf(s, q), answer = s.answers?.[q.id];
    if (result === null) continue;
    if (!tries || (typeof answer === 'string' && answer !== last)) tries++;
    if (typeof answer === 'string') last = answer;
    if (result < pointsOf(q)) continue;
    const hints = s.answers?.[`${q.id}.hints`];
    return { tries, hints: typeof hints === 'string' && /^\d$/.test(hints) ? Number(hints) : null, helped: Boolean(s.answers?.[`${q.id}.help`]), at: timeOf(s), id: s.id };
  }
  return null;
}

// The line for a question whose check was just saved, or null: not better, nothing to compare with, or solved before.
// `quizzes`: loaded quiz objects by id, null for one that did not load; `load`: store.js.
export function betterLine(quizzes, load, quiz, qid) {
  const skill = PATH.find(s => s.exercises.some(e => e.quiz === quiz && e.qid === qid));
  if (!skill) return null;
  const find = e => (quizzes[e.quiz]?.parts ?? []).flatMap(part => part.items.map(q => ({ part, q }))).find(x => x.q.id === e.qid && x.q.type === 'code');
  const took = e => { const found = find(e); return found ? effort(load(e.quiz).subs, found) : null; };
  const now = took({ quiz, qid }), newest = load(quiz).subs.reduce((a, b) => !a || timeOf(b) >= timeOf(a) ? b : a, null);
  if (!now || now.id !== newest.id || now.helped) return null;
  const before = skill.exercises.filter(e => e.quiz !== quiz || e.qid !== qid).map(took).filter(Boolean).reduce((a, b) => !a || b.at > a.at ? b : a, null);
  if (!before) return null;
  const { en, uz } = skill.name, hints = now.hints ?? 0;
  if (before.hints !== null && hints < before.hints) return T(
    `Solved ${hints ? `with ${hints} hint${hints > 1 ? 's' : ''}` : 'without hints'}. Last time in “${en}” you opened ${before.hints}.`,
    `${hints ? `${hints} ta maslahat bilan` : 'Maslahatsiz'} yechdingiz. O'tgan safar “${uz}” bo'yicha ${before.hints} ta maslahat ochgan edingiz.`);
  if (hints === (before.hints ?? 0) && now.tries < before.tries) return T(
    `Solved on try ${now.tries}. Last time in “${en}” it took ${before.tries} tries.`,
    `${now.tries}-urinishda yechdingiz. O'tgan safar “${uz}” bo'yicha ${before.tries} ta urinish kerak bo'lgan edi.`);
  return null;
}
