// Rules for the concept card and its similar questions ("twins"): no DOM, network or storage here.

// The idea to explain after a miss: the failed test's, otherwise the question's first.
export const ideaFor = (item, message) => message?.idea ?? item.concepts?.[0] ?? null;

// The local calendar day, so "tomorrow" is the next date where the student is.
export const dayOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// `seen`: twin id to the day it was last shown, as saved in the browser. The first never seen, else the one seen
// longest ago; null when every one was already shown today.
export function nextTwin(twins = [], seen, day) {
  const when = twin => typeof seen?.[twin.id] === 'string' ? seen[twin.id] : '';
  return twins.filter(t => when(t) !== day).sort((a, b) => when(a).localeCompare(when(b)))[0] ?? null;
}

// `wrongs`: wrong similar questions in a row before this one. Two in a row end the round.
export const afterTwin = (right, wrongs) => right ? 'fixed' : wrongs === 0 ? 'worked' : 'stop';
