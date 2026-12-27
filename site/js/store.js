import { autoMax, nameKey, summarize } from './core.js';
import { isReview } from './review.js';

const STUDENT = 'pz:student';

// The upper-case code keeps these apart from the lower-case pz:student and pz:queue: keys.
export const dataKey = ({ code, name }, quizId) => `pz:${code.trim().toUpperCase()}:${nameKey(name)}:${quizId}`;

export const showCode = key => `${key.slice(0, 3)}-${key.slice(3)}`;

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const texts = o => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => typeof v === 'string'));
// What history may put into an empty box: an empty or oversized answer would replace the starter code.
const usable = o => Object.fromEntries(Object.entries(texts(o)).filter(([, v]) => v && v.length <= 5000));
// History comes from the server. A quiz id with ':' or '~' could land on another student's keys or the retry run.
const isSub = s => isObject(s) && typeof s.id === 'string' && typeof s.part === 'string' && isObject(s.results)
  && typeof s.checked_at === 'string' && typeof s.quiz === 'string' && /^[^:~]+$/.test(s.quiz);
const timeOf = s => Date.parse(s.checked_at) || 0;

// `storage` is localStorage, or null when the browser blocks it: nothing here throws.
export function createStore(storage) {
  const read = key => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const getStudent = () => {
    const s = read(STUDENT);
    if (!(typeof s?.code === 'string' && s.code && typeof s.name === 'string' && s.name)) return null;
    // `code` is the group code, `key` the student's personal code.
    return { code: s.code, name: s.name, ...(typeof s.key === 'string' && s.key && { key: s.key }) };
  };
  const keyFor = quizId => { const s = getStudent(); return s && dataKey(s, quizId); };
  const setStudent = ({ code, name, key }) => write(STUDENT, { code: code.trim().toUpperCase(),
    name: name.trim().replace(/\s+/g, ' '), ...(typeof key === 'string' && key && { key }) });
  // Another tab may sign in or out during any wait. `student` is null for "nobody signed in".
  const same = student => {
    const now = getStudent();
    return now?.code === student?.code && now?.name === student?.name && now?.key === student?.key;
  };

  // Only signs out. Each student's work and the queued submissions stay.
  const clearStudent = () => { try { storage.removeItem(STUDENT); } catch { /* storage blocked */ } };
  const load = quizId => {
    const key = keyFor(quizId), data = key ? read(key) : null;
    return {
      answers: texts(data?.answers),
      subs: Array.isArray(data?.subs) ? data.subs.filter(s => s && typeof s === 'object') : [],
    };
  };
  const save = (quizId, data) => {
    const key = keyFor(quizId);
    return key ? write(key, data) : false;
  };

  const store = {
    getStudent,
    setStudent,
    same,
    // One visit's check with the server; `api` has api.js claim and history. Calls changed(what, student) for each
    // change: 'merged', 'dropped', 'code' or 'taken'. Rejects when the server cannot be asked.
    async syncStudent(api, changed) {
      let student = getStudent();
      if (!student) return;
      if (student.key) {
        const reply = await api.history(student.code, student.name, student.key);
        if (!same(student)) return;
        if (reply.status === 'ok') {
          if (store.merge(reply.subs)) changed('merged');
          if (await store.syncReviews(api, student)) changed('merged');
        }
        if (reply.status !== 'bad') return;
        // The teacher reset the code. Kept, it would count a wrong try on every visit and lock the name.
        student = { code: student.code, name: student.name };
        if (!setStudent(student)) return;
        changed('dropped');
      }
      // A new code is not checked before the next visit, so this cannot loop.
      const key = await api.claim(student.code, student.name);
      if (key === undefined || !same(student)) return;
      if (key === null) changed('taken', student);
      else if (setStudent({ ...student, key })) changed('code', getStudent());
    },
    // Brings in review results saved from other devices. Returns how many were new; a failure only waits for
    // the next visit. `api` has api.js reviewHistory.
    async syncReviews(api, student) {
      if (!student.key || !api.reviewHistory) return 0;
      try {
        const reply = await api.reviewHistory(student.code, student.name, student.key);
        return same(student) && reply.status === 'ok' ? store.mergeChecks(reply.rows) : 0;
      } catch { return 0; }
    },
    // This browser's review results ("My gaps"), kept whether or not they have been sent.
    loadChecks() {
      const key = keyFor('checks~done'), rows = key ? read(key) : null;
      return Array.isArray(rows) ? rows.filter(isReview) : [];
    },
    mergeChecks(rows) {
      const key = keyFor('checks~done');
      if (!key) return 0;
      const own = store.loadChecks(), ids = new Set(own.map(r => r.id));
      const fresh = (Array.isArray(rows) ? rows.filter(isReview) : []).filter(r => !ids.has(r.id) && ids.add(r.id))
        .map(({ id, source, concept, item_id, correct, checked_at }) => ({ id, source, concept, item_id, correct, checked_at }));
      return fresh.length && write(key, [...own, ...fresh]) ? fresh.length : 0;
    },
    saveCheck(row) { return store.mergeChecks([row]) === 1; },
    clearStudent,
    load,
    save,
    // Adds the submissions this browser does not have. Returns how many were saved.
    merge(subs) {
      const quizzes = new Map();
      for (const s of Array.isArray(subs) ? subs.filter(isSub) : []) {
        if (!quizzes.has(s.quiz)) quizzes.set(s.quiz, []);
        quizzes.get(s.quiz).push(s);
      }
      let added = 0;
      for (const [quizId, incoming] of quizzes) {
        const data = load(quizId), ids = new Set(data.subs.map(s => s.id));
        const fresh = incoming.filter(s => !ids.has(s.id) && ids.add(s.id))
          .map(s => ({ ...s, answers: isObject(s.answers) ? texts(s.answers) : {} }));
        if (!fresh.length) continue;
        const all = [...data.subs, ...fresh].sort((a, b) => timeOf(a) - timeOf(b));
        // Later submissions win; an answer already here, even an empty one, is never replaced.
        const answers = Object.assign({}, ...all.map(s => usable(s.answers)), data.answers);
        if (save(quizId, { answers, subs: all })) added += fresh.length;
      }
      return added;
    },
    // Removes this student's saved lessons and signs out. Queued submissions stay.
    forget() {
      const prefix = keyFor('');
      try {
        const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
        // Names may hold ':', quiz ids never do: this leaves "ann:x" alone when "ann" is removed.
        for (const key of keys) if (prefix && key.startsWith(prefix) && !key.slice(prefix.length).includes(':')) storage.removeItem(key);
      } catch { /* storage blocked */ }
      clearStudent();
    },
    // The questions of the current review run. No quiz id starts with '~'.
    saveRun(items) {
      const key = keyFor('~retry');
      return key ? write(key, items) : false;
    },
    loadRun() {
      const key = keyFor('~retry'), items = key ? read(key) : null;
      return Array.isArray(items) ? items.filter(i => typeof i?.quiz === 'string' && typeof i.qid === 'string') : [];
    },
    // The day each similar question was last shown, by its id.
    saveSeen(seen) {
      const key = keyFor('twins~seen');
      return key ? write(key, seen) : false;
    },
    loadSeen() {
      const key = keyFor('twins~seen'), data = key ? read(key) : null;
      return isObject(data) ? data : {};
    },
    // The skill practised last: its petal is the orange one.
    saveSkill(id) {
      const key = keyFor('skill~last');
      return key ? write(key, id) : false;
    },
    loadSkill() {
      const key = keyFor('skill~last');
      return key ? read(key) : null;
    },
    // A learning lesson's progress (learn.html). '~' keeps it apart from quiz data; merge never writes it.
    saveLearn(quizId, progress) {
      const key = keyFor(`learn~${quizId}`);
      return key ? write(key, progress) : false;
    },
    loadLearn(quizId) {
      const key = keyFor(`learn~${quizId}`), data = key ? read(key) : null;
      return isObject(data) ? data : null;
    },
  };
  return store;
}

export const storage = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })();
export const { getStudent, setStudent, same, syncStudent, syncReviews, loadChecks, saveCheck, clearStudent, load,
  save, merge, forget, saveRun, loadRun, saveLearn, loadLearn, saveSeen, loadSeen,
  saveSkill, loadSkill } = createStore(storage);

export const reviewUrl = item => `lesson.html?q=${item.quiz}&review=1#${item.qid}`;

// One row per lesson for the home page. `quizzes`: loaded quiz objects by id.
export function progressRows(lessons, quizzes, loadData) {
  const rows = lessons.map(lesson => {
    const quiz = quizzes[lesson.quiz];
    if (!quiz) return { ...lesson, state: lesson.quiz ? 'unknown' : 'soon', best: null, max: null };
    const { subs } = loadData(lesson.quiz), { best, finished } = summarize(quiz, subs);
    return { ...lesson, state: finished ? 'done' : subs.length ? 'started' : 'new', best, max: autoMax(quiz) };
  });
  return { rows, done: rows.filter(r => r.state === 'done').length, total: lessons.filter(l => l.quiz).length };
}

// The lesson Continue opens: the started one with the newest submission, else the first new one. Never a hidden one.
export function continueTarget(all, loadData) {
  const rows = all.filter(r => !r.hidden);
  const lastAt = row => Math.max(...loadData(row.quiz).subs.map(s => Date.parse(s.checked_at) || 0));
  const latest = rows.filter(r => r.state === 'started').reduce((best, r) => !best || lastAt(r) > lastAt(best) ? r : best, null);
  const row = latest ?? rows.find(r => r.state === 'new');
  if (!row) return null;
  return { row, label: rows.some(r => r.state === 'started' || r.state === 'done') ? 'continue' : 'start' };
}
