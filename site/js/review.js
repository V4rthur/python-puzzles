// Spaced review ("My gaps"): what comes back and when, worked out from saved submissions (the misses) and saved
// review rows (the progress). No DOM, network or storage here.
import { autoItems, resultOf, pointsOf } from './core.js';
import { dayOf } from './twins.js';

// Days until the next review: after the miss, then after the first and the second right review.
const GAPS = [1, 3, 7];
const SESSION = 5;

const asDate = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (day, n) => { const date = asDate(day); date.setDate(date.getDate() + n); return dayOf(date); };
// Rounded: a clock change makes a day 23 or 25 hours.
export const daysUntil = (due, day) => Math.round((asDate(due) - asDate(day)) / 86400000);

export const isReview = r => r?.source === 'review' && typeof r.id === 'string' && typeof r.concept === 'string'
  && typeof r.item_id === 'string' && typeof r.correct === 'boolean' && Number.isFinite(Date.parse(r.checked_at));

// The times a question was missed. Each submission repeats the earlier results of its level, so only a result that
// turns wrong, or a different answer that is still wrong, is a new miss.
function misses(subs, item) {
  const out = [];
  let wrong = false, answer;
  const sorted = subs.filter(s => s.part === item.part && Number.isFinite(Date.parse(s.checked_at)))
    .sort((a, b) => Date.parse(a.checked_at) - Date.parse(b.checked_at));
  for (const s of sorted) {
    const result = resultOf(s, item);
    if (result == null) continue;
    const now = result < pointsOf(item), typed = s.answers?.[item.id];
    if (now && (!wrong || (typeof typed === 'string' && typed !== answer))) out.push(Date.parse(s.checked_at));
    wrong = now;
    if (typeof typed === 'string') answer = typed;
  }
  return out;
}

// The day an item is due next, or null when it is not on the list.
function dueDay(missed, reviews) {
  const events = [...missed.map(time => ({ time })), ...reviews.map(r => ({ time: Date.parse(r.checked_at), review: r }))]
    .sort((a, b) => a.time - b.time || Number(Boolean(a.review)) - Number(Boolean(b.review)));
  let due = null, step = 0, left = null;
  for (const { time, review } of events) {
    const day = dayOf(new Date(time));
    if (!review) {
      // Not on the day it left: trying again after the last review changes nothing.
      if (!due && day !== left) { step = 0; due = addDays(day, GAPS[0]); }
    } else if (due && day >= due) {
      step = review.correct ? step + 1 : 0;
      if (step === GAPS.length) { due = null; left = day; }
      else due = addDays(day, GAPS[step]);
    }
  }
  return due;
}

// Everything on the list. `quizzes`: loaded quiz objects by id; `subsOf(quizId)`: that quiz's submissions;
// `rows`: review rows; `ideas`: the idea registry. A tagged question is reviewed through its ideas.
export function schedule(quizzes, subsOf, rows, ideas) {
  const reviews = rows.filter(isReview), questions = [], tagged = new Map();
  for (const [quiz, data] of Object.entries(quizzes)) {
    const subs = subsOf(quiz);
    for (const item of autoItems(data)) {
      const missed = misses(subs, item);
      if (!item.concepts) {
        const due = dueDay(missed, reviews.filter(r => r.concept === quiz && r.item_id === item.id));
        if (due) questions.push({ kind: 'question', key: `${quiz}:${item.id}`, concept: quiz, quiz, qid: item.id, due });
        continue;
      }
      for (const idea of item.concepts.filter(c => Object.prototype.hasOwnProperty.call(ideas, c))) {
        if (!tagged.has(idea)) tagged.set(idea, { quiz, missed: [] });
        tagged.get(idea).missed.push(...missed);
      }
    }
  }
  const found = [...tagged].flatMap(([idea, { quiz, missed }]) => {
    const due = dueDay(missed, reviews.filter(r => r.concept === idea));
    return due ? [{ kind: 'idea', key: idea, concept: idea, quiz, due }] : [];
  });
  return [...questions, ...found];
}

const byDue = items => [...items].sort((a, b) => a.due.localeCompare(b.due));

// One review: the most overdue, mixed so that neighbours do not give each other away.
export function dueNow(items, day, random = Math.random) {
  const chosen = byDue(items.filter(i => i.due <= day)).slice(0, SESSION);
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen;
}

export const coming = (items, day) => byDue(items.filter(i => i.due > day));
