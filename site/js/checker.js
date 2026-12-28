import { norm, pointsOf } from './core.js';
import { stopOf } from './errors.js';

const LOAD_MS = 90000, RUN_MS = 5000;
const cut = message => String(message).slice(0, 300);
const T = (en, uz) => ({ en, uz });
const RIGHT = T('correct', "to'g'ri"), WRONG = T('not yet', "hali to'g'ri emas");
const SHOWN = T('correct. Python prints it as: ', "to'g'ri. Python buni shunday chiqaradi: ");
const TOO_LONG = T('Your code ran too long: check your loop.', 'Kod juda uzoq ishladi: siklni tekshiring.');
const NOT_CHECKED = T('Code was not checked: Python could not load. Check the internet connection and try again.',
  "Kod tekshirilmadi: Python yuklanmadi. Internetni tekshirib, qayta urinib ko'ring.");

const NOT_RUN = T('Python could not load. Check the internet connection and try again.',
  "Python yuklanmadi. Internetni tekshirib, qayta urinib ko'ring.");
const SILENT = T('Nothing was printed. Add print() to see a value.', "Hech narsa chiqmadi. Qiymatni ko'rish uchun print() qo'shing.");

// Runs programs one at a time in py-worker.js. `spawn` is replaced in tests.
export function createRunner(spawn = () => new Worker(new URL('./py-worker.js', import.meta.url))) {
  let worker = null, runs = 0, last = Promise.resolve();
  // For the page's waiting line (loading.js): whether Python is ready and, if not, how much of what has arrived. `onload` hears each change.
  const load = { ready: false, what: 'Python', got: 0, all: 0 };
  const tell = news => {
    Object.assign(load, news);
    if (api.onload) api.onload();
  };
  const stop = () => { worker.terminate(); worker = null; tell({ ready: false, what: 'Python', got: 0, all: 0 }); };
  // The worker's answer to run `id` (0: loading). Replies with any other id are ignored.
  const reply = (id, ms) => new Promise((resolve, reject) => {
    let timer, loading = ms === LOAD_MS;
    const limit = time => { clearTimeout(timer); timer = setTimeout(() => reject(new Error('Timeout')), time); };
    limit(ms);
    worker.onmessage = ({ data }) => {
      if (loading && data?.all) { // a slow download is not a dead one: the wait starts again
        limit(LOAD_MS);
        return tell({ got: data.got, all: data.all });
      }
      if (data?.id !== id) return;
      // Libraries are downloaded before the program starts: that wait has the longer limit.
      if ('loading' in data) {
        loading = data.loading;
        limit(loading ? LOAD_MS : RUN_MS);
        return tell(loading ? { ready: false, what: data.what ?? 'Python', got: 0, all: 0 } : { ready: true });
      }
      clearTimeout(timer);
      resolve(data);
    };
    worker.onerror = e => { clearTimeout(timer); reject(new Error(cut(e.message || 'Python stopped'))); };
  });

  async function execute(code) {
    if (!worker) {
      worker = spawn();
      try {
        const { failed } = await reply(0, LOAD_MS);
        if (failed) throw new Error(cut(failed));
        tell({ ready: true });
      } catch (e) { stop(); throw e; }
    }
    let done;
    try {
      const id = ++runs, answer = reply(id, RUN_MS);
      worker.postMessage({ id, code });
      done = await answer;
    } catch (e) {
      const { ready } = load;
      stop();
      if (!ready) throw e; // a library that stopped arriving: not the student's loop
      return { error: e.message, output: '' };
    }
    const { error, fatal, unavailable, output = '', image, lines } = done;
    if (unavailable) {
      stop();
      throw new Error(cut(`Could not load ${unavailable}`)); // not the student's mistake: reported as "not checked"
    }
    if (fatal) stop();
    return { error: cut(error), output, ...(image ? { image } : {}), ...(lines ? { lines } : {}) };
  }

  const output = code => {
    const result = last.then(() => execute(code));
    last = result.catch(() => {});
    return result;
  };
  // `run` resolves with the error line ('' means success); `output` also gives what was printed and the line numbers of an error.
  const api = { output, run: code => output(code).then(r => r.error), load, onload: null };
  return api;
}

// How many lines stand before the student's program.
const front = data => data.before.split('\n').length;

// The Run button: shows what the code prints with the first data set. Nothing is scored or sent.
// If the program stopped: `stop` says where (errors.js), and `printed` is what came before it.
export async function runCode(item, source, runner) {
  let done;
  try { done = await runner.output(`${item.data[0].before}
${source}`); } catch { return NOT_RUN; }
  const { error, output, image } = done;
  if (error === 'Timeout') return TOO_LONG;
  const stop = stopOf(done, front(item.data[0]), source);
  if (stop) return { ...T(output + stop.text, output + stop.text), printed: output, stop: { ...stop, when: 'own' } };
  if (error) return T(output + error, output + error);
  if (image) return { ...T(output, output), image };
  return output ? T(output, output) : SILENT;
}

// With these the test never got to try the student's idea.
const CANNOT_RUN = /^(SyntaxError|IndentationError|TabError|NameError)/;

// What to show for a failed test that is tagged with an idea.
function explained(t, raw, ideas) {
  const lines = raw ? [t.msg, T(raw, raw)] : [t.msg];
  const idea = Object.prototype.hasOwnProperty.call(ideas, t.concept) ? ideas[t.concept] : null;
  if (idea) lines.push(T(`Idea to practice: ${idea.title.en}`, `Mashq qilinadigan g'oya: ${idea.title.uz}`));
  else console.warn(`Unknown idea: ${t.concept}`);
  return T(lines.map(l => l.en).join('\n'), lines.map(l => l.uz).join('\n'));
}

// A test earns its point only if it passes on every data set, so typed-in answers do not pass.
// `stops`: the page can show where Python stopped. A program that stops by itself is then not judged: only `stop` comes back.
async function checkCode(item, source, runner, ideas, stops) {
  let got = 0, idea, stop; // idea: the first failed tagged test's, if the student's code got far enough to try it
  const errors = new Map(), names = new Set(); // errors by English text, to show each once
  for (const t of item.tests) {
    let error = '', found = null, known = false; // known: Python also said where
    for (const d of item.data) {
      const code = [d.before, source, d.expect, t.code].join('\n');
      const done = stops ? await runner.output(code) : { error: await runner.run(code) };
      error = done.error;
      if (!error) continue;
      known = Boolean(stops && done.lines && done.lines.length);
      found = known ? stopOf(done, front(d), source) : null;
      if (found) found.when = !found.own ? 'function' : d === item.data[0] ? 'own' : 'data';
      break;
    }
    if (!error) { got++; continue; }
    if (found && found.when === 'own') return { stop: found };
    if (found && !stop) stop = found;
    const name = known && !found && error.match(/^NameError: name '([^']+)' is not defined/);
    if (name) names.add(name[1]);
    if (!idea && t.concept && error !== 'Timeout' && !CANNOT_RUN.test(error) && Object.prototype.hasOwnProperty.call(ideas, t.concept)) idea = t.concept;
    // Python's own errors stay in English; failed checks use the translated message.
    const failed = error.startsWith('AssertionError');
    const text = error === 'Timeout' ? TOO_LONG : t.concept && !CANNOT_RUN.test(error) ? explained(t, failed || known ? '' : error, ideas)
      : found || name ? null // said by the page (errors.js)
      : failed || known ? t.msg : T(error, error);
    if (text) errors.set(text.en, text);
    if (error === 'Timeout') break; // the other tests run the same code: do not wait again
  }
  // `ok` is not `got === points`: an unscored item has 0 points even when its tests fail.
  return { got: Math.min(got, pointsOf(item)), ok: got === item.tests.length, errors: [...errors.values()], idea, stop, names: [...names] };
}

const score = (item, { got, ok, errors, idea, stop, names }) => ({
  ok,
  ...(idea ? { idea } : {}),
  ...(stop ? { stop } : {}),
  ...(names && names.length ? { names } : {}),
  en: [`${got} of ${pointsOf(item)} points`, ...errors.map(e => e.en)].join('\n'),
  uz: [`${pointsOf(item)} balldan ${got} ball`, ...errors.map(e => e.uz)].join('\n'),
});

export async function checkPart(part, answers, runner, ideas = {}, stops = false) {
  const results = {}, messages = {};
  let noPython = false;
  for (const item of part.items) {
    const value = answers[item.id] ?? '';
    if (item.type === 'written') {
      results[item.id] = null;
    } else if (item.type === 'predict') {
      const ok = norm(value) === norm(item.answer);
      const text = !ok ? WRONG : value.trim() === item.answer ? RIGHT : T(SHOWN.en + item.answer, SHOWN.uz + item.answer);
      results[item.id] = ok ? pointsOf(item) : 0;
      // A wrong answer that shows a known misunderstanding is named.
      const miss = !ok && Object.entries(item.wrong ?? {}).find(([key]) => norm(key) === norm(value))?.[1];
      messages[item.id] = { ok, ...text, ...(miss ? { miss } : {}) };
    } else if (!value.trim()) {
      results[item.id] = 0;
      messages[item.id] = score(item, { got: 0, ok: false, errors: [] });
    } else {
      let done;
      if (!noPython) {
        try { done = await checkCode(item, value, runner, ideas, stops); } catch { noPython = true; }
      }
      const stopped = done && done.got === undefined; // it stopped by itself: saved, but nothing was judged
      results[item.id] = done && !stopped ? done.got : null;
      messages[item.id] = stopped ? { ok: false, ...T(done.stop.text, done.stop.text), stop: done.stop } : done ? score(item, done) : { ok: false, ...NOT_CHECKED };
    }
  }
  return { results, messages };
}
