// "One question about your code": after a solved task, one question made from the student's own program.
// py/own_question.py runs the program once more and gives the facts; this file words them and draws the card.
// An extra: if anything goes wrong there is no question. Nothing is scored, saved or sent. The Uzbek is a draft.
import { T, el, tx, fill, learnKey } from './ui.js';
import { coloredLines } from './highlight.js';

const text = value => JSON.stringify(JSON.stringify(value)); // a Python string holding JSON

// The program that finds the question: `py` is py/own_question.py.
export const probe = (py, before, source) => `${py}
print(json.dumps(ask(json.loads(${text(before)}), json.loads(${text(source)})), ensure_ascii=False))`;

const joined = (parts, and) => parts.join(', ').replace(/, ([^,]*)$/, ` ${and} $1`);

// The facts in words. Text between ` ` is code.
export function words(q) {
  const { options, right, rounds, target, values } = q;
  const cells = Array.from({ length: rounds }, (_, i) => ({ top: values ? values[i] : String(i + 1) }));
  const by = values ? `\`${target}\`` : '';
  if (q.kind === 'times') {
    const why = q.why
      ? T(`This line runs only when ${q.why.map(([test, yes]) => `\`${test}\` is ${yes ? 'true' : 'false'}`).join(' and ')}: in ${right} of the ${rounds} rounds.`,
        `Bu qator faqat ${q.why.map(([test, yes]) => `\`${test}\` ${yes ? 'rost' : "noto'g'ri"}`).join(' va ')} bo'lganda ishlaydi: ${rounds} ta aylanishning ${right} tasida.`)
      : T(`This line runs in ${right} of the ${rounds} rounds. In the others the loop never gets as far as this line.`,
        `Bu qator ${rounds} ta aylanishning ${right} tasida ishlaydi. Qolganlarida sikl bu qatorgacha yetib bormaydi.`);
    const first = pick => pick === right ? T('', '') : pick === String(rounds)
      ? T(`${rounds} is how many times the loop goes round. `, `${rounds} — sikl necha marta aylanishi. `)
      : T(`Not ${pick}, but ${right}. `, `${pick} emas, ${right}. `);
    return {
      options, right, line: q.line,
      title: T('How many times does the marked line run?', 'Belgilangan qator necha marta ishlaydi?'),
      why: pick => T(first(pick).en + why.en, first(pick).uz + why.uz),
      caption: values ? T(`${by} in each round. The line ran in the marked ones.`, `Har bir aylanishdagi ${by}. Qator belgilanganlarida ishladi.`)
        : T('The rounds of the loop. The line ran in the marked ones.', 'Siklning aylanishlari. Qator belgilanganlarida ishladi.'),
      rounds: cells.map((c, i) => ({ ...c, on: q.ran.includes(i) })),
    };
  }
  const { name, round, after } = q, was = after[round - 2], last = after[rounds - 1], seen = values && values.slice(0, round);
  const became = T(`Before round ${round} it was \`${was}\`. This round made it \`${right}\`.`, `${round}-aylanishdan oldin u \`${was}\` edi. Shu aylanish uni \`${right}\` qildi.`);
  const first = pick => pick === right ? T('', '')
    : pick === was ? T(`\`${was}\` is one round too early. `, `\`${was}\` bir aylanish oldingi qiymat. `)
    : pick === last ? T(`\`${last}\` is what it holds when the loop ends. `, `\`${last}\` sikl tugagandagi qiymat. `)
    : T(`It holds \`${pick}\` in another round. `, `U \`${pick}\` ga boshqa aylanishda teng bo'ladi. `);
  return {
    options, right, line: null,
    title: T(`The loop has gone round ${round} times${seen ? `: ${by} was ${joined(seen, 'and')}` : ''}. What is in \`${name}\` now?`,
      `Sikl ${round} marta aylandi${seen ? `: ${by} ${joined(seen, 'va')} bo'ldi` : ''}. Hozir \`${name}\` ichida nima bor?`),
    why: pick => T(first(pick).en + became.en, first(pick).uz + became.uz),
    caption: values ? T(`Each round: ${by} on top, and \`${name}\` after that round below.`, `Har bir aylanish: tepada ${by}, pastda shu aylanishdan keyingi \`${name}\`.`)
      : T(`Each round, and \`${name}\` after it.`, `Har bir aylanish va undan keyingi \`${name}\`.`),
    rounds: cells.map((c, i) => ({ ...c, value: after[i], on: i === round - 1 })),
  };
}

// What the card shows as the program: the given lines, then the student's. `at`: the asked line's place in it, or -1.
export function shown(item, source, line) {
  const before = item.data[0].before;
  return { text: `${before}\n${source.trimEnd()}`, at: line ? before.split('\n').length + line - 1 : -1 };
}

// Loaded with the page, so that no result waits for it. Null until it is here.
let py = null;
export const loadOwn = () => fetch(new URL('../py/own_question.py', import.meta.url)).then(r => r.ok ? r.text() : null).then(text => { py = text; }).catch(() => {});

// The facts for a question about `source`, or null.
export async function askOwn(item, source, runner, file = py) {
  if (!file) return null;
  try {
    const { error, output } = await runner.output(probe(file, item.data[0].before, source));
    return error ? null : JSON.parse(output);
  } catch { return null; }
}

const UI = {
  kicker: T('One question about your code', 'Kodingiz haqida bitta savol'), free: T('Your points stay the same.', "Ballaringiz o'zgarmaydi."),
  check: T('Check', 'Tekshirish'), skip: T('Skip', "O'tkazib yuborish"), next: T('Next', 'Keyingisi'),
  right: T('✓ Correct', "✓ To'g'ri"), wrong: T('✗ Not quite', '✗ Hali emas'), marked: T('Marked line:', 'Belgilangan qator:'),
};
const button = (text, className) => tx(el('button', { type: 'button', className }), text);
const rich = text => text.split('`').map((piece, i) => i % 2 ? el('code', { textContent: piece }) : piece);
const say = (node, text) => {
  fill(node, el('span', { className: 'en', lang: 'en' }, ...rich(text.en)), el('span', { className: 'uz', lang: 'uz' }, ...rich(text.uz)));
  return node;
};

// The card. `done`: it was answered or skipped. `next`: on to the next question of the lesson.
export function ownCard(facts, item, source, { done, next }) {
  const said = words(facts), { text, at } = shown(item, source, said.line);
  const card = el('div', { className: 'card', tabIndex: -1 });
  let picked = null, open = true;
  const check = button(UI.check, 'go'), skip = button(UI.skip, 'link'), free = tx(el('p', { className: 'note' }), UI.free);
  const row = el('div', { className: 'row' }, check, skip, free);
  const cards = said.options.map((option, i) => {
    const node = el('button', { type: 'button', className: 'choice' }, el('b', { textContent: 'ABC'[i] }), el('span', { textContent: option }));
    node.setAttribute('aria-pressed', 'false');
    node.onclick = () => {
      picked = i;
      check.disabled = false;
      cards.forEach((c, n) => { c.classList.toggle('picked', n === i); c.setAttribute('aria-pressed', String(n === i)); });
    };
    return node;
  });
  check.disabled = true;
  skip.onclick = () => { done(); next(); };
  check.onclick = () => {
    const mine = said.options[picked], right = mine === said.right;
    open = false;
    done();
    cards.forEach((c, n) => {
      c.disabled = true;
      c.classList.remove('picked');
      if (said.options[n] === said.right) c.classList.add('true');
      else if (n === picked) c.classList.add('wrong');
    });
    const result = el('div', { className: `result ${right ? 'right' : 'wrong'}` }, tx(el('strong', { className: right ? 'ok' : 'no' }), right ? UI.right : UI.wrong),
      say(el('p'), said.why(mine)),
      el('ol', { className: 'rounds' }, ...said.rounds.map(r => el('li', { className: r.on ? 'on' : '' },
        ...(r.value === undefined ? [r.top] : [el('small', { textContent: r.top }), r.value])))),
      say(el('p', { className: 'note' }), said.caption));
    result.setAttribute('role', 'status');
    const on = button(UI.next, 'go');
    on.onclick = next;
    row.before(result);
    fill(row, on, free);
    on.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
    row.scrollIntoView({ block: 'nearest' });
  };
  // 1 to 3 or A to C choose and Enter checks, as on the learning pages, for as long as the question is open.
  const keys = e => {
    if (!open || !card.isConnected) return void removeEventListener('keydown', keys);
    const meant = card.closest('[hidden]') ? null : learnKey(e);
    if (meant === null) return;
    e.preventDefault();
    if (meant === 'go') return void check.click();
    cards[meant].click();
    cards[meant].focus({ preventScroll: true });
  };
  addEventListener('keydown', keys);
  fill(card, tx(el('p', { className: 'kicker' }), UI.kicker), say(el('h3'), said.title),
    el('div', { className: 'win' }, el('div', { className: 'file', textContent: 'main.py' }), el('pre', {}, ...coloredLines(text).map((kids, i) =>
      el('span', { className: i === at ? 'ln at' : 'ln' }, ...(i === at ? [tx(el('span', { className: 'vh' }), UI.marked)] : []), ...kids)))),
    el('div', { className: 'choices cols' }, ...cards), row);
  return card;
}
