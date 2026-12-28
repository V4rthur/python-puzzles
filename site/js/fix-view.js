// "Let's fix this idea": the concept card shown under a missed question, then similar questions on the same
// idea. Nothing here touches the lesson's answers or scores; only each similar question's result is sent.
import { checkPart } from './checker.js';
import { getReady, showWait } from './loading.js';
import { pointsOf, isFilled } from './core.js';
import { codeBox, colored } from './highlight.js';
import { advice, showStop } from './errors.js';
import { nextTwin, afterTwin, dayOf } from './twins.js';
import { T, el, tx, fill, heading, makeId, indentAfter, CODE_KEYS, typeKey } from './ui.js';

const UI = {
  fix: T("Let's fix this idea", "Keling, bu g'oyani tuzatamiz"), try: T('Try a similar question', "O'xshash savolni sinab ko'ring"),
  another: T('Try another one', "Yana bittasini sinab ko'ring"), back: T('Back to the lesson', 'Darsga qaytish'),
  similar: T('Similar question', "O'xshash savol"), worked: T('Worked example', 'Yechilgan misol'),
  output: T('Output', 'Natija'), code: T('Your code', 'Kodingiz'), check: T('Check', 'Tekshirish'),
  empty: T('Write an answer first', 'Avval javob yozing'), checking: T('Checking…', 'Tekshirilmoqda…'),
  right: T('✓ Correct', "✓ To'g'ri"), wrong: T('✗ Not quite', '✗ Hali emas'), fixed: T('Idea fixed. It comes back tomorrow.', "G'oya tuzatildi. U ertaga qaytadi."),
  stop: T("Let's leave this for now. It's in your gaps list.", "Hozircha shu yerda to'xtaymiz. U bo'shliqlaringiz ro'yxatida."),
  done: T('You have tried all the similar questions for today.', "Bugun barcha o'xshash savollarni sinab ko'rdingiz."),
};

// The card for idea `key`. `ctx`: runner, student, isMe(), send(row), seen() and keep(seen) for the days twins
// were shown, wrongs (Map: idea to wrong similar questions in a row) and back().
export function fixCard(key, concept, ctx) {
  const card = el('div', { className: 'card' });
  const kicker = text => tx(el('p', { className: 'kicker' }), text);
  const line = (text, className = '') => tx(el('p', { className }), text);
  const code = source => el('div', { className: 'win' }, el('div', { className: 'file', textContent: 'main.py' }), el('pre', {}, ...colored(source)));
  const button = (text, press, className = '') => {
    const node = tx(el('button', { type: 'button', className }), text);
    node.onclick = press;
    return node;
  };
  const back = (className = '') => button(UI.back, ctx.back, className);
  const next = () => nextTwin(concept.twins, ctx.seen(), dayOf(new Date()));
  // A new view starts where the pressed button was: bring its top into sight.
  const show = (focus, ...kids) => {
    fill(card, ...kids);
    focus.focus();
    card.scrollIntoView({ block: 'start' });
  };

  const intro = () => {
    const go = next() ? button(UI.try, () => ask(next()), 'go') : null;
    return [kicker(UI.fix), tx(el('h3'), concept.title), line(concept.hook, 'hook'), line(concept.analogy), code(concept.example), line(concept.trap),
      ...(go ? [] : [line(UI.done, 'note')]), el('div', { className: 'row' }, ...(go ? [go] : []), back(go ? '' : 'go'))];
  };

  function ask(twin) {
    if (!twin) return show(card, line(UI.done), el('div', { className: 'row' }, back('go')));
    ctx.keep({ ...ctx.seen(), [twin.id]: dayOf(new Date()) }); // seen once shown, whether or not it is answered
    const predict = twin.type === 'predict';
    if (!predict) getReady(ctx.runner, twin.data[0].before);
    const field = predict ? el('input', { className: 'code', maxLength: 200, autocomplete: 'off' })
      : el('textarea', { className: 'code', rows: twin.start.split('\n').length + 2, maxLength: 5000 });
    field.spellcheck = false;
    for (const a of ['autocapitalize', 'autocorrect']) field.setAttribute(a, 'off');
    field.value = twin.start ?? '';
    const verdict = el('p', { className: 'fb' });
    const stopped = el('div', { className: 'halt' }); // where Python stopped: nothing was judged
    for (const node of [verdict, stopped]) node.setAttribute('role', 'status');
    const check = button(UI.check, async () => {
      if (!ctx.isMe()) return;
      const answer = field.value;
      showStop(stopped, field);
      if (!isFilled(twin, answer)) return void tx(verdict, UI.empty);
      check.disabled = true;
      if (predict) tx(verdict, UI.checking);
      else showWait(verdict, ctx.runner, UI.checking);
      const { results, messages } = await checkPart({ items: [twin] }, { [twin.id]: answer }, ctx.runner, {}, true);
      check.disabled = false;
      if (!card.contains(field) || !ctx.isMe()) return; // left meanwhile
      const { stop } = messages[twin.id];
      if (stop && results[twin.id] === null) {
        verdict.textContent = '';
        if (field.value !== answer) return; // edited meanwhile
        if (document.activeElement === document.body) check.focus({ preventScroll: true }); // it lost the focus while it was off
        return showStop(stopped, field, stop);
      }
      if (results[twin.id] == null) return void tx(verdict, messages[twin.id]); // Python did not load
      const right = results[twin.id] === pointsOf(twin);
      ctx.send({ id: makeId(), group_code: ctx.student.code, name: ctx.student.name, concept: key, item_id: twin.id, source: 'twin',
        correct: right, checked_at: new Date().toISOString() });
      judged(twin, right, messages[twin.id], answer);
    }, 'go');
    field.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (predict) return void check.click();
      const typed = field.value.slice(0, field.selectionStart).split('\n').pop();
      field.setRangeText('\n' + indentAfter(typed), field.selectionStart, field.selectionEnd, 'end');
      field.dispatchEvent(new Event('input'));
    });
    const keys = predict ? [] : [el('div', { className: 'keys' }, ...CODE_KEYS.map(text => {
      const indent = !text.trim();
      const key = el('button', { type: 'button', textContent: indent ? '⇥' : text });
      if (indent) key.setAttribute('aria-label', 'indent / chekinish');
      key.onmousedown = e => e.preventDefault(); // the field keeps the focus, so the phone keyboard stays open
      key.onclick = () => { field.focus(); if (typeKey(field, text)) field.dispatchEvent(new Event('input')); };
      return key;
    }))];
    show(field, kicker(UI.similar), tx(el('h3'), predict ? heading('predict') : twin.prompt), ...(predict ? [code(twin.code)] : []),
      el('label', {}, tx(el('span'), predict ? UI.output : UI.code), predict ? field : codeBox(field)), ...keys, stopped, verdict, el('div', { className: 'row' }, check, back()));
  }

  function judged(twin, right, message, answer) {
    const outcome = afterTwin(right, ctx.wrongs.get(key) ?? 0);
    if (outcome === 'worked') ctx.wrongs.set(key, 1);
    else ctx.wrongs.delete(key);
    // A failed task's message starts with its score, which means nothing here.
    const detail = right ? null : twin.type === 'predict' ? T(`Right answer: ${twin.answer}`, `To'g'ri javob: ${twin.answer}`)
      : T(message.en.split('\n').slice(1).join('\n'), message.uz.split('\n').slice(1).join('\n'));
    const result = el('div', { className: `result ${right ? 'right' : 'wrong'}` }, tx(el('strong', { className: right ? 'ok' : 'no' }), right ? UI.right : UI.wrong),
      ...(detail && detail.en ? [line(detail)] : []), ...(right ? [] : advice(message, answer)), line(twin.why), ...(outcome === 'fixed' ? [line(UI.fixed, 'ok')] : []), ...(outcome === 'stop' ? [line(UI.stop)] : []));
    result.setAttribute('role', 'status');
    if (outcome !== 'worked') {
      const done = back('go');
      return show(done, result, el('div', { className: 'row' }, done));
    }
    const go = button(UI.another, () => ask(next()), 'go');
    show(go, result, kicker(UI.worked), code(concept.worked.code), el('ol', {}, ...concept.worked.steps.map(s => tx(el('li'), s))),
      el('div', { className: 'row' }, go, back()));
  }

  fill(card, ...intro());
  card.tabIndex = -1;
  return card;
}
