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

const kindOf = parts => parts && (parts.pairs ? 'pairs' : parts.items ? 'items' : parts.chart ? 'chart' : 'grid');

// A chart, with what differs from the step before marked. A new chart marks nothing: its whole card is marked.
export function chartOf(before, now, name) {
  const c = now.parts?.[name]?.chart;
  if (!c) return null;
  const old = before?.parts?.[name]?.chart;
  const differs = (a, b) => Boolean(old) && JSON.stringify(a) !== JSON.stringify(b);
  return {
    ...c,
    fresh: {
      title: differs(c.title, old?.title), x: differs(c.x, old?.x), y: differs(c.y, old?.y), legend: differs(c.legend, old?.legend),
      bars: c.bars.map((v, i) => differs(v, old?.bars[i])), lines: c.lines.map((v, i) => differs(v, old?.lines[i])),
    },
  };
}

// What was added to a chart.
function drawnOn(old, c, n) {
  const bars = c.bars.length - old.bars.length, lines = c.lines.length - old.lines.length;
  const said = [
    ...(bars > 0 ? [T(`${bars} ${bars === 1 ? 'bar was' : 'bars were'} added to ${n}.`, `${n} ga ${bars} ta ustun qo'shildi.`)] : []),
    ...(lines > 0 ? [T(`${lines === 1 ? 'A line was' : `${lines} lines were`} added to ${n}.`, `${n} ga ${lines} ta chiziq qo'shildi.`)] : []),
  ];
  if (c.title !== old.title) said.push(T(`${n} has a title: ${c.title}.`, `${n} sarlavhasi: ${c.title}.`));
  if (c.x !== old.x) said.push(T(`The bottom of ${n} is labelled ${c.x}.`, `${n} ning pastki o'qi: ${c.x}.`));
  if (c.y !== old.y) said.push(T(`The side of ${n} is labelled ${c.y}.`, `${n} ning yon o'qi: ${c.y}.`));
  if (c.legend.join() !== old.legend.join()) said.push(T(`${n} now has a legend: ${c.legend.join(', ')}.`, `${n} da endi izoh bor: ${c.legend.join(', ')}.`));
  return said;
}

// The rows of a dictionary or the items of a set (null for anything else), marked where they differ from
// the step before. A variable that was not one then marks nothing: its whole card is marked instead.
export function entries(before, now, name) {
  const parts = now.parts?.[name];
  if (!parts || parts.grid || parts.chart) return null;
  const old = before?.parts?.[name], same = kindOf(old) === kindOf(parts);
  return parts.pairs
    ? parts.pairs.map(([key, value]) => ({ key, value, changed: same && !old.pairs.some(([k, v]) => k === key && v === value) }))
    : parts.items.map(value => ({ value, changed: same && !old.items.includes(value) }));
}

// A table (DataFrame or Series): its columns, row labels and cells, with the cells that differ from the step before
// marked (cells are matched by column name and row label, so a re-ordered table marks nothing).
// The same rows under all-new labels (df.index = [...]): rows are then matched by position.
const relabels = (old, g) => Boolean(old) && old.index.length === g.index.length && g.index.every(r => !old.index.includes(r));

export function gridOf(before, now, name) {
  const g = now.parts?.[name]?.grid;
  if (!g) return null;
  const old = before?.parts?.[name]?.grid;
  const relabelled = relabels(old, g);
  const changed = g.rows.map((row, r) => row.map((cell, c) => {
    if (!old) return false;
    const oc = old.cols.indexOf(g.cols[c]), or = relabelled ? r : old.index.indexOf(g.index[r]);
    return oc < 0 || or < 0 || old.rows[or][oc] !== cell;
  }));
  return { ...g, changed, labels: g.index.map(() => relabelled), pick: now.picks?.[name] ?? null, groups: now.groups?.[name] ?? null };
}

const rows = k => k === 1 ? 'row' : 'rows';

// What happened inside a dictionary, a set or a table, one sentence each; none when the variable was not one before.
function inside(before, now, n) {
  const old = before.parts?.[n], parts = now.parts?.[n];
  if (!parts || kindOf(old) !== kindOf(parts)) return [];
  if (parts.chart) return drawnOn(old.chart, parts.chart, n);
  if (parts.grid?.kind === 'array') {
    const g = parts.grid, o = old.grid, flat = x => x.rows.flat(), count = flat(g).length;
    if (g.cols.length !== o.cols.length || g.index.length !== o.index.length) {
      return [g.index.length === 1 ? T(`${n} now has ${count} values.`, `${n} da endi ${count} ta qiymat bor.`)
        : T(`${n} is now ${g.index.length}\u00d7${g.cols.length}.`, `${n} endi ${g.index.length}\u00d7${g.cols.length}.`)];
    }
    const changed = [];
    g.rows.forEach((row, r) => row.forEach((v, c) => {
      if (v !== o.rows[r][c]) changed.push({ at: g.index.length === 1 ? `${c}` : `${r}, ${c}`, was: o.rows[r][c], v });
    }));
    return changed.length > 3 ? [T(`${changed.length} values of ${n} changed.`, `${n} ning ${changed.length} ta qiymati o'zgardi.`)]
      : changed.map(x => T(`${n}[${x.at}] changed from ${x.was} to ${x.v}.`, `${n}[${x.at}] ${x.was} dan ${x.v} ga o'zgardi.`));
  }
  if (parts.grid) {
    const g = parts.grid, o = old.grid, was = o.cols.filter(c => g.cols.includes(c));
    if (relabels(o, g) && g.cols.join() === o.cols.join() && g.rows.join() === o.rows.join()) {
      return [T(`The row labels of ${n} changed.`, `${n} qatorlarining belgilari o'zgardi.`)];
    }
    const added = g.index.filter(r => !o.index.includes(r)).length, gone = o.index.filter(r => !g.index.includes(r)).length;
    const common = g.index.filter(r => o.index.includes(r));
    return [
      ...g.cols.filter(c => !o.cols.includes(c)).map(c => T(`${n} has a new column: ${c}.`, `${n} da yangi ustun: ${c}.`)),
      ...o.cols.filter(c => !g.cols.includes(c)).map(c => T(`${n} no longer has the column ${c}.`, `${n} da endi ${c} ustuni yo'q.`)),
      ...(added ? [T(`${n} has ${added} new ${rows(added)}.`, `${n} da ${added} ta yangi qator.`)] : []),
      ...(gone ? [T(`${gone} ${rows(gone)} of ${n} ${gone === 1 ? 'was' : 'were'} removed.`, `${n} dan ${gone} ta qator olib tashlandi.`)] : []),
      ...was.filter(c => common.some(r => o.rows[o.index.indexOf(r)][o.cols.indexOf(c)] !== g.rows[g.index.indexOf(r)][g.cols.indexOf(c)]))
        .map(c => T(`Values in column ${c} of ${n} changed.`, `${n} ning ${c} ustunidagi qiymatlar o'zgardi.`)),
      ...(!added && !gone && g.index.some((r, i) => r !== o.index[i])
        ? [T(`The rows of ${n} are in a new order.`, `${n} qatorlari yangi tartibda.`)] : []),
    ];
  }
  if (parts.items) return [
    ...parts.items.filter(v => !old.items.includes(v)).map(v => T(`${v} was added to ${n}.`, `${n} ga ${v} qo'shildi.`)),
    ...old.items.filter(v => !parts.items.includes(v)).map(v => T(`${v} was removed from ${n}.`, `${n} dan ${v} olib tashlandi.`)),
  ];
  const was = new Map(old.pairs), is = new Map(parts.pairs);
  // An object's or a class's values are written with a dot.
  if (parts.object || parts.shared) return [
    ...parts.pairs.filter(([k]) => !was.has(k)).map(([k, v]) => T(`${n} now has ${k} = ${v}.`, `${n} da endi ${k} = ${v}.`)),
    ...parts.pairs.filter(([k, v]) => was.has(k) && was.get(k) !== v).flatMap(([k, v]) => [
      T(`${n}.${k} changed from ${was.get(k)} to ${v}.`, `${n}.${k} ${was.get(k)} dan ${v} ga o'zgardi.`),
      ...(parts.shared ? [T(`Every ${n} object shares it.`, `Barcha ${n} obyektlari undan foydalanadi.`)] : []),
    ]),
  ];
  return [
    ...parts.pairs.filter(([k]) => !was.has(k)).map(([k, v]) => T(`${n} has a new key: ${k} with ${v}.`, `${n} da yangi kalit: ${k}, qiymati ${v}.`)),
    ...parts.pairs.filter(([k, v]) => was.has(k) && was.get(k) !== v)
      .map(([k, v]) => T(`${n}[${k}] changed from ${was.get(k)} to ${v}.`, `${n}[${k}] ${was.get(k)} dan ${v} ga o'zgardi.`)),
    ...old.pairs.filter(([k]) => !is.has(k)).map(([k]) => T(`${n} no longer has the key ${k}.`, `${n} da endi ${k} kaliti yo'q.`)),
  ];
}

// What the running function did: it was called, a value of its own changed, or it gives a result back.
function called(before, call) {
  const { name, label, vars, returns } = call, old = before.call?.id === call.id ? before.call.vars : null;
  const said = old ? [] : [T(`${label} was called.`, `${label} chaqirildi.`)];
  // A new object has no name yet, so what it gets is told here; a named one is told by its own card.
  const me = call.self;
  if (old && me && !me.of) {
    const had = new Map(before.call.self.pairs);
    for (const [k, v] of me.pairs) {
      if (had.get(k) !== v) said.push(T(`The new ${me.object} has ${k} = ${v}.`, `Yangi ${me.object} da ${k} = ${v}.`));
    }
  }
  if (returns !== undefined) said.push(T(`${name} returns ${returns}.`, `${name} ${returns} ni qaytaradi.`));
  else if (old) {
    for (const [n, v] of Object.entries(vars)) {
      if (!has(old, n)) said.push(T(`${n} is now ${v}.`, `${n} endi ${v} ga teng.`));
      else if (old[n] !== v) said.push(T(`${n} changed from ${old[n]} to ${v}.`, `${n} ${old[n]} dan ${v} ga o'zgardi.`));
    }
  }
  return said;
}

// What happened to the files the program has written.
function written(before, now) {
  return Object.entries(now.files ?? {}).flatMap(([f, lines]) => {
    const old = before.files?.[f];
    if (!old) return [T(`The file ${f} was created.`, `${f} fayli yaratildi.`)];
    if (old.join('\n') === lines.join('\n')) return [];
    if (!lines.length) return [T(`${f} is now empty.`, `${f} endi bo'sh.`)];
    const last = lines[lines.length - 1], added = lines.length - old.length;
    const grew = added > 0 && old.every((x, i) => x === lines[i]);
    if (grew && added > 1) return [T(`${f} has ${added} new lines.`, `${f} faylida ${added} ta yangi qator.`)];
    return [grew
      ? T(`${f} has a new line: ${last}`, `${f} faylida yangi qator: ${last}`)
      : T(`${f} changed.`, `${f} o'zgardi.`)];
  });
}

export function caption(before, now) {
  if (!before) return T('Nothing has run yet. Press Step.', 'Hali hech narsa bajarilmadi. Qadam tugmasini bosing.');
  const names = Object.keys(now.vars);
  const said = [
    ...names.filter(n => !has(before.vars, n) && !now.parts?.[n]?.shared).map(n => {
      const kind = now.parts?.[n]?.object;
      if (now.parts?.[n]?.chart) return T(`The chart ${n} is ready.`, `${n} diagrammasi tayyor.`);
      return kind ?T(`${n} is now a ${kind} object.`, `${n} endi ${kind} obyekti.`)
        : T(`${n} is now ${now.vars[n]}.`, `${n} endi ${now.vars[n]} ga teng.`);
    }),
    ...names.filter(n => has(before.vars, n) && (before.vars[n] !== now.vars[n] || JSON.stringify(before.parts?.[n]) !== JSON.stringify(now.parts?.[n]))).flatMap(n => {
      const detail = inside(before, now, n);
      return detail.length ? detail : [T(`${n} changed from ${before.vars[n]} to ${now.vars[n]}.`, `${n} ${before.vars[n]} dan ${now.vars[n]} ga o'zgardi.`)];
    }),
  ];
  for (const f of now.defs ?? []) {
    if (!before.defs?.includes(f)) said.push(T(`The function ${f} is ready. Its lines run only when it is called.`, `${f} funksiyasi tayyor. Uning qatorlari faqat chaqirilganda bajariladi.`));
  }
  for (const c of now.classes ?? []) {
    if (!before.classes?.includes(c)) said.push(T(`The class ${c} is ready.`, `${c} klassi tayyor.`));
  }
  if (now.call) said.push(...called(before, now.call));
  // shortcut: says "except" for every caught error, change it if a program catches with finally only
  if (now.error) said.unshift(T(`${now.error.name} on line ${now.error.line}. Python jumps to except.`,
    `${now.error.line}-qatorda ${now.error.name}. Python except ga o'tadi.`));
  said.push(...written(before, now));
  const printed = now.out.slice(before.out.length).trim();
  if (printed) said.push(T(`Printed: ${printed}`, `Ekranga chiqdi: ${printed}`));
  if (now.line === null) said.push(T('The program has finished.', 'Dastur tugadi.'));
  for (const [n, { by, keys }] of Object.entries(now.groups ?? {})) {
    const names = [...new Set(keys)].join(', ');
    said.push(T(`This line splits ${n} into groups by ${by}: ${names}.`, `Bu qator ${n} ni ${by} bo'yicha guruhlarga ajratadi: ${names}.`));
  }
  for (const [n, { rows, cols }] of Object.entries(now.picks ?? {})) {
    const r = rows.join(', '), c = cols?.join(', '), many = rows.length > 1, columns = cols?.length > 1;
    const row = now.parts?.[n]?.grid?.kind === 'array' && rows.length === 1 && rows[0] === '';
    if (row) {
      said.push(!cols.length ? T(`This line picks no values of ${n}.`, `Bu qator ${n} dan hech qaysi qiymatni tanlamaydi.`)
        : T(`This line picks ${columns ? 'positions' : 'position'} ${c} of ${n}.`, `Bu qator ${n} ning ${c} ${columns ? "o'rinlarini" : "o'rnini"} tanlaydi.`));
      continue;
    }
    said.push(!rows.length ? T(`This line picks no rows of ${n}.`, `Bu qator ${n} dan hech qaysi qatorni tanlamaydi.`)
      : c ? T(`This line picks ${many ? 'rows' : 'row'} ${r}, ${columns ? 'columns' : 'column'} ${c} of ${n}.`,
          `Bu qator ${n} ning ${r} ${many ? 'qatorlari' : 'qatori'} va ${c} ${columns ? 'ustunlarini' : 'ustunini'} tanlaydi.`)
      : T(`This line picks ${many ? 'rows' : 'row'} ${r} of ${n}.`, `Bu qator ${n} ning ${r} ${many ? 'qatorlarini' : 'qatorini'} tanlaydi.`));
  }
  if (!said.length) said.push(T('No value changed.', "Hech qaysi qiymat o'zgarmadi."));
  return T(said.map(s => s.en).join(' '), said.map(s => s.uz).join(' '));
}
