import { T, el, fill, tx } from './ui.js';

// Python comes over the net (5 MB, and pandas 9 MB more) and needs seconds to start, so it starts while the student still reads.
export const importsOf = program => (program.match(/^(import|from) .+$/gm) || []).join('\n');

// Starts Python with the libraries `program` imports. A failure stays silent: Run and Check try again, and say so.
export function getReady(runner, program) {
  if (navigator.connection && navigator.connection.saveData) return;
  runner.run(importsOf(program)).catch(() => {});
}

const MB = bytes => (bytes / 1e6).toFixed(1);
// What to show while a program waits: the download and how much of it is here, then the start, then `text`.
export function waitOf(load, text) {
  if (!load || load.ready) return { text };
  const { what, got, all } = load;
  if (got >= all) return { text: T(`Starting ${what}…`, `${what} ishga tushmoqda…`) };
  return { text: T(`Downloading ${what}…`, `${what} yuklab olinmoqda…`), share: got / all, count: T(`${MB(got)} of ${MB(all)} MB`, `${MB(all)} MB dan ${MB(got)} MB`) };
}

// Keeps `node` telling how far Python is, until something else is written there.
export function showWait(node, runner, text) {
  const line = el('span'), done = el('i'), count = el('small'), bar = el('span', { className: 'arrives' }, el('b', {}, done), count);
  bar.setAttribute('aria-hidden', 'true'); // the words are read out once, not every step of the numbers
  fill(node, line, bar);
  let said;
  const paint = () => {
    const now = waitOf(runner.load, text);
    if (now.text.en !== said) tx(line, now.text);
    said = now.text.en;
    bar.hidden = !now.count;
    if (!now.count) return;
    done.style.width = `${Math.round(now.share * 100)}%`;
    tx(count, now.count);
  };
  runner.onload = paint;
  paint();
}
