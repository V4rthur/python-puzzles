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

  // The queue is shared by everybody who uses this browser: the row says who wrote it.
  async function send(row) {
    const place = dataKey({ code: row.group_code, name: row.name }, 'device~key');
    // The writer's personal code, when the writer is the one signed in now.
    const personal = () => { const s = getStudent(); return s && dataKey(s, 'device~key') === place ? s.key : undefined; };
    try {
      let { key, refused } = read(place);
      if (key) {
        try { return await save(key, row); } catch (e) {
          if (e.message !== 'bad_key') throw e;
          try { storage.removeItem(place); } catch { /* storage blocked */ }
        }
      }
      const code = personal();
      if (code && code !== refused && !off.has(place + code)) {
        let reply;
        try { reply = await rpc('enter', { p_code: row.group_code, p_name: row.name, p_student: code }); } catch (e) {
          if (e.status === 404) off.add(place + code);
          throw e;
        }
        const here = personal() === code; // signed out meanwhile: nothing is kept
        if (reply && reply.status === 'ok') {
          if (here) write(place, { key: reply.key });
          return await save(reply.key, row);
        }
        off.add(place + code);
        // Asked on every page, a wrong code would lock the name.
        if (here && reply && reply.status === 'bad') write(place, { refused: code });
      }
    } catch (e) {
      if (!e.status) throw e; // no answer: the row waits
    }
    return submit(row);
  }
  return { send };
}

// The teacher page: who sent something without a device key after their first sign-in. Anybody can write a name there.
// `names`: rows of person_names; before that first sign-in nobody had a key.
export function unsigned(subs, names) {
  const since = new Map(names.map(n => [n.name_key, Date.parse(n.made_at)]));
  return new Set(subs.filter(s => !s.person_id && Date.parse(s.received_at) > since.get(s.name_key)).map(s => s.name_key));
}

// Made at the first use: store.js may still be loading when this file runs, because notes.js imports ui.js.
let account;
export function send(row) {
  if (!account) account = createAccount({ storage, rest, submit, getStudent });
  return account.send(row);
}
