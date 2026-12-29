// Teacher page. English only. Database text only ever goes in as text (el, textContent).
import { signIn, rest, fetchAll } from './api.js';
import { unsigned } from './account.js';
import { hardest, nameKey } from './core.js';
import { LESSONS, EXTRA, LEARN } from './lessons.js';
import { QUIZ as LEARNING, learningOf } from './learn-report.js';
import { el, configured } from './ui.js';
import { cleanCode, where, students, studentRow, markItems, markRows, csvText, createDrafts, overview, noStudents, newCode, questionName, nextToMark } from './report.js';
import { showCode } from './store.js';
import { showTrial, trialLink } from './trial-tab.js';
import { QUIZ as TRIAL } from '../trials/record.js';
import { showExam, examLink } from './exam-tab.js';
import { QUIZ as EXAM } from '../exams/record.js';

const KEY = 'pz:teacher-token';
const app = document.getElementById('app'), message = document.getElementById('message');
let token = null, lessons = [], groups = [];
let group = '', lessonId = '', openKey = null, tab = 'class';
// Grows with every new view, so a slow answer cannot draw over a newer one.
let view = 0;
// In memory only, so it outlives redraws and a new sign-in, not a reload.
const drafts = createDrafts();
// Loads the open list of student codes again; each dashboard redraw replaces it.
let reloadCodes = async () => {};
addEventListener('beforeunload', e => {
  if (!drafts.size) return;
  e.preventDefault();
  e.returnValue = '';
});

// Blocked storage (private mode) only means signing in again after a reload.
try { token = sessionStorage.getItem(KEY); } catch { /* keep null */ }
function keepToken(value) {
  token = value;
  try { value ? sessionStorage.setItem(KEY, value) : sessionStorage.removeItem(KEY); } catch { /* memory only */ }
}

function say(text, bad = true) {
  message.textContent = text;
  message.className = bad ? 'msg no' : 'msg ok';
}

const clear = node => { node.textContent = ''; return node; };
const button = (text, onClick, props = {}) => {
  const node = el('button', { type: 'button', textContent: text, ...props });
  if (onClick) node.onclick = () => run(node, onClick);
  return node;
};

// Every action goes through here: one click at a time, errors shown, an expired sign-in returns to the form.
async function run(control, action) {
  if (control) control.disabled = true;
  say('');
  try { await action(); } catch (e) {
    if (e.status === 401) signOut('Your sign-in has ended. Sign in again.');
    else say(e.status ? `The database refused: ${e.message}` : `Cannot connect (${e.message}). Try again.`);
  } finally { if (control) control.disabled = false; }
}

function signOut(text = '') {
  keepToken(null);
  view++;
  openKey = null;
  showLogin();
  say(text);
}

function showLogin() {
  const email = el('input', { type: 'email', id: 'email', required: true, autocomplete: 'username' });
  const password = el('input', { type: 'password', id: 'password', required: true, autocomplete: 'current-password' });
  const submit = el('button', { type: 'submit', textContent: 'Sign in', disabled: !configured });
  const form = el('form', {}, el('label', {}, 'Email', email), el('label', {}, 'Password', password), submit);
  form.onsubmit = e => {
    e.preventDefault();
    run(submit, async () => {
      let signedIn;
      try { signedIn = await signIn(email.value.trim(), password.value); } catch (error) {
        if (error.status === 400) return say('Wrong email or password, or the email is not confirmed.');
        // Not an expired sign-in: nobody is signed in yet.
        return say(error.status ? `Sign-in failed: ${error.message}` : `Cannot connect (${error.message}). Try again.`);
      }
      keepToken(signedIn);
      await start();
    });
  };
  clear(app).append(form);
  if (!configured) say('This site is not set up yet (not configured). See db/SETUP.md.');
}

async function start() {
  const mine = ++view;
  clear(app).append(el('p', { textContent: 'Loading…' }), button('Sign out', () => signOut()));
  // A non-teacher would only get empty lists, so ask first.
  const teacher = await rest('rpc/is_teacher', { method: 'POST', body: {} }, token);
  if (mine !== view) return;
  if (teacher !== true) {
    return clear(app).append(el('h2', { textContent: 'No access' }),
      el('p', { textContent: 'This account is not a teacher account.' }), button('Sign out', () => signOut()));
  }
  // The hidden lessons come last, then the exercises that show only in the skills.
  lessons = await Promise.all([...LESSONS.filter(l => !l.hidden), ...LESSONS.filter(l => l.hidden), EXTRA].map(async l => ({
    number: l.number, hidden: l.hidden, label: l === EXTRA ? 'Skill exercises' : l.hidden ? `${l.title.en} (hidden)` : `${l.number}. ${l.title.en}`, quiz: (await import(`../quizzes/${l.quiz}.js`)).default,
  })));
  if (mine !== view) return;
  await loadGroups();
}

async function loadGroups() {
  const mine = ++view;
  const list = await fetchAll('groups?order=code', token);
  if (mine !== view) return;
  groups = list;
  if (!groups.some(g => g.code === group)) { group = groups[0]?.code ?? ''; openKey = null; }
  if (!lessons.some(l => l.quiz.id === lessonId)) lessonId = lessons[0].quiz.id;
  showDashboard();
  await loadReport();
}

function showDashboard() {
  const code = el('input', { id: 'new-code', required: true, maxLength: 20, autocomplete: 'off', spellcheck: false });
  const create = el('button', { type: 'submit', textContent: 'Create group' });
  const form = el('form', {}, el('label', {}, 'New group code (4 to 20 characters)', code), create);
  form.onsubmit = e => {
    e.preventDefault();
    run(create, async () => {
      const next = cleanCode(code.value);
      if (!next) return say('A group code needs 4 to 20 characters.');
      try { await rest('groups', { method: 'POST', body: { code: next } }, token); } catch (error) {
        if (error.code !== '23505') throw error;
        return say(`Group ${next} already exists.`);
      }
      group = next;
      openKey = null;
      await loadGroups();
      say(`Group ${next} created.`, false);
    });
  };

  const parts = [el('p', {}, button('Sign out', () => signOut()))];
  if (!group) return clear(app).append(...parts, el('h2', { textContent: 'Groups' }), form, el('p', { textContent: 'No groups yet.' }));

  const current = groups.find(g => g.code === group);
  const picker = (label, id, options, value, onChange) => {
    const select = el('select', { id }, ...options.map(([v, text]) => el('option', { value: v, textContent: text })));
    select.value = value;
    select.onchange = () => { onChange(select.value); openKey = null; };
    return el('label', {}, label, select);
  };
  parts.push(
    picker('Group', 'group', groups.map(g => [g.code, g.open ? g.code : `${g.code} (closed)`]), group,
      // The page is redrawn, so keyboard focus is put back on the list.
      value => { group = value; showDashboard(); document.getElementById('group').focus(); run(null, loadReport); }),
    el('p', { textContent: current.open ? 'Open: students can sign in and send answers.'
      : 'Closed: new sign-ins and answers are refused.' }),
  );
  // Results are the daily job, so they come first; managing the group follows.
  const manage = [
    el('h2', { textContent: 'Group settings' }),
    el('p', { className: 'actions' },
      button(current.open ? 'Close group' : 'Open group', async () => {
        await rest(`groups?${where({ code: group })}`, { method: 'PATCH', body: { open: !current.open } }, token);
        await loadGroups();
      }),
      button('Delete group', async () => {
        const gone = group;
        if (!confirm(`Delete group ${gone}?\n\nThis removes the group code and the answers and marks of all its students, in every lesson. It cannot be undone.`)) return;
        await rest(`groups?${where({ code: gone })}`, { method: 'DELETE' }, token);
        drafts.drop([gone]);
        await loadGroups();
        say(`Group ${gone} deleted.`, false);
      }, { className: 'danger' })),
    studentCodes(group),
    form,
  ];
  parts.push(
    el('h2', { textContent: 'Results' }),
    el('p', { className: 'actions tabs' }, ...[['class', 'Class overview'], ['lesson', 'One lesson'], ['trial', 'Trial page'], ['exam', 'Exam']].map(([id, text]) => {
      const node = button(text, async () => { tab = id; openKey = null; showDashboard(); await loadReport(); });
      node.setAttribute('aria-pressed', String(tab === id));
      return node;
    })),
    ...(tab === 'lesson' ? [picker('Lesson', 'lesson', lessons.map(l => [l.quiz.id, l.label]), lessonId,
      value => { lessonId = value; run(null, loadReport); })] : []),
    ...(tab === 'trial' ? [
      el('p', { className: 'actions' }, button('Refresh', loadGroups), button('Copy the link for students', () => copyLink(trialLink(group)))),
      el('p', { className: 'note', textContent: '"Count by name", done alone at home. Students type only their name, and the page saves as they go. ' +
        'Use a group of its own, for example TRIAL, so that these names do not mix with your class.' }),
    ] : tab === 'exam' ? [
      el('p', { className: 'actions' }, button('Refresh', loadGroups), button('Copy the link for students', () => copyLink(examLink(group)))),
      el('p', { className: 'note', textContent: 'Three new tasks, 30 minutes, for class. Make a group for each exam, for example EXAM-1, and give the link when the exam begins. ' +
        'Close the group when everybody has sent their work: then nobody can start or send any more.' }),
    ] : [
      el('p', { className: 'actions' }, button('Refresh', loadGroups), button('Download CSV (this group, all lessons)', downloadCSV)),
      el('p', { className: 'note', textContent: 'If Excel shows one column: Data > From Text/CSV, delimiter comma.' }),
    ]),
    el('div', { id: 'report' }));
  clear(app).append(...parts, ...manage);
}

async function loadReport() {
  if (!group) return;
  if (tab === 'class') return loadOverview();
  if (tab === 'trial') return loadRuns(TRIAL, showTrial, run => `Delete this row of ${run.name}?\n\nThis removes what the trial page saved for it. It cannot be undone.`);
  if (tab === 'exam') return loadRuns(EXAM, showExam, run => `Delete this exam of ${run.name}?\n\nThis removes the programs and the points. It cannot be undone.`);
  const mine = ++view, quiz = lessons.find(l => l.quiz.id === lessonId).quiz;
  const box = clear(document.getElementById('report'));
  box.append(el('p', { textContent: 'Loading…' }));
  const filter = where({ group_code: group, quiz: quiz.id });
  let subs, marks, names;
  try {
    [subs, marks, names] = await Promise.all([
      fetchAll(`submissions?${filter}&order=checked_at,id`, token),
      fetchAll(`marks?${filter}&order=name_key,qid`, token),
      // Only for a small mark: without db/accounts.sql, or when it fails, the report shows without it. 401 is an ended sign-in.
      fetchAll(`person_names?${where({ group_code: group })}&order=name_key`, token).catch(e => { if (e.status === 401) throw e; return []; }),
    ]);
  } catch (e) {
    if (mine === view) clear(box).append(el('p', { textContent: 'The results did not load. Press Refresh.' }));
    throw e;
  }
  if (mine !== view) return;
  showReport(clear(box), quiz, subs, marks, unsigned(subs, names));
}

async function loadOverview() {
  const mine = ++view, filter = where({ group_code: group });
  const box = clear(document.getElementById('report'));
  box.append(el('p', { textContent: 'Loading…' }));
  let subs, marks;
  try {
    [subs, marks] = await Promise.all([
      fetchAll(`submissions?${filter}&order=checked_at,id`, token),
      fetchAll(`marks?${filter}&order=name_key,quiz,qid`, token),
    ]);
  } catch (e) {
    if (mine === view) clear(box).append(el('p', { textContent: 'The results did not load. Press Refresh.' }));
    throw e;
  }
  if (mine !== view) return;
  // Learning is not scored: it has a table of its own. The exam has its own tab.
  const all = subs.filter(s => s.quiz !== EXAM);
  subs = all.filter(s => s.quiz !== LEARNING);
  const seen = overview(lessons, subs, marks);
  showOverview(clear(box), seen);
  showLearning(box, learningOf(all, seen.students));
}

// The pages that save whole runs: "Count by name" and the exam. `show` draws the table, `ask(run)` is the question before a delete.
async function loadRuns(quiz, show, ask) {
  const mine = ++view, code = group, filter = where({ group_code: code, quiz });
  const box = clear(document.getElementById('report'));
  box.append(el('p', { textContent: 'Loading…' }));
  let rows;
  try { rows = await fetchAll(`submissions?${filter}&order=checked_at,id`, token); } catch (e) {
    if (mine === view) clear(box).append(el('p', { textContent: 'The results did not load. Press Refresh.' }));
    throw e;
  }
  if (mine !== view) return;
  show(clear(box), rows, { button, remove: async run => {
    if (!confirm(ask(run))) return;
    await rest(`submissions?${where({ group_code: code, quiz, 'answers->>run': run.run })}`, { method: 'DELETE' }, token);
    await loadReport();
    say(`The row of ${run.name} is deleted.`, false);
  } });
}

async function copyLink(link) {
  // Without the right to use the clipboard the link is shown, to copy by hand.
  try { await navigator.clipboard.writeText(link); say(`Copied: ${link}`, false); } catch { say(link, false); }
}

// From the overview to one student's answers in one lesson.
async function openAnswers(lesson, key) {
  tab = 'lesson';
  lessonId = lesson.quiz.id;
  openKey = key;
  showDashboard();
  await loadReport();
  document.querySelector('#panel h3')?.focus();
}

function showOverview(box, { students: list, toMark, reteach }) {
  if (!list.length) return box.append(el('p', { textContent: 'No answers from this group yet.' }));
  const card = (value, text) => el('li', {}, el('strong', { textContent: value }), ` ${text}`);
  const name = lesson => lesson.hidden ? lesson.label : `lesson ${lesson.number}`;
  // A hidden lesson has a column only when somebody answered it.
  const column = i => !lessons[i].hidden || list.some(s => s.cells[i].state !== 'none'), columns = lessons.filter((l, i) => column(i));
  const rows = list.map(student => el('tr', {},
    el('th', { scope: 'row' }, student.name, ...(student.behind ? [el('span', { className: 'flag', textContent: 'behind' })] : [])),
    ...student.cells.map((c, i) => {
      if (!column(i)) return '';
      if (c.state === 'none') return el('td', { className: 'none', textContent: '·', title: 'Not started' });
      const about = `${student.name}, ${name(lessons[i])}: ${c.state === 'done' ? 'finished' : 'started'}, ` +
        `${c.best === null ? 'nothing checked' : `best ${c.best}`}${c.toMark ? ', needs marking' : ''}`;
      const cell = button(String(c.best ?? '–'), () => openAnswers(lessons[i], student.key),
        { className: `cell ${c.state}${c.toMark ? ' mark' : ''}`, title: about });
      cell.setAttribute('aria-label', about);
      return el('td', {}, cell);
    }),
    el('td', { className: 'sum', textContent: `${student.done} of ${lessons.filter(l => !l.hidden).length}` })));
  const missed = reteach.map(r => {
    const lesson = lessons[r.lesson], part = lesson.quiz.parts.find(p => p.id === r.part);
    const q = part.items.find(i => i.id === r.qid);
    const item = el('li', {}, el('strong', { textContent: `${r.pct}%` }),
      ` ${lesson.label} · ${questionName(lesson.quiz, r.qid)} (${r.wrong} of ${r.n} missed)`);
    if (q.prompt) item.append(el('p', { className: 'prompt', textContent: q.prompt.en }));
    if (q.code) item.append(el('pre', { textContent: q.code }));
    item.append(el('details', {}, el('summary', { textContent: 'See who' }),
      el('p', { className: 'actions' }, ...r.who.map(w => button(w.name, () => openAnswers(lesson, w.key))))));
    return item;
  });
  box.append(
    el('ul', { className: 'cards' }, card(list.length, 'students with answers'),
      card(list.filter(s => s.behind).length, 'more than 2 lessons behind the class'), card(toMark, 'written answers waiting for marks')),
    el('h3', { textContent: 'Students and lessons' }),
    el('p', { className: 'note', textContent: 'Those furthest behind come first. A square shows the best score; press it to open the answers. ' +
      'Filled: finished. Outlined: started. Thick line underneath: needs marking.' +
      (columns.some(l => l.hidden) ? ' A dot at the top: a hidden lesson, or the exercises that show only in the skills; point at it to see which. It does not count as finished.' : '') }),
    el('div', { className: 'scroll' }, el('table', { className: 'grid' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: 'Name' }),
        ...columns.map(l => el('th', { scope: 'col', textContent: l.number ?? '•', title: l.label })),
        el('th', { scope: 'col', textContent: 'Finished' }))),
      el('tbody', {}, ...rows))),
    el('h3', { textContent: 'Reteach next' }),
    el('p', { className: 'note', textContent: 'Questions most often missed on the first try, from those at least 3 students tried.' }),
    missed.length ? el('ol', { className: 'reteach' }, ...missed) : el('p', { textContent: 'Nothing to show yet.' }));
}

// How far each student got in the learning lessons (learn-report.js).
function showLearning(box, list) {
  if (!list.length) return;
  const columns = lessons.filter(l => LEARN.includes(l.quiz.id) && (!l.hidden || list.some(s => s.lessons[l.quiz.id])));
  const counted = columns.filter(l => !l.hidden);
  box.append(el('h3', { textContent: 'Learning lessons' }),
    el('p', { className: 'note', textContent: '✓ finished. 3/5: finished 3 of the 5 ideas. ·: not started. Finished means the student reached the end, also with Show answer. ' +
      'Work from before this table was added shows once the student opens that lesson again and moves on.' }),
    el('div', { className: 'scroll' }, el('table', { className: 'grid' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: 'Name' }),
        ...columns.map(l => el('th', { scope: 'col', textContent: l.number ?? '•', title: l.label })),
        el('th', { scope: 'col', textContent: 'Finished' }))),
      el('tbody', {}, ...list.map(s => el('tr', {}, el('th', { scope: 'row', textContent: s.name }),
        ...columns.map(l => {
          const step = s.lessons[l.quiz.id];
          return step ? el('td', { textContent: step.done ? '✓' : `${step.ideas}/${step.of}`, title: `${l.label}: ${step.done ? 'finished' : `${step.ideas} of ${step.of} ideas`}` })
            : el('td', { className: 'none', textContent: '·', title: `${l.label}: not started` });
        }),
        el('td', { className: 'sum', textContent: `${counted.filter(l => s.lessons[l.quiz.id]?.done).length} of ${counted.length}` })))))));
}

function showReport(box, quiz, subs, marks, noKey) {
  const code = group;
  const list = students(subs).map(s => ({ ...s, row: studentRow(quiz, s, marks) }));
  if (!list.length) return box.append(el('p', { textContent: 'No answers for this lesson yet.' }));
  const count = test => list.filter(s => test(s.row)).length;
  box.append(el('p', { className: 'counts', textContent:
    `Started: ${list.length} · Finished: ${count(r => r.finished)} · Students to mark: ${count(r => r.toMark)} · Submissions: ${subs.length}` }));

  const items = quiz.parts.flatMap(p => p.items);
  const hard = hardest(quiz, subs);
  box.append(el('h3', { textContent: 'Hardest questions' }),
    el('p', { className: 'note', textContent: 'Share of students without full points on their first checked try.' }),
    hard.length ? el('ol', { className: 'hardest' }, ...hard.map(h => {
      const q = items.find(i => i.id === h.qid);
      const detail = el('details', {}, el('summary', { textContent: 'Show question' }));
      if (q.prompt) detail.append(el('p', { className: 'prompt', textContent: q.prompt.en }));
      if (q.code) detail.append(el('pre', { textContent: q.code }));
      return el('li', {}, el('strong', { textContent: `${h.pct}%` }), ` (${h.wrong} of ${h.n}) ${questionName(quiz, h.qid)}`, detail);
    })) : el('p', { textContent: 'No checked answers yet.' }));

  const panel = el('div', { id: 'panel' });
  const openStudent = student => {
    openKey = student.key;
    showPanel(panel, quiz, student, marks, nextToMark(list, student.key), openStudent);
    const title = panel.querySelector('h3');
    title.scrollIntoView();
    title.focus();
  };
  const score = (value, max) => `${value ?? '–'}/${max}`;
  const rows = list.map(student => {
    const r = student.row;
    const name = el('th', { scope: 'row', textContent: r.name });
    if (r.unchecked) name.append(el('span', { className: 'flag', textContent: 'code not checked' }));
    if (noKey.has(student.key)) name.append(el('span', { className: 'flag', textContent: 'sent without signing in' }));
    for (const line of r.started ?? []) name.append(el('span', { className: 'flag', textContent: line })); // ??: an older report.js for some minutes after a release
    // The label names the number where the phone layout has no column headings.
    const cell = (label, textContent) => {
      const td = el('td', { textContent });
      td.setAttribute('data-label', label);
      return td;
    };
    return el('tr', {}, name,
      cell('First try', score(r.first, r.autoMax)),
      cell('Best', score(r.best, r.autoMax)),
      cell('Written', score(r.written, r.writtenMax)),
      cell('Finished', r.finished ? 'Yes' : 'No'),
      el('td', { className: 'actions' },
        button(r.remark ? 'Re-mark' : r.toMark ? 'Mark' : 'View', () => openStudent(student)),
        button('Code', () => tellCode(student)),
        button('Reset code', () => resetCode(code, student)),
        button('Delete', () => deleteStudent(student), { className: 'danger' })));
  });
  box.append(el('h3', { textContent: 'Students' }),
    el('div', { className: 'scroll' }, el('table', { className: 'students' },
      el('thead', {}, el('tr', {}, ...['Name', 'First try', 'Best', 'Written', 'Finished', 'Actions']
        .map(text => el('th', { scope: 'col', textContent: text })))),
      el('tbody', {}, ...rows))),
    panel);
  const open = list.find(s => s.key === openKey);
  if (open) showPanel(panel, quiz, open, marks, nextToMark(list, open.key), openStudent);
}

function showPanel(panel, quiz, student, marks, next, openStudent) {
  const code = group;
  const items = markItems(quiz, student.subs, marks.filter(m => m.name_key === student.key));
  const inputs = {};
  const blocks = items.map(item => {
    const { q, max, answer, state } = item;
    const block = el('div', { className: 'answer' },
      el('h4', { textContent: max ? questionName(quiz, q.id) : 'Reflection (no points)' }),
      el('p', { className: 'prompt', textContent: q.prompt.en }));
    if (q.code) block.append(el('pre', { textContent: q.code }));
    block.append(answer === null ? el('p', { className: 'note', textContent: 'No answer yet.' })
      : el('blockquote', { textContent: answer }));
    if (!max || answer === null) return block;
    block.append(el('p', { className: 'state', textContent:
      state === 'changed' ? `Re-mark: the answer changed after it got ${item.old} of ${max}.`
        : state === 'marked' ? 'Marked.' : 'Not marked yet.' }));
    const id = [code, student.key, quiz.id, q.id], stored = String(item.points ?? '');
    const input = inputs[q.id] = el('input', { type: 'number', min: '0', max: String(max), step: 'any',
      value: drafts.get(id, answer) ?? stored });
    input.oninput = () => drafts.type(id, answer, input.value, stored);
    block.append(el('label', {}, `Points (0 to ${max})`, inputs[q.id]));
    return block;
  });

  const save = el('button', { type: 'submit', textContent: 'Save marks' });
  const form = el('form', { noValidate: true, className: 'marking' }, ...blocks);
  if (Object.keys(inputs).length) form.append(save);
  form.onsubmit = e => {
    e.preventDefault();
    run(save, async () => {
      // A number field reports unreadable text as empty, which would look like "leave as it is".
      const values = Object.fromEntries(Object.entries(inputs)
        .map(([id, input]) => [id, input.validity.badInput ? 'bad' : input.value]));
      const rows = markRows(code, student.key, quiz, items, values);
      if (!rows) return say('Points must be a number from 0 to the maximum shown.');
      if (!rows.length) return say('Write the points first.');
      await rest('marks', { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates' } }, token);
      for (const [qid, value] of Object.entries(values)) drafts.saved([code, student.key, quiz.id, qid], value);
      const done = `Marks saved for ${student.name}.`;
      try { await loadReport(); } catch (error) {
        if (error.status === 401) return signOut(`${done} Your sign-in has ended. Sign in again.`);
        return say(`${done} The results did not reload: press Refresh.`);
      }
      say(done, false);
    });
  };
  const title = el('h3', { textContent: `Answers: ${student.name}`, tabIndex: -1 });
  clear(panel).append(title, form, el('p', { className: 'actions' },
    ...(next ? [button(`Next to mark: ${next.name}`, () => openStudent(next))] : []),
    button('Close', () => { openKey = null; clear(panel); })));
}

const codeRow = (code, student) => `students?${where({ group_code: code, name_key: student.key })}`;
const needScript = error => {
  if (!noStudents(error)) throw error;
  say('Run db/student-codes.sql first.');
};

// Always asked again: another device may have claimed or replaced it.
async function tellCode(student) {
  const code = group;
  let rows;
  try { rows = await rest(codeRow(code, student), {}, token); } catch (error) { return needScript(error); }
  // Signed out while waiting: the sign-in form must not show a code.
  if (!token) return;
  say(rows.length ? `Code of ${student.name} (group ${code}): ${showCode(rows[0].code)}`
    : `${student.name} (group ${code}): No code yet.`, false);
}

async function resetCode(code, student) {
  if (!confirm(`Reset the code of ${student.name} in group ${code}?\n\nThe old code stops working and a new one is made for you to give to the student. Answers and marks stay.`)) return;
  let told;
  try { told = await newCode((path, options) => rest(path, options, token), code, student); } catch (error) { return needScript(error); }
  // A list that fails to reload says so itself and must not hide the new code.
  await reloadCodes().catch(() => {});
  // Signed out while waiting: the sign-in form must not show a code.
  if (token) say(told.text, told.bad);
}

// Closed until asked for, so a projector does not show codes. Also reaches students who have sent nothing.
function studentCodes(code) {
  const list = el('div');
  const name = el('input', { id: 'code-name', required: true, maxLength: 60, autocomplete: 'off', spellcheck: false });
  const reset = el('button', { type: 'submit', textContent: 'Reset this name' });
  const form = el('form', {}, el('label', {}, 'A name that is not in the list', name), reset);
  form.onsubmit = e => {
    e.preventDefault();
    run(reset, async () => {
      const key = nameKey(name.value);
      if (!key) return say('Type a name first.');
      await resetCode(code, { key, name: key });
    });
  };
  const box = el('details', {}, el('summary', { textContent: 'Student codes' }), list, form);
  // Only the newest load may draw.
  let asked = 0;
  const load = async () => {
    if (!box.open) return;
    const mine = ++asked;
    clear(list).append(el('p', { textContent: 'Loading…' }));
    let rows;
    try { rows = await fetchAll(`students?${where({ group_code: code })}&order=name_key`, token); } catch (e) {
      if (mine === asked) clear(list).append(el('p', { textContent: 'The codes did not load. Close this list and open it again.' }));
      return needScript(e);
    }
    if (mine !== asked || !box.open) return;
    const lines = rows.map(row => {
      const node = button('Reset', () => resetCode(code, { key: row.name_key, name: row.name_key }));
      node.setAttribute('aria-label', `Reset code of ${row.name_key}`);
      return el('tr', {}, el('th', { scope: 'row', textContent: row.name_key }),
        el('td', { textContent: showCode(row.code) }), el('td', {}, node));
    });
    clear(list).append(lines.length ? el('div', { className: 'scroll' }, el('table', {},
      el('thead', {}, el('tr', {}, ...['Name', 'Code', 'Actions'].map(text => el('th', { scope: 'col', textContent: text })))),
      el('tbody', {}, ...lines))) : el('p', { textContent: 'No codes in this group yet.' }));
  };
  box.ontoggle = () => box.open ? run(null, load) : clear(list);
  reloadCodes = load;
  return box;
}

async function deleteStudent(student) {
  const code = group;
  if (!confirm(`Delete ${student.name} from group ${code}?\n\nThis removes all of this student's answers, marks, code and progress, in every lesson. It cannot be undone. Close the group first to stop new answers.`)) return;
  const filter = where({ group_code: code, name_key: student.key });
  // Submissions last: if a request fails, the student is still listed and can be deleted again.
  await rest(`marks?${filter}`, { method: 'DELETE' }, token);
  // Without db/concept-checks.sql there is no such table, and nothing to delete.
  try { await rest(`concept_checks?${filter}`, { method: 'DELETE' }, token); } catch (error) {
    if (!noStudents(error)) throw error;
  }
  try { await rest(codeRow(code, student), { method: 'DELETE' }, token); } catch (error) {
    if (!noStudents(error)) throw error;
  }
  // The person, their device keys and solved exercises go with the name.
  try { await rest(`person_names?${filter}`, { method: 'DELETE' }, token); } catch (error) {
    if (!noStudents(error)) throw error;
  }
  await rest(`submissions?${filter}`, { method: 'DELETE' }, token);
  drafts.drop([code, student.key]);
  if (openKey === student.key) openKey = null;
  await loadReport();
  await reloadCodes().catch(() => {});
  say(`${student.name} deleted.`, false);
}

async function downloadCSV() {
  const code = group, filter = where({ group_code: code });
  const [subs, marks] = await Promise.all([
    fetchAll(`submissions?${filter}&order=checked_at,id`, token),
    fetchAll(`marks?${filter}&order=name_key,quiz,qid`, token),
  ]);
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csvText(code, lessons, subs, marks)], { type: 'text/csv;charset=utf-8' }));
  const link = el('a', { href: url, download: `${code.replace(/[^\p{L}\p{N}_-]+/gu, '-')}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

if (token && configured) run(null, start);
else showLogin();
