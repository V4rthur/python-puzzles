// The device key: proof of who is sending, kept in the student's own data in this browser. Without one, or when anything is
// refused, answers go the old way, through submit. Design: docs/superpowers/specs/2026-12-29-clans-ranks-design.md
import { rest, submit } from './api.js';
import { storage, dataKey, getStudent } from './store.js';

export function createAccount({ storage, rest, submit, getStudent }) {
  const off = new Set(); // codes not to ask about again on this page: the name is locked, or db/accounts.sql has not been run
  const read = place => { try { return JSON.parse(storage.getItem(place)) || {}; } catch { return {}; } };
  const write = (place, value) => { try { storage.setItem(place, JSON.stringify(value)); } catch { /* storage blocked or full: asked again next time */ } };
  const rpc = (name, body) => rest(`rpc/${name}`, { method: 'POST', body });
  const save = (key, s) => {
    const ask = () => rpc('save_answers', { p_key: key, p_id: s.id, p_quiz: s.quiz, p_part: s.part,
      p_answers: s.answers, p_results: s.results, p_checked_at: s.checked_at });
    // A busy server is asked once more: through submit the row would look as if it was sent without signing in.
    return ask().catch(e => { if (e.status === 408 || e.status === 429 || e.status >= 500) return ask(); throw e; });
  };

  const placeOf = who => dataKey(who, 'device~key');
  // The key kept for a student, or a new one made with the personal code when that student is the one signed in now. Null: neither.
  async function keyFor(who) {
    const place = placeOf(who), { key, refused } = read(place);
    if (key) return key;
    const personal = () => { const s = getStudent(); return s && placeOf(s) === place ? s.key : undefined; }, code = personal();
    if (!code || code === refused || off.has(place + code)) return null;
    let reply;
    try { reply = await rpc('enter', { p_code: who.code, p_name: who.name, p_student: code }); } catch (e) {
      if (e.status === 404) off.add(place + code);
      throw e;
    }
    const here = personal() === code; // signed out meanwhile: nothing is kept
    if (reply && reply.status === 'ok') {
      if (here) write(place, { key: reply.key });
      return reply.key;
    }
    off.add(place + code);
    // Asked on every page, a wrong code would lock the name.
    if (here && reply && reply.status === 'bad') write(place, { refused: code });
    return null;
  }
  // `ask` with the student's key. An old key that is refused is thrown away and one more is tried. Null: there is no key.
  async function withKey(who, ask) {
    const place = placeOf(who), kept = read(place).key, key = await keyFor(who);
    if (!key) return null;
    try { return { reply: await ask(key) }; } catch (e) {
      if (e.message !== 'bad_key' || !kept) throw e;
      if (read(place).key === key) try { storage.removeItem(place); } catch { /* storage blocked */ }
      const next = await keyFor(who);
      return next && next !== key ? { reply: await ask(next) } : null;
    }
  }

  // The queue is shared by everybody who uses this browser: the row says who wrote it.
  async function send(row) {
    try {
      const done = await withKey({ code: row.group_code, name: row.name }, key => save(key, row));
      if (done) return done.reply;
    } catch (e) {
      if (!e.status) throw e; // no answer: the row waits
    }
    return submit(row);
  }

  // Any other function that takes a key, for the student signed in now. Null: nobody is, there is no key, or the database does not have the function.
  async function keyed(name, args) {
    const who = getStudent();
    if (!who) return null;
    try {
      const done = await withKey(who, key => rpc(name, { p_key: key, ...args }));
      return done && done.reply;
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }
  return { send, keyed };
}

// The teacher page: who sent something without a device key after their first sign-in. Anybody can write a name there.
// `names`: rows of person_names; before that first sign-in nobody had a key.
export function unsigned(subs, names) {
  const since = new Map(names.map(n => [n.name_key, Date.parse(n.made_at)]));
  return new Set(subs.filter(s => !s.person_id && Date.parse(s.received_at) > since.get(s.name_key)).map(s => s.name_key));
}

// Made at the first use: store.js may still be loading when this file runs, because notes.js imports ui.js.
let account;
const mine = () => account || (account = createAccount({ storage, rest, submit, getStudent }));
export const send = row => mine().send(row);
export const keyed = (name, args) => mine().keyed(name, args);
