// The "Trial page" tab of the teacher page: what "Count by name" saved for students who did it alone.
// Their names, words and programs only ever go in as text (el, textContent).
import { el } from './ui.js';
import { SCREENS } from '../trials/count-by-name.js';
import { TASKS, LONG, runsOf, working, longest, lastTask, alone, minutes, total, hintsUsed, verdict } from '../trials/record.js';

const FEEL = ['Yes', 'Maybe', 'Not yet'], RESULT = { first: 'right on the first try', later: 'solved', shown: 'answer shown' };
let open = null; // the run whose tasks are shown; it stays open after Refresh

export const trialLink = group => new URL(`try-count.html?g=${encodeURIComponent(group)}`, location.href).href;

// `button(text, onClick, props)` and `remove(run)` are the teacher page's own.
export function showTrial(box, rows, { button, remove }) {
  const runs = runsOf(rows), now = Date.now();
  if (!runs.length) return box.append(el('p', { textContent: 'Nobody has started the trial page with the link of this group yet.' }));
  const card = (value, text) => el('li', {}, el('strong', { textContent: value }), ` ${text}`), means = verdict(runs, now);
  // The label names the value where the phone layout has no column headings.
  const cell = (label, textContent) => { const td = el('td', { textContent }); td.setAttribute('data-label', label); return td; };
  const panel = el('div', { id: 'panel' });
  const show = run => {
    open = run.run;
    showRun(panel, run, now, button);
    const title = panel.querySelector('h3');
    title.scrollIntoView();
    title.focus();
  };
  box.append(
    el('ul', { className: 'cards' }, card(runs.length, 'students started'), card(runs.filter(alone).length, 'solved the last task without the explained solution'),
      card(runs.filter(r => r.feel === 0).length, 'could do a similar one alone tomorrow')),
    el('div', { className: 'means' }, el('h3', { textContent: means.title }), el('p', { textContent: means.text })),
    el('div', { className: 'scroll' }, el('table', { className: 'students' },
      el('thead', {}, el('tr', {}, ...['Name', 'Stopped longest', 'Hints', 'Last task', 'Alone tomorrow?', 'Time', 'Actions'].map(text => el('th', { scope: 'col', textContent: text })))),
      el('tbody', {}, ...runs.map(run => {
        const stop = longest(run);
        return el('tr', {}, el('th', { scope: 'row', textContent: run.name }),
          cell('Stopped longest', stop ? `Task ${stop.task + 1}, ${minutes(stop.ms)}` : 'nowhere'), cell('Hints', hintsUsed(run)), cell('Last task', lastTask(run, now)),
          cell('Alone tomorrow?', run.feel === null ? '–' : FEEL[run.feel]), cell('Time', minutes(total(run))),
          el('td', { className: 'actions' }, button('View', () => show(run)), button('Delete', () => remove(run), { className: 'danger' })));
      })))),
    el('p', { className: 'note', textContent: 'A stop is a pause of 2 to 10 minutes without a touch. A longer pause, or time in another tab, counts as away. ' +
      'Without a sign for 30 minutes, a student counts as gone. Delete removes one row, for example your own test.' }),
    panel);
  const shown = runs.find(r => r.run === open);
  if (shown) showRun(panel, shown, now, button);
}

function showRun(panel, run, now, button) {
  const stop = longest(run), early = run.ended && run.task < TASKS - 1;
  const rows = run.tasks.map((task, i) => {
    const seen = task.time || task.hints || task.result, here = !task.result && i === run.task, name = el('td', {}, `${i + 1}. ${SCREENS[i + 1].title.en}`);
    const code = (label, text) => name.append(el('details', {}, el('summary', { textContent: label }), el('pre', { textContent: text })));
    if (task.missed) name.append(el('p', { className: 'note', textContent: `Wrong pick: ${task.missed}` }));
    if (task.tried) code('Last wrong try', task.tried);
    // Their own program matters where they wrote it alone, or where they stopped.
    if (task.code && task.code !== task.tried && (i === TASKS - 1 || here)) code(task.result ? 'Their program' : 'Code when they stopped', task.code);
    const result = task.result ? RESULT[task.result] : !here ? seen ? 'not finished' : 'not opened' : working(run, now) ? 'working on it' : !run.ended ? 'left here' : early ? 'stopped here' : 'not solved';
    return el('tr', { className: stop && stop.task === i ? 'stuck' : '' }, name, ...[result, seen ? task.wrong : '', seen ? task.hints : '', seen ? minutes(task.time) : '',
      task.stop >= LONG ? minutes(task.stop) : '', task.away >= LONG ? minutes(task.away) : ''].map(text => el('td', { textContent: text })));
  });
  const words = [[early ? 'What made you stop?' : 'Where did you want to stop?', run.words[0]], ['What did you do that you are proud of?', run.words[1]]].filter(w => w[1].trim());
  panel.textContent = '';
  panel.append(el('h3', { textContent: `${run.name}: the nine tasks`, tabIndex: -1 }),
    ...(words.length ? words.map(([q, a]) => el('div', {}, el('p', { className: 'note', textContent: q }), el('blockquote', { textContent: a })))
      : [el('p', { className: 'note', textContent: 'No words from this student.' })]),
    ...(run.direct ? [el('p', { textContent: 'Chose "Try it alone first".' })] : []),
    el('div', { className: 'scroll' }, el('table', { className: 'tasks' },
      el('thead', {}, el('tr', {}, ...['Task', 'Result', 'Wrong tries', 'Hints', 'Time', 'Longest stop', 'Away'].map(text => el('th', { scope: 'col', textContent: text })))), el('tbody', {}, ...rows))),
    el('p', { className: 'actions' }, button('Close', () => { open = null; panel.textContent = ''; })));
}
