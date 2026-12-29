import { pointsOf, MAX_ANSWERS } from './core.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { submitCheck } from './api.js';
import { send } from './account.js';
import { createQueue } from './queue.js';

export const T = (en, uz) => ({ en, uz });

// Text only ever goes in as text: names and answers are never read as HTML.
export function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

// Replaces everything inside a node, SVG too. The built-in method for this needs Safari 14.
export function fill(node, ...kids) {
  node.textContent = '';
  node.append(...kids);
}

// Replaces the node's content with both languages; the language button decides which one shows.
export function tx(node, text) {
  node.textContent = '';
  node.append(el('span', { className: 'en', lang: 'en', textContent: text.en }),
    el('span', { className: 'uz', lang: 'uz', textContent: text.uz }));
  return node;
}

export const configured = Boolean(SUPABASE_URL && SUPABASE_KEY);
export const NOT_CONFIGURED = T('This site is not set up yet (not configured). Ask your teacher.',
  "Sayt hali sozlanmagan. O'qituvchingizga murojaat qiling.");

export const statusText = ({ waiting, rejected, unsaved }) =>
  rejected > 0 && unsaved ? T('Ask your teacher: some answers were not accepted. Keep this page open and show it to your teacher.',
    "O'qituvchingizga murojaat qiling: ba'zi javoblar qabul qilinmadi. Sahifani yopmang va uni o'qituvchingizga ko'rsating.")
  : unsaved ? T('Not sent yet. This browser could not save your answers. Keep this page open until it says Sent; press Check again to retry.',
    "Hali yuborilmadi. Brauzer javoblaringizni saqlay olmadi. \"Yuborildi\" yozuvi chiqmaguncha sahifani yopmang; qayta urinish uchun Tekshirish tugmasini bosing.")
  : rejected > 0 ? T('Ask your teacher: some answers were not accepted. They are kept in this browser.',
    "O'qituvchingizga murojaat qiling: ba'zi javoblar qabul qilinmadi. Ular shu brauzerda saqlanib turibdi.")
  : waiting > 0 ? T('Not sent yet. Your answers are kept in this browser and will be sent later.',
    "Hali yuborilmadi. Javoblaringiz shu brauzerda saqlanadi va keyinroq yuboriladi.")
  : T('Sent', 'Yuborildi');

// Sends queued answers on page load, when the connection returns, and when called after a check.
export function startSync(node, storage) {
  // Without a project address a request would look like a refusal, so nothing is sent.
  const queue = createQueue(storage, configured ? send : () => Promise.reject(new Error('not configured')));
  const flush = async (report = false) => {
    const had = queue.status().waiting;
    if (report || had) tx(node, T('Sending…', 'Yuborilmoqda…'));
    const status = await queue.flush();
    if (report || had || status.waiting) tx(node, statusText(status));
  };
  addEventListener('online', () => flush());
  flush();
  return { add: queue.add, flush, status: queue.status };
}

// Results of similar questions, in a queue of their own and without a status line: they never hold up or
// worry anyone about the answers themselves.
export function startChecks(storage) {
  const queue = createQueue(storage, configured ? submitCheck : () => Promise.reject(new Error('not configured')), 'pz:checks:');
  addEventListener('online', () => queue.flush());
  queue.flush();
  return row => { queue.add(row); queue.flush(); };
}

// The server refuses a level over 20000 characters of JSON for good (db/setup.sql), so stop well before that.
export const tooLong = answers => JSON.stringify(answers).length > MAX_ANSWERS;

export const towersBuilt = (done, total) => T(`${done} of ${total} towers built`, `${total} ta minoradan ${done} tasi qurildi`);

export const tabLabel = title => T(title.en.split(':')[0], title.uz.split(':')[0]);

const HEADINGS = { predict: T('What is printed?', 'Ekranga nima chiqadi?'), code: T('Write the code', 'Kodni yozing'), written: T('Explain', 'Tushuntiring') };
export const heading = type => HEADINGS[type];

// What the panel under the answer says after a check. A written answer has no checker message.
export function panelState(result, message) {
  if (!message) return 'saved';
  if (message.ok) return 'right';
  return result == null ? 'unchecked' : 'wrong';
}

const TITLES = { right: T('✓ Correct', "✓ To'g'ri"), wrong: T('✗ Not quite', '✗ Hali emas') };

const joined = lines => lines.length ? T(lines.map(l => l.en).join('\n'), lines.map(l => l.uz).join('\n')) : null;

// `tagged`: the lesson names its ideas, so the panel says why. Elsewhere the reason waits behind the picture button.
export function panelText(item, state, message, tagged = false) {
  const title = TITLES[state] ?? null, n = pointsOf(item), why = tagged && item.why ? [item.why] : [];
  if (state === 'saved')
    return { title, body: n ? T('Saved. Your teacher will read it.', "Saqlandi. O'qituvchingiz o'qiydi.") : T('Saved.', 'Saqlandi.') };
  if (state === 'right') {
    const lines = n ? [T(`${n} point${n === 1 ? '' : 's'}`, `${n} ball`)] : [];
    // "correct" repeats the title and a code score repeats the points; only what Python prints is news.
    if (item.type === 'predict' && message.en !== 'correct') lines.push(message);
    return { title, body: joined([...lines, ...why]) };
  }
  // A wrong prediction in a tagged lesson: the mistake by name, the answer, the reason. Code keeps its hints first.
  if (state === 'wrong' && item.type === 'predict' && why.length)
    return { title, body: joined([...(message.miss ? [message.miss] : []), T(`Right answer: ${item.answer}`, `To'g'ri javob: ${item.answer}`), ...why]) };
  const repeats = state === 'wrong' && message.en === 'not yet';
  return { title, body: repeats ? null : T(message.en, message.uz) };
}

// What a key press means on a learning screen: the number of the card to choose (0 for key 1), 'go' for the
// main button, or null. Typing is never a command, and a focused button or link already answers to Enter.
// A picked card keeps the focus, so Enter there must go on, not pick it again. Letters go by the key's place: a Russian layout has them too.
export function learnKey({ key, code, target, ctrlKey, altKey, metaKey, repeat }) {
  if (ctrlKey || altKey || metaKey || repeat || target.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(target.tagName)) return null;
  const picked = target.className && /\bchoice\b/.test(target.className) && target.getAttribute('aria-pressed') === 'true';
  if (key === 'Enter') return /^(BUTTON|A|SUMMARY)$/.test(target.tagName) && !picked ? null : 'go';
  if (/^Key[ABC]$/.test(code)) return 'ABC'.indexOf(code[3]);
  return /^[123]$/.test(key) ? Number(key) - 1 : null;
}

// What Enter should indent the next line with, given the current line up to the cursor.
export const indentAfter = line => line.match(/^ */)[0] + (line.trimEnd().endsWith(':') ? '    ' : '');

// The keys under a code box, for characters that are slow to reach on a phone keyboard. The last one indents.
export const CODE_KEYS = ['(', ')', '[', ']', ':', '=', '+', '-', '*', '/', '%', '"', '<', '>', '!', '_', '.', '    '];

// Puts text at the cursor, over any selection. False, with nothing changed, if it would pass the length limit.
export function typeKey(field, text) {
  const { selectionStart: start, selectionEnd: end } = field;
  if (field.value.length - (end - start) + text.length > field.maxLength) return false;
  field.setRangeText(text, start, end, 'end'); // does not apply maxLength by itself
  return true;
}

// crypto.randomUUID is missing before Safari 15.4 and on plain http.
export function makeId(source = globalThis.crypto) {
  if (source.randomUUID) return source.randomUUID();
  const b = source.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
