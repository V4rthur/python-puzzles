// Plays a recorded run (site/learn/runs-*.js) at the speed of the approved mockup: the panel opens,
// the arrow steps down the code, then a pause before the end. False, with nothing more shown, once alive() is false.
// A run that would not end plays only its first SHOWN steps before it says so.
const SHOWN = 12;
export async function playRun(run, show, wait, alive) {
  let line = null, out = '';
  await wait(550);
  if (!alive()) return false;
  for (const [at, printed] of run.error === 'TooLong' ? run.steps.slice(0, SHOWN) : run.steps) {
    line = at;
    out += printed;
    show({ line, out });
    await wait(450);
    if (!alive()) return false;
  }
  await wait(450);
  if (!alive()) return false;
  show({ line, out, error: run.error });
  return true;
}
