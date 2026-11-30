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

export function caption(before, now) {
  if (!before) return T('Nothing has run yet. Press Step.', 'Hali hech narsa bajarilmadi. Qadam tugmasini bosing.');
  const names = Object.keys(now.vars);
  const said = [
    ...names.filter(n => !has(before.vars, n))
      .map(n => T(`${n} is now ${now.vars[n]}.`, `${n} endi ${now.vars[n]} ga teng.`)),
    ...names.filter(n => has(before.vars, n) && before.vars[n] !== now.vars[n])
      .map(n => T(`${n} changed from ${before.vars[n]} to ${now.vars[n]}.`, `${n} ${before.vars[n]} dan ${now.vars[n]} ga o'zgardi.`)),
  ];
  const printed = now.out.slice(before.out.length).trim();
  if (printed) said.push(T(`Printed: ${printed}`, `Ekranga chiqdi: ${printed}`));
  if (now.line === null) said.push(T('The program has finished.', 'Dastur tugadi.'));
  if (!said.length) said.push(T('No value changed.', "Hech qaysi qiymat o'zgarmadi."));
  return T(said.map(s => s.en).join(' '), said.map(s => s.uz).join(' '));
}
