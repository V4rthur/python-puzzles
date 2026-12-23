// Colours Python for reading (the .tk-* classes in style.css). Not a parser: enough for short lesson code.
import { el, fill, typeKey } from './ui.js';

// In this order: comment, string (an unfinished one runs to the end of its line, or of the code), number,
// decorator, word, operator, punctuation.
const PART = /(#[^\n]*)|([rRbBuUfF]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?)|(@[A-Za-z_]\w*)|([A-Za-z_]\w*)|([-+*\/%=<>!&|^~]+)|([()\[\]{}:.,;]+)/g;
const KINDS = ['comment', 'str', 'num', 'fn', null, 'op', 'punct'];
const words = text => new Set(text.split(' '));
const KEYWORDS = words('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield');
const CONSTANTS = words('True False None');
const TYPES = words('int float str bool list dict set tuple');

// [kind, text] pairs that join back into the code; kind '' is plain text.
export function tokens(code) {
  const out = [];
  let at = 0, before = ''; // the keyword just read, which names what follows it
  const add = (kind, text) => { if (text) out.push([kind, text]); };
  for (const match of code.matchAll(PART)) {
    const text = match[0];
    let kind = KINDS[match.slice(1).findIndex(group => group !== undefined)];
    if (kind === null) { // a word
      const called = /^\s*\(/.test(code.slice(match.index + text.length));
      if (KEYWORDS.has(text)) kind = 'kw';
      else if (CONSTANTS.has(text)) kind = 'num';
      else if (text === 'self') kind = 'self';
      else if (before === 'def') kind = 'fn';
      else if (before === 'class' || /^[A-Z][a-z]/.test(text)) kind = 'type';
      else if (called) kind = 'fn';
      else kind = TYPES.has(text) ? 'type' : '';
    }
    add('', code.slice(at, match.index));
    add(kind, text);
    before = kind === 'kw' ? text : '';
    at = match.index + text.length;
  }
  add('', code.slice(at));
  return out;
}

const node = (kind, text) => kind ? el('span', { className: `tk-${kind}`, textContent: text }) : text;

// Nodes for `code`. Each \0 in it becomes hole(), even inside a string (the boxes of a Build screen).
export const colored = (code, hole) => tokens(code).flatMap(([kind, text]) => text.split('\0')
  .flatMap((piece, i) => [...(i ? [hole()] : []), ...(piece ? [node(kind, piece)] : [])]));

// One list of nodes per line, for a view that marks the running line.
export function coloredLines(code) {
  const lines = [[]];
  for (const [kind, text] of tokens(code)) text.split('\n').forEach((piece, i) => {
    if (i) lines.push([]);
    if (piece) lines[lines.length - 1].push(node(kind, piece));
  });
  return lines;
}

// Tab in a code box: spaces up to the next multiple of four, or every selected line moved right. `back` (Shift+Tab) moves lines left.
// False, with nothing changed, if there is nothing to move or it would pass the length limit.
export function tabKey(field, back) {
  const { value, selectionStart: start, selectionEnd: end } = field, from = value.slice(0, start).lastIndexOf('\n') + 1;
  if (start === end && !back) return typeKey(field, ' '.repeat(4 - (start - from) % 4));
  const last = end > start && value[end - 1] === '\n' ? end - 1 : end; // a selection that ends at the start of a line leaves that line out
  const to = `${value}\n`.indexOf('\n', last), lines = value.slice(from, to);
  const moved = back ? lines.replace(/^( {1,4}|\t)/gm, '') : lines.replace(/^(?=.)/gm, '    ');
  if (moved === lines || value.length - lines.length + moved.length > field.maxLength) return false;
  field.setRangeText(moved, from, to, 'select');
  if (start === end) { const at = Math.max(from, start - lines.length + moved.length); field.setSelectionRange(at, at); }
  return true;
}

// A textarea with its text in colour: a coloured copy lies exactly over the typed text, which is see-through.
// Code that changes the text itself must send `input` or `change` afterwards, or the copy keeps the old text.
export function codeBox(area) {
  // Tab indents. After Escape it moves on to the buttons as usual, so nobody without a mouse is stuck in the box.
  let leave = false;
  area.setAttribute('aria-description', "Tab adds spaces. To leave: Escape, then Tab. / Tab bo'sh joy qo'shadi. Chiqish uchun: Escape, keyin Tab.");
  area.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !leave && !area.readOnly && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      if (tabKey(area, e.shiftKey)) area.dispatchEvent(new Event('input'));
    } else if (e.key !== 'Shift') leave = e.key === 'Escape';
  });
  // shortcut: iPhones and iPads keep the plain box, because Safari there may pad a textarea by a few pixels more; try one before turning this on.
  if (CSS.supports('-webkit-touch-callout', 'none')) return area;
  const copy = el('pre');
  copy.setAttribute('aria-hidden', 'true');
  copy.tabIndex = -1; // it can scroll, so browsers would let Tab stop here
  const follow = () => { copy.scrollTop = area.scrollTop; };
  const paint = () => { fill(copy, ...colored(area.value), '\n'); follow(); };
  area.addEventListener('input', paint);
  area.addEventListener('change', paint);
  area.addEventListener('scroll', follow);
  paint();
  return el('div', { className: 'codebox' }, area, copy);
}
