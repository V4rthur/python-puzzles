// What a student reads when Python stops. `explain` turns Python's own words into one calm sentence in two languages: it says where
// to look, never the finished answer. A mistake it does not know gives null, and the page then shows only the line and Python's words.
// Text between ` ` is code.
import { T, el, tx, fill } from './ui.js';
import { coloredLines } from './highlight.js';

const KINDS = { str: T('text', 'matn'), int: T('a number', 'son'), float: T('a number', 'son'), list: T('a list', "ro'yxat"), tuple: T('a tuple', 'kortej'),
  dict: T('a dictionary', "lug'at"), set: T('a set', "to'plam"), bool: T('a yes/no value', "ha/yo'q qiymati") };

// [what Python says, (match, first word of the line, the line, its number) => the sentence]. The first that fits is used.
const RULES = [
  // `None` first: its messages also look like the mixed kinds below.
  [/'?NoneType'?/, () => T('One value on this line is `None`, which means "nothing". Find the line that made it. Some commands, like `sort`, change a list and give nothing back.',
    "Bu qatordagi qiymatlardan biri `None`, ya'ni \"hech narsa\". Uni qaysi qator yaratganini toping. Ba'zi buyruqlar, masalan `sort`, ro'yxatni o'zgartiradi, lekin hech narsa qaytarmaydi.")],
  [/^SyntaxError: expected ':'/, (_, word, line) => /^\s*else\s+\S/.test(line)
    ? T('`else` never asks a question of its own. To ask one more question, Python has another word.', "`else` o'zi savol bermaydi. Yana bir savol berish uchun Python'da boshqa so'z bor.")
    : T(`Look at the end of this line. A line that starts with \`${word}\` needs one more sign there.`, `Shu qatorning oxiriga qarang. \`${word}\` bilan boshlangan qator oxirida yana bitta belgi kerak.`)],
  [/expected an indented block after (?:'(\w+)'|(\w+))[^\n]* on line (\d+)/, (m, _, at, line) => {
    const word = m[1] || { function: 'def', class: 'class' }[m[2]] || m[2];
    if (line === Number(m[3])) return T(`\`${word}\` on this line has nothing inside it yet. The lines that belong to it go under it, further to the right.`,
      `Shu qatordagi \`${word}\` ichida hali hech narsa yo'q. Unga tegishli qatorlar uning ostida, o'ngroqdan yoziladi.`);
    return T(`The lines that belong to \`${word}\` (line ${m[3]}) must start further to the right. Check the spaces at the start of this line.`,
      `\`${word}\` ichidagi qatorlar (${m[3]}-qatordan keyin) o'ngroqdan boshlanishi kerak. Shu qator boshidagi bo'sh joylarni tekshiring.`);
  }],
  [/unexpected indent/, () => T('This line starts further to the right than the one above it, but it does not belong inside anything. Check the spaces at its start.',
    "Bu qator yuqoridagisidan o'ngroqdan boshlangan, lekin u hech narsaning ichida emas. Boshidagi bo'sh joylarni tekshiring.")],
  [/unindent does not match|inconsistent use of tabs/, () => T('The start of this line does not line up with any line above it. Check the spaces at its start.',
    "Bu qatorning boshi yuqoridagi hech bir qatorga to'g'ri kelmayapti. Boshidagi bo'sh joylarni tekshiring.")],
  [/^NameError: name '([^']+)' is not defined/, m => T(`There is a name \`${m[1]}\` here, but nothing with that name was made before this line. Check the spelling. If it should be text, it needs quote marks.`,
    `Bu yerda \`${m[1]}\` nomi bor, lekin undan oldin bunday nom yaratilmagan. Yozilishini tekshiring. Agar bu matn bo'lishi kerak bo'lsa, unga qo'shtirnoq kerak.`)],
  [/can only concatenate (\w+) \(not "(\w+)"\)|unsupported operand type\(s\) for (\S+): '(\w+)' and '(\w+)'|'(\S+)' not supported between instances of '(\w+)' and '(\w+)'/, m => {
    const sign = m[3] || m[6] || '+', a = KINDS[m[1] || m[4] || m[7]], b = KINDS[m[2] || m[5] || m[8]];
    if (!a || !b || a.en === b.en) return null;
    const [x, y] = b.en === 'text' ? [b, a] : [a, b]; // "text and a number", whichever came first
    return T(`This line uses \`${sign}\` on ${x.en} and ${y.en}. Python does not mix them. Check what kind each value is.`,
      `Bu qatorda \`${sign}\` belgisi ${x.uz} va ${y.uz} orasida turibdi. Python ularni aralashtirmaydi. Har bir qiymatning turini tekshiring.`);
  }],
  [/^KeyError: (.+)/, m => T(`Nothing is stored under \`${m[1]}\` here. Check the spelling, letter by letter, or whether it was added before this line.`,
    `Bu yerda \`${m[1]}\` ostida hech narsa saqlanmagan. Yozilishini harfma-harf tekshiring yoki u shu qatordan oldin qo'shilganini ko'ring.`)],
  [/^IndexError: \w+ index out of range/, () => T('There is no such position here. Positions start at 0, so count again from 0 to the last one.',
    "Bu yerda bunday o'rin yo'q. O'rinlar 0 dan boshlanadi: 0 dan oxirgisigacha qayta sanang.")],
  [/^ValueError: (?:invalid literal for (int)\(\) with base 10|could not convert string to (float)): (.+)/, m => T(
    `\`${m[1] || m[2]}\` can read text only if it is a plain ${m[1] ? 'whole number' : 'number with a point'}, but here it got \`${m[3]}\`. Look at what else is in that text.`,
    `\`${m[1] || m[2]}\` matnni faqat u oddiy ${m[1] ? 'butun son' : 'nuqtali son'} bo'lsa o'qiy oladi, bu yerda esa unga \`${m[3]}\` keldi. Shu matnda yana nima borligiga qarang.`)],
  [/^SyntaxError: .*Maybe you meant '=='/, () => T('A single `=` puts a value into a name. This line asks whether two things are equal, and that needs another sign.',
    "Bitta `=` nomga qiymat beradi. Bu qatorda esa ikki narsa tengmi deb so'ralyapti: buning uchun boshqa belgi kerak.")],
  [/'([([{])' was never closed/, m => T(`The bracket \`${m[1]}\` opens on this line and nothing closes it. Count the opening and the closing brackets.`,
    `\`${m[1]}\` qavsi shu qatorda ochilgan, lekin yopilmagan. Ochilgan va yopilgan qavslarni sanang.`)],
  [/^SyntaxError: unmatched '(.)'/, m => T(`This line closes a bracket \`${m[1]}\` that was never opened. Count the opening and the closing brackets.`,
    `Bu qator hech qachon ochilmagan \`${m[1]}\` qavsini yopyapti. Ochilgan va yopilgan qavslarni sanang.`)],
  [/closing parenthesis '(.)' does not match opening parenthesis '(.)'/, m => T(`The bracket \`${m[2]}\` is closed with another kind, \`${m[1]}\`. Each kind closes with its own pair.`,
    `\`${m[2]}\` qavsi boshqa turdagi \`${m[1]}\` bilan yopilgan. Har bir qavs o'z jufti bilan yopiladi.`)],
  [/unterminated (?:triple-quoted )?(?:f-)?string literal/, () => T('Some text on this line has an opening quote mark, but nothing closes it. Look for where the text should end.',
    "Bu qatordagi matnning ochuvchi qo'shtirnog'i bor, yopuvchisi yo'q. Matn qayerda tugashi kerakligiga qarang.")],
];

export function explain({ text, line }, source) {
  const at = source.split('\n')[line - 1] || '', word = (at.match(/\w+/) || [''])[0];
  for (const [says, sentence] of RULES) {
    const m = text.match(says);
    if (m) return sentence(m, word, at, line);
  }
  return null;
}

// Where the student's own program stopped, or null if it did not or the worker gave no line numbers. The site puts `front` lines
// before the program and the check's lines after it. `own`: the program stopped by itself, not while the check was using it.
export function stopOf({ error, lines }, front, source) {
  if (!error || !lines || !lines.length) return null;
  const count = source.split('\n').length, inside = n => n > front && n <= front + count;
  // Python never started: the mistake is the student's even where Python names a line after the program, such as an empty `for` at its end.
  if (lines.length === 1 && /^(SyntaxError|IndentationError|TabError)/.test(error) && lines[0] > front) {
    const end = source.trimEnd().split('\n').length, mine = n => Math.max(1, Math.min(n - front, end));
    return { line: mine(lines[0]), own: true, text: error.replace(/\b(on|at) line (\d+)/g, (_, word, n) => `${word} line ${mine(Number(n))}`) };
  }
  const last = lines.filter(inside).pop();
  return last === undefined ? null : { line: last - front, own: inside(lines[0]), text: error };
}

// `when`: 'own', or what the check was doing: 'function' (using the student's function) or 'data' (trying other data).
export const stopTitle = ({ line, when }) => ({
  own: T(`Python stopped at line ${line}`, `Python ${line}-qatorda to'xtadi`),
  function: T(`Python stopped at line ${line} when the check used your function`, `Tekshiruv funksiyangizni ishlatganda Python ${line}-qatorda to'xtadi`),
  data: T(`Python stopped at line ${line} when the check tried other data`, `Tekshiruv boshqa ma'lumotlarni sinaganda Python ${line}-qatorda to'xtadi`),
})[when];

// Names the check looks for and the program never made. Python's words are left out: they are about code the student cannot see.
export function missingNames(names) {
  const list = and => names.map(n => `\`${n}\``).join(', ').replace(/, ([^,]*)$/, ` ${and} $1`), many = names.length > 1;
  return T(`The check looks for ${list('and')}, but your program has nothing with ${many ? 'those names' : 'that name'}. Compare your names with the ones in the task.`,
    `Tekshiruv ${list('va')} ${many ? 'nomlarini' : 'nomini'} qidiradi, lekin dasturingizda ${many ? 'bunday nomlar' : 'bunday nom'} yo'q. Nomlaringizni topshiriqdagilar bilan solishtiring.`);
}

const OWN = T("Python's own words:", "Python'ning o'z so'zlari:");
const rich = text => text.split('`').map((piece, i) => i % 2 ? el('code', { textContent: piece }) : piece);
const said = text => el('p', {}, el('span', { className: 'en', lang: 'en' }, ...rich(text.en)), el('span', { className: 'uz', lang: 'uz' }, ...rich(text.uz)));

function stopNodes(stop, source) {
  const sentence = explain(stop, source);
  return [tx(el('strong'), stopTitle(stop)), ...(sentence ? [said(sentence)] : []),
    el('p', { className: 'own' }, tx(el('span'), OWN), ' ', el('code', { textContent: stop.text }))];
}

// For the result panel, when the answer was judged: why the check could not finish. Often nothing.
export const advice = ({ stop, names }, source) => stop || names ? [el('div', { className: 'halt' },
  ...(stop ? stopNodes(stop, source) : []), ...(names ? [said(missingNames(names))] : []))] : [];

// Draws the code again with one line marked, and gives that line. The first key typed draws it without the mark (codeBox).
export function markLine(field, line) {
  const box = field.closest('.codebox');
  if (!box) return field; // iPhones and iPads: a plain box
  const copy = box.querySelector('pre'), lines = coloredLines(field.value), nodes = list => list.reduce((all, kids) => [...all, ...kids, '\n'], []);
  const at = el('span', { className: 'at' }, ...lines[line - 1], '\n');
  fill(copy, ...nodes(lines.slice(0, line - 1)), at, ...nodes(lines.slice(line)));
  // A long program scrolls inside its box: bring the line into it.
  if (at.offsetTop < field.scrollTop || at.offsetTop + at.offsetHeight > field.scrollTop + field.clientHeight) field.scrollTop = at.offsetTop - field.clientHeight / 2;
  copy.scrollTop = field.scrollTop;
  return at;
}

// The card near a code box, scrolled so that the marked line is seen with it. Without `stop` it is emptied and the mark goes.
export function showStop(card, field, stop) {
  fill(card, ...(stop ? stopNodes(stop, field.value) : []));
  if (!stop) return void field.dispatchEvent(new Event('change'));
  const at = markLine(field, stop.line);
  card.scrollIntoView({ block: 'center' });
  at.scrollIntoView({ block: 'nearest' });
}
