// The rank scene, the part without a page. The rules: docs/superpowers/specs/2026-12-29-clans-ranks-design.md, "Moons" and "Rank".
import { PATH } from './skills.js';
import { rowsOf } from './levels.js';
import { dataKey } from './store.js';

const whatOf = ({ quiz, qid }) => `${quiz}.${qid}`;
const lists = PATH.map(s => [0, 1, 2].map(l => rowsOf(s, l)));

// What the page keeps of a reply of the database's `me`, or null when it is not one.
export function readMe(reply) {
  if (!reply || ![reply.gold, reply.levels, reply.ready].every(Array.isArray)) return null;
  return { gold: reply.gold, levels: reply.levels, ready: reply.ready.length + (reply.open ? 1 : 0) };
}
// The eight skills for the picture and the words. `rows`: places in the skill's list, Easy first; `moons`: 0 not solved, 1 solved, 2 gold.
export function skillsOf(solved, mine) {
  const gold = new Set(mine ? mine.gold : []), levels = mine ? mine.levels : [];
  return PATH.map((s, i) => ({ id: s.id, name: s.name, rows: lists[i],
    moons: lists[i].map(row => row.map(k => gold.has(whatOf(s.exercises[k])) ? 2 : solved[s.id][k] ? 1 : 0)),
    held: [0, 1, 2].map(l => levels.includes(`${s.id}:${l}`)) }));
}
export const nextOf = ({ rows, moons }) => { const at = moons.flat().indexOf(0); return at < 0 ? -1 : rows.flat()[at]; };
export const rankOf = mine => mine && mine.levels.length;

// The moon that turned gold since the last visit: the one that brought a level, else the last one.
export function newGold(before, after) {
  if (!before) return null;
  const fresh = after.gold.filter(w => !before.gold.includes(w)).flatMap(w => {
    for (let i = 0; i < 8; i++) { const at = lists[i].flat().findIndex(k => whatOf(PATH[i].exercises[k]) === w); if (at >= 0) return [{ skill: i, at }]; }
    return [];
  }).reverse();
  for (const level of [2, 1, 0]) for (const { skill, at } of fresh) {
    const name = `${PATH[skill].id}:${level}`;
    if (after.levels.includes(name) && !before.levels.includes(name) && at < lists[skill].slice(0, level + 1).flat().length) return { skill, at, level };
  }
  return fresh.length ? { ...fresh[0], level: -1 } : null;
}

// The last reply, in this browser for each student: the rank shows at once, and what is new can be told.
export function remember(storage, student, mine) { try { storage.setItem(dataKey(student, 'rank'), JSON.stringify(mine)); } catch { /* blocked: the next visit waits for the reply */ } }
export function recall(storage, student) {
  try { const kept = JSON.parse(storage.getItem(dataKey(student, 'rank'))); return kept && Array.isArray(kept.gold) && Array.isArray(kept.levels) ? kept : null; } catch { return null; }
}
