// "I don't know where to start": the task in small steps beside an empty code box. In each step the student orders a few lines and fills one gap.
// The lines go into the student's own box, and the last ones stay for the student. The steps are in starts/<quiz>.js. The Uzbek is a draft.
// An extra: without this file or the steps there is no button (lesson.js).
import { T, el, tx, fill } from './ui.js';
import { colored } from './highlight.js';

const filled = (step, gap = step.ok[0]) => step.lines.map(line => line.replace('\0', gap));

// The program while step n is built: a string is a line that is already there, a number is the place for that line of this step.
// The first line of a step goes before the loop, the others to the end of it. A step with `apart` is a function of its own, under the lines before it.
export function rows(steps, n, gaps = {}) {
  if (!n) return steps[0].lines.map((_, k) => k);
  const before = program(steps, n - 1, gaps), loop = before.findIndex(line => line.startsWith('for '));
  if (steps[n].apart) return [...before, '', ...steps[n].lines.map((_, k) => k)];
  return [...before.slice(0, loop), 0, ...before.slice(loop), ...steps[n].lines.slice(1).map((_, k) => k + 1)];
}
// The program after step n, with the student's own gaps ({step: text}).
export const program = (steps, n, gaps = {}) => rows(steps, n, gaps).map(row => typeof row === 'string' ? row : filled(steps[n], gaps[n])[row]);

// slots[k]: the line put in place k. Gives the numbers of the lines to look at, or what is wrong in the gap.
export function judge(steps, n, slots, gap) {
  const step = steps[n], places = rows(steps, n).flatMap((row, i) => typeof row === 'number' && slots[row] !== row ? [i + 1] : []);
  if (places.length) return { ok: false, places };
  const bare = t => t.replace(/\s+/g, ''), text = bare(gap), right = step.ok.find(t => bare(t) === text);
  if (right) return { ok: true, places, gap: right }; // as Python wants it: "+ =" becomes "+="
  return { ok: false, places, say: Object.prototype.hasOwnProperty.call(step.slips, text) ? step.slips[text] : step.hint };
}

// Is this text only lines that the help wrote? Then there is nothing of the student's to keep.
export function ours(steps, text) {
  let choices = [{}];
  return steps.some((step, n) => {
    choices = choices.flatMap(gaps => step.ok.map(gap => ({ ...gaps, [n]: gap })));
    return choices.some(gaps => program(steps, n, gaps).join('\n') === text.trimEnd());
  });
}

const UI = {
  begin: T("I don't know where to start", 'Nimadan boshlashni bilmayman'), close: T('Close the help', 'Yordamni yopish'),
  back: T('Bring my own code back', "O'z kodimni qaytarish"),
  tap: T('Tap a line to put it in the next place, then type in its gap.', "Qatorni keyingi joyga qo'yish uchun bosing, keyin bo'sh joyiga yozing."),
  ready: T('Check these lines', 'Qatorlarni tekshirish'), show: T('Show me this step', "Bu qadamni ko'rsating"), alone: T('I can go on alone', "O'zim davom eta olaman"),
  onward: T('Next step', 'Keyingi qadam'), box: T('Put my lines in my code box', "Qatorlarimni kod oynasiga qo'yish"),
  right: T('✓ This part works', '✓ Bu qism ishlaydi'), shown: T('This is how the step looks', "Bu qadam shunday ko'rinadi"), wrong: T('✗ Not quite', '✗ Hali emas'),
  told: T('Your points stay the same. Your teacher sees that you started with the lines.', "Balingiz o'zgarmaydi. O'qituvchingiz qatorlardan boshlaganingizni ko'radi."),
};
const button = (text, className = '') => tx(el('button', { type: 'button', className }), text);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const glide = (node, block) => node.scrollIntoView({ block, behavior: calm() ? 'auto' : 'smooth' });
const onPage = node => { const r = node.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY, width: r.width }; };

// Fills `begin` (an empty element under the code box) with the button and opens the card in `art`.
// read(name) and keep(name, text): "help" is how many steps were finished, which goes to the teacher; "before" is the student's own code, which does not.
// rest(): what stands in `art` without the help. again: the skill is practised once more. Gives done(), for when the task is solved.
export async function startHelp({ quiz, field, begin, art, section, read, keep, rest, solved, again }) {
  const { goal, results, steps, last } = (await import(`../starts/${quiz}.js`)).default;
  const card = el('div', { className: steps.some(step => step.apart) ? 'start long' : 'start' }), toggle = button(UI.begin), back = button(UI.back, 'back');
  const spoken = el('p', { className: 'vh' }); // the card is drawn anew each time, and a screen reader reads only a text that changes in its place
  spoken.setAttribute('role', 'status');
  const gaps = {};
  let open = false, earlier = again ? '' : read('before') ?? '', most = Number(read('help')) || 0;
  let at = 0, done = 0, slots, gap, tries, state;
  const enter = n => { at = n; slots = steps[n] ? steps[n].lines.map(() => null) : []; gap = ''; tries = 0; state = ''; };
  enter(0);

  const marks = () => {
    tx(toggle, open ? UI.close : UI.begin);
    toggle.setAttribute('aria-expanded', String(open));
    back.hidden = !earlier;
    section.classList.toggle('with-start', open);
    art.classList.toggle('helps', open);
  };
  const own = () => field.value.trim() && !ours(steps, field.value) ? field.value : '';
  // The same way as typing, so it is saved. `before` is kept first: nothing is lost if the page closes in between.
  const put = (text, before) => {
    if (before !== earlier) keep('before', earlier = before);
    field.value = text;
    field.dispatchEvent(new Event('input'));
    marks();
  };
  const toBox = n => {
    const from = onPage(card.querySelector('.grow .win')), text = program(steps, n, gaps).join('\n');
    put(`${text}\n`, own() || earlier);
    field.rows = Math.max(field.rows, text.split('\n').length + 5);
    paint();
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    glide(field, 'nearest');
    // The lines travel into the box, so that it is clear where they went. Without this animation they are simply there.
    if (calm() || !field.animate) return;
    const to = onPage(field), fly = el('pre', { className: 'fly' }, ...colored(text)), there = `translate(${to.left - from.left}px, ${to.top - from.top}px)`;
    Object.assign(fly.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${Math.min(from.width, to.width)}px` });
    document.body.append(fly);
    section.classList.add('landing');
    fly.animate([{ transform: 'none', opacity: 1 }, { transform: there, opacity: 1, offset: .8 }, { transform: there, opacity: 0 }],
      { duration: 750, easing: 'cubic-bezier(.65, 0, .25, 1)' }).onfinish = () => { fly.remove(); section.classList.remove('landing'); };
  };

  const goals = () => el('ul', { className: 'goals' }, ...results.map(([name, value], i) => {
    const got = last.result !== i && steps.every((step, n) => step.result !== i || n < done), now = !got && (steps[at] || last).result === i;
    return el('li', { className: got ? 'got' : now ? 'now' : '' }, el('span', { textContent: name }), el('b', { textContent: String(value) }));
  }));
  const first = selector => card.querySelector(selector);

  const stepCard = () => {
    const n = at, step = steps[n], ok = state === 'right' || state === 'shown', cur = slots.indexOf(null), bad = state === 'wrong' ? judge(steps, n, slots, gap) : null;
    const full = () => !slots.includes(null) && Boolean(gap.trim());
    const left = () => step.shuffle.filter(line => !slots.includes(line));
    const ready = button(UI.ready, 'go'), say = el('p', { className: `say ${bad ? 'wrong' : ok ? 'right' : ''}` });
    const lines = rows(steps, n, gaps).map((row, i) => {
      const number = el('b', { textContent: String(i + 1) });
      if (typeof row === 'string') return el('div', { className: 'oslot kept' }, number, el('span', {}, ...colored(row)));
      const line = slots[row], node = el('div', { className: `oslot${line === null ? ' empty' : ''}${row === cur ? ' cur' : ''}${bad && bad.places.includes(i + 1) ? ' wrong' : ''}` }, number);
      if (line === null) return node;
      node.append(el('span', {}, ...colored(step.lines[line], () => {
        const box = el('input', { className: `gap${step.wide ? ' wide' : ''}${bad && !bad.places.length ? ' bad' : ''}`, value: gap, maxLength: 20, spellcheck: false, readOnly: ok });
        box.setAttribute('aria-label', `Gap in line ${i + 1} / ${i + 1}-qatordagi bo'sh joy`);
        for (const a of ['autocapitalize', 'autocorrect', 'autocomplete']) box.setAttribute(a, 'off');
        box.oninput = () => {
          gap = box.value;
          ready.disabled = !full();
          if (!state) return;
          state = '';
          fill(say);
          for (const red of card.querySelectorAll('.wrong, .bad')) red.classList.remove('wrong', 'bad');
        };
        box.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && !ok && full()) { e.preventDefault(); ready.click(); } };
        return box;
      })));
      if (!ok) {
        const undo = el('button', { type: 'button', className: 'undo', textContent: '✕' });
        undo.setAttribute('aria-label', `Take back line ${i + 1} / ${i + 1}-qatorni qaytarish`);
        undo.onclick = () => { slots[row] = null; state = ''; paint(); card.querySelectorAll('.pieces button')[left().indexOf(line)].focus({ preventScroll: true }); };
        node.append(undo);
      }
      return node;
    });
    const pieces = el('div', { className: 'pieces' }, ...left().map(line => {
      const piece = el('button', { type: 'button' }, ...colored(step.lines[line], () => el('span', { className: 'blank' })));
      piece.onclick = () => {
        slots[cur] = line; state = '';
        paint();
        const more = first('.pieces button'), box = first('.gap');
        if (step.lines[line].includes('\0') || !more) box.focus(); else more.focus({ preventScroll: true });
      };
      return piece;
    }));
    const finish = (how, text) => {
      state = how; gap = gaps[n] = text; done = n + 1;
      if (done > most) keep('help', String(most = done));
    };
    const drawn = typing => { paint(); (typing ? first('.gap') : first('button.go')).focus({ preventScroll: true }); };
    ready.disabled = !full();
    ready.onclick = () => {
      const typing = document.activeElement.classList.contains('gap'), result = judge(steps, n, slots, gap);
      if (result.ok) finish('right', result.gap); else { state = 'wrong'; tries++; }
      drawn(typing && !result.ok);
    };
    const show = button(UI.show);
    show.onclick = () => { slots = step.lines.map((_, k) => k); finish('shown', step.ok[0]); drawn(); };
    const more = n + 1 < steps.length, onward = button(more ? UI.onward : UI.box, 'go');
    onward.onclick = () => {
      enter(n + 1);
      if (!more) return toBox(n);
      paint();
      first('.pieces button').focus({ preventScroll: true });
      if (card.getBoundingClientRect().top < 0) glide(card, 'start'); // a phone: the last step ended lower down
    };
    const alone = button(UI.alone);
    alone.onclick = () => toBox(done - 1);
    const heard = ok ? [state === 'right' ? UI.right : UI.shown, step.done] : bad ? [UI.wrong, bad.places.length
      ? T(`Look again at line ${bad.places.join(' and ')}.`, `${bad.places.join('- va ')}-qatorga yana bir qarang.`) : bad.say] : null;
    if (heard) fill(say, tx(el('strong'), heard[0]), tx(el('span'), heard[1]));
    tx(spoken, heard ? T(`${heard[0].en}. ${heard[1].en}`, `${heard[0].uz}. ${heard[1].uz}`) : T('', ''));
    return [tx(el('h3'), step.title), tx(el('p'), step.text),
      el('div', { className: 'grow' }, el('div', { className: 'win order' }, ...lines), ok ? el('div', {}, say) : el('div', {}, pieces, tx(el('p', { className: 'note' }), UI.tap), say)),
      el('div', { className: 'row' }, ok ? onward : ready, ...(!ok && tries > 1 ? [show] : []), ...(done && (!ok || more) ? [alone] : []))];
  };
  const lastCard = () => [tx(el('h3'), last.title), tx(el('p'), last.text),
    ...(steps[last.like] ? [el('div', { className: 'win' }, el('pre', {}, ...colored(filled(steps[last.like], gaps[last.like]).join('\n'))))] : []), tx(el('p', { className: 'say right' }), last.say)];
  const paint = () => {
    fill(card, tx(el('p', { className: 'goal' }), goal), goals(), ...(at < steps.length ? stepCard() : lastCard()), tx(el('p', { className: 'told' }), UI.told));
    marks();
  };

  toggle.onclick = e => {
    open = !open;
    if (!open) { marks(); return rest(); }
    paint();
    fill(art, card);
    if (!e.detail && first('.pieces button')) first('.pieces button').focus({ preventScroll: true }); // opened with the keyboard: the lines are next
    if (innerWidth < 900) glide(art, 'start');
  };
  back.onclick = () => { put(earlier, own()); field.focus(); };
  // Whatever else fills the right side closes the help.
  new MutationObserver(() => { if (open && !art.contains(card)) { open = false; marks(); } }).observe(art, { childList: true });
  marks();
  fill(begin, toggle, back, spoken);
  begin.hidden = solved;
  return { done: () => { begin.hidden = true; } };
}
