// Gold questions, the part without a page: gold.js and the main page's button use it. The rules are in db/gold.sql.
import { T } from './ui.js';
import { PATH, skillUrl } from './skills.js';
import { levelOf } from './levels.js';

// Not used any more: every skill has questions. A browser may still hold an older page file that asks for it.
export const GOLD_SKILLS = PATH.filter(s => ['add', 'count'].includes(s.id));

// 'lesson-20.report' as { skill, level, url }, or null when this browser's list does not have it.
export function exerciseOf(what) {
  for (const skill of PATH) for (const e of skill.exercises) if (`${e.quiz}.${e.qid}` === what) return { skill, level: levelOf(e), url: skillUrl(skill, e) };
  return null;
}

// How many questions wait, for the button on the main page. `me`: asks the database. Nothing that goes wrong there may show here.
export async function goldCount(me) {
  try { const { ready, open } = await me(); return ready.length + (open ? 1 : 0); } catch { return 0; }
}

export const daysAgo = (at, now) => Math.max(7, Math.floor((now - Date.parse(at)) / 86400000));

const DAYS = [T('Sunday', 'yakshanba'), T('Monday', 'dushanba'), T('Tuesday', 'seshanba'), T('Wednesday', 'chorshanba'), T('Thursday', 'payshanba'), T('Friday', 'juma'), T('Saturday', 'shanba')];
const MONTHS = [T('January', 'yanvar'), T('February', 'fevral'), T('March', 'mart'), T('April', 'aprel'), T('May', 'may'), T('June', 'iyun'),
  T('July', 'iyul'), T('August', 'avgust'), T('September', 'sentabr'), T('October', 'oktabr'), T('November', 'noyabr'), T('December', 'dekabr')];
export function dateText(d) {
  const day = DAYS[d.getDay()], month = MONTHS[d.getMonth()], time = [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
  return T(`${day.en}, ${d.getDate()} ${month.en}, at ${time}`, `${d.getDate()}-${month.uz}, ${day.uz} kuni soat ${time} da`);
}
