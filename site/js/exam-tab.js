// The "Exam" tab of the teacher page. Names, programs and pasted text only ever go in as text (el, textContent).
import { el } from './ui.js';
import { TASKS, TITLE } from '../exams/cinema.js';
import { runsOf, quiet, clock, sum, ALL } from '../exams/record.js';

let open = null; // the run whose programs are shown; it stays open after Refresh

export const examLink = group => new URL(`exam.html?g=${encodeURIComponent(group)}`, location.href).href;
const time = s => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
const got = run => sum(run.points.map(p => p || 0));
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// `button(text, onClick, props)` and `remove(run)` are the teacher page's own.
export function showExam(box, rows, { button, remove }) {
  const runs = runsOf(rows), now = Date.now(), done = runs.filter(r => r.ended);
  if (!runs.length) return box.append(el('p', { textContent: 'Nobody has started the exam with the link of this group yet.' }));
  const card = (value, text) => el('li', {}, el('strong', { textContent: value }), ` ${text}`);
  // The label names the value where the phone layout has no column headings.
  const cell = (label, textContent) => { const td = el('td', { textContent }); td.setAttribute('data-label', label); return td; };
  const panel = el('div', { id: 'panel' });
  const show = run => {
    open = run.run;
    showRun(panel, run, button);
    const title = panel.querySelector('h3');
    title.scrollIntoView();
    title.focus();
  };
  box.append(
    el('p', { className: 'note', textContent: `"${TITLE.en}"` }),
    el('ul', { className: 'cards' }, card(`${done.length} of ${runs.length}`, 'finished'), card(done.filter(r => got(r) === ALL).length, 'solved everything'),
      ...TASKS.map((t, i) => card(`${done.filter(r => r.points[i] === t.points).length} of ${done.length}`, `solved task ${i + 1}: ${t.name.en}`))),
    el('div', { className: 'scroll' }, el('table', { className: 'students' },
      el('thead', {}, el('tr', {}, ...['Name', ...TASKS.map((_, i) => `Task ${i + 1}`), 'Points', 'Time', 'Left the page', 'Large pastes', 'Actions'].map(text => el('th', { scope: 'col', textContent: text })))),
      el('tbody', {}, ...runs.map(run => el('tr', {}, el('th', { scope: 'row', textContent: run.name }),
        ...TASKS.map((t, i) => cell(`Task ${i + 1}`, run.points[i] !== null ? `${run.points[i]} of ${t.points}` : run.ended ? 'not checked' : '–')),
        cell('Points', run.ended ? `${got(run)} of ${ALL}` : quiet(run, now) ? `no sign for ${Math.round((now - run.seen) / 60000)} min` : `on task ${run.task + 1}`),
        cell('Time', time(run.spent) + (run.over ? ', time was up' : '')),
        cell('Left the page', run.left.length ? `${some(run.left.length, 'time')}, ${time(sum(run.left.map(l => l.for)))}` : '–'),
        cell('Large pastes', run.pastes.length || '–'),
        el('td', { className: 'actions' }, button('View', () => show(run)), button('Delete', () => remove(run), { className: 'danger' }))))))),
    el('p', { className: 'note', textContent: 'Leaving and pasting are signs, not proof: a notification or another window also counts as leaving, and a phone under the desk is not seen. ' +
      'Look at the program, or ask the student to explain one line, before you decide. An open page saves every 2 minutes. "Not checked": Python did not load on that computer.' }),
    panel);
  const shown = runs.find(r => r.run === open);
  if (shown) showRun(panel, shown, button);
}

function showRun(panel, run, button) {
  const log = [...run.left.map(l => ({ at: l.at, text: `left the page for ${time(l.for)}` })),
    ...run.pastes.map(p => ({ at: p.at, text: `pasted ${p.size} characters into task ${p.task + 1}`, more: p.text }))].sort((a, b) => a.at - b.at);
  panel.textContent = '';
  panel.append(el('h3', { textContent: `${run.name}: the exam`, tabIndex: -1 }),
    ...(log.length ? [el('ul', { className: 'log' }, ...log.map(e => el('li', {}, `At ${clock(e.at)}: ${e.text}`,
      ...(e.more ? [el('details', {}, el('summary', { textContent: 'The pasted text' }), el('pre', { textContent: e.more }))] : []))))]
      : [el('p', { className: 'note', textContent: 'Never left the page, and pasted nothing large.' })]),
    ...TASKS.flatMap((t, i) => [el('h4', { textContent: `Task ${i + 1}${run.points[i] === null ? '' : ` (${run.points[i]} of ${t.points} points)`}: ${t.name.en}` }),
      run.code[i].trim() ? el('pre', { textContent: run.code[i] }) : el('p', { className: 'note', textContent: 'Empty.' })]),
    el('p', { className: 'actions' }, button('Close', () => { open = null; panel.textContent = ''; })));
}
