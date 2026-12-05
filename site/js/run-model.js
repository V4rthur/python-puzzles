// Stepping through a recorded run (see traces.js): no DOM here.
const T = (en, uz) => ({ en, uz });
const has = (vars, name) => Object.prototype.hasOwnProperty.call(vars, name);

// Steps where a prediction waits: before the second and the last change of `name`.
export function askPoints(steps, name) {
  const changes = [];
  for (let i = 0; i + 1 < steps.length; i++) {
    const a = steps[i].vars, b = steps[i + 1].vars;
    if (name && has(a, name) && has(b, name) && a[name] !== b[name]) changes.push(i);
  }
  if (changes.length < 2) return changes;
  return [...new Set([changes[1], changes[changes.length - 1]])];
}

export function createRun(steps, name) {
  const asks = askPoints(steps, name), answers = new Map();
  let at = 0;
  const ask = () => asks.includes(at) ? { name, status: 'waiting', wrong: 0, ...answers.get(at) } : null;
  const canStep = () => at < steps.length - 1 && ask()?.status !== 'waiting';
  return {
    step() { if (canStep()) at++; },
    back() { if (at > 0) at--; },
    restart() { at = 0; answers.clear(); },
    guess(text) {
      const now = ask(), said = text.trim();
      if (now?.status !== 'waiting' || !said) return;
      if (said === steps[at + 1].vars[name]) answers.set(at, { ...now, status: 'right' });
      else answers.set(at, { ...now, status: now.wrong ? 'unlocked' : 'waiting', wrong: now.wrong + 1 });
    },
    view: () => ({ at, now: steps[at], before: at ? steps[at - 1] : null, ask: ask(), canStep: canStep(), canBack: at > 0 }),
  };
}

const kindOf = parts => parts && (parts.pairs ? 'pairs' : 'items');

// The rows of a dictionary or the items of a set (null for anything else), marked where they differ from
// the step before. A variable that was not one then marks nothing: its whole card is marked instead.
export function entries(before, now, name) {
  const parts = now.parts?.[name];
  if (!parts) return null;
  const old = before?.parts?.[name], same = kindOf(old) === kindOf(parts);
  return parts.pairs
    ? parts.pairs.map(([key, value]) => ({ key, value, changed: same && !old.pairs.some(([k, v]) => k === key && v === value) }))
    : parts.items.map(value => ({ value, changed: same && !old.items.includes(value) }));
}

// What happened inside a dictionary or a set, one sentence each; none when the variable was not one before.
function inside(before, now, n) {
  const old = before.parts?.[n], parts = now.parts?.[n];
  if (!parts || kindOf(old) !== kindOf(parts)) return [];
  if (parts.items) return [
    ...parts.items.filter(v => !old.items.includes(v)).map(v => T(`${v} was added to ${n}.`, `${n} ga ${v} qo'shildi.`)),
    ...old.items.filter(v => !parts.items.includes(v)).map(v => T(`${v} was removed from ${n}.`, `${n} dan ${v} olib tashlandi.`)),
  ];
  const was = new Map(old.pairs), is = new Map(parts.pairs);
  return [
    ...parts.pairs.filter(([k]) => !was.has(k)).map(([k, v]) => T(`${n} has a new key: ${k} with ${v}.`, `${n} da yangi kalit: ${k}, qiymati ${v}.`)),
    ...parts.pairs.filter(([k, v]) => was.has(k) && was.get(k) !== v)
      .map(([k, v]) => T(`${n}[${k}] changed from ${was.get(k)} to ${v}.`, `${n}[${k}] ${was.get(k)} dan ${v} ga o'zgardi.`)),
    ...old.pairs.filter(([k]) => !is.has(k)).map(([k]) => T(`${n} no longer has the key ${k}.`, `${n} da endi ${k} kaliti yo'q.`)),
  ];
}

export function caption(before, now) {
  if (!before) return T('Nothing has run yet. Press Step.', 'Hali hech narsa bajarilmadi. Qadam tugmasini bosing.');
  const names = Object.keys(now.vars);
  const said = [
    ...names.filter(n => !has(before.vars, n))
      .map(n => T(`${n} is now ${now.vars[n]}.`, `${n} endi ${now.vars[n]} ga teng.`)),
    ...names.filter(n => has(before.vars, n) && before.vars[n] !== now.vars[n]).flatMap(n => {
      const detail = inside(before, now, n);
      return detail.length ? detail : [T(`${n} changed from ${before.vars[n]} to ${now.vars[n]}.`, `${n} ${before.vars[n]} dan ${now.vars[n]} ga o'zgardi.`)];
    }),
  ];
  const printed = now.out.slice(before.out.length).trim();
  if (printed) said.push(T(`Printed: ${printed}`, `Ekranga chiqdi: ${printed}`));
  if (now.line === null) said.push(T('The program has finished.', 'Dastur tugadi.'));
  if (!said.length) said.push(T('No value changed.', "Hech qaysi qiymat o'zgarmadi."));
  return T(said.map(s => s.en).join(' '), said.map(s => s.uz).join(' '));
}
