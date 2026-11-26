// What a share page holds and what it counts: counters in a tray shared onto plates, and on a halve page the small
// plates under plates 1 and 2. The build and the browser both use this file, so a page's text and its live values
// agree.

// The counters lie in a tray, or are the pieces of a chocolate bar in its wrapper.
export const SHARE_LOOKS = ['tray', 'chocolate'];
export const COUNTERS = [2, 20]; // The counters a page holds, at least and at most.
export const PLATES = [2, 4]; // The plates a page can set out.
export const BARS = [8, 12]; // The pieces a chocolate bar can have.
export const SMALL = ['plate-1a', 'plate-1b', 'plate-2a', 'plate-2b']; // The small plates of a halve page.

const range = n => Array.from({ length: n }, (_, i) => i);
export const plateIds = k => range(k).map(j => `plate-${j + 1}`);
// parentOf gives the plate a small plate stands under, and smallOf the two small plates under a plate.
export const parentOf = id => id.slice(0, -1);
export const smallOf = id => [`${id}a`, `${id}b`];

// opening gives the counters as the page opens. lists holds the counters of each place by number: every counter in
// the tray, apart from those on lists a page's on sets on the plates, which take the last numbers. n is the counters
// of the set and k the plates, the page's numbers or its controls' values. halved says the small plates are out.
export function opening(spec, n = spec.n, k = spec.plates) {
  const on = spec.on ?? [], laid = on.reduce((a, b) => a + b, 0), lists = { tray: range(n - laid) };
  let next = n - laid;
  plateIds(k).forEach((id, j) => { lists[id] = range(on[j] ?? 0).map(() => next++); });
  return { n, k, halved: false, lists };
}

const sizes = (s, ids) => ids.map(id => s.lists[id].length);
// level says every place of ids holds the same number of counters.
export const level = (s, ids) => sizes(s, ids).every(v => v === s.lists[ids[0]].length);
// turnOf gives the place of ids a counter given out goes to: the one with the fewest counters, the leftmost of those
// that tie. From empty plates this is the next plate in turn.
export const turnOf = (s, ids) => ids[sizes(s, ids).reduce((best, v, i, all) => v < all[best] ? i : best, 0)];
// stuck says the tray holds too few counters to give one more to every plate, while every plate holds the same
// number. A tap then leaves the counter in the tray.
export const stuck = s => s.lists.tray.length > 0 && s.lists.tray.length < s.k && level(s, plateIds(s.k));
// The places a share is judged on: the small plates once they are out, and the plates before.
export const sharedOnto = s => s.halved ? SMALL : plateIds(s.k);
// shared says the set is shared into equal parts: every counter lies on the places it is judged on, and each of them
// holds the same number.
export const shared = s => sharedOnto(s).reduce((a, id) => a + s.lists[id].length, 0) === s.n && level(s, sharedOnto(s));

// placeOf gives the place counter i lies in.
export const placeOf = (s, i) => Object.keys(s.lists).find(id => s.lists[id].includes(i));
// move takes counter i from where it lies to the place to. A counter that comes back to the tray takes its own place
// there again.
export function move(s, i, to) {
  const lists = Object.fromEntries(Object.entries(s.lists).map(([id, l]) => [id, l.filter(c => c !== i)]));
  lists[to] = to === 'tray' ? [...lists.tray, i].sort((a, b) => a - b) : [...lists[to], i];
  return { ...s, lists };
}
// tap moves counter i after a tap on it, and gives null when it stays. A counter of the tray goes to the plate whose
// turn it is. A counter on plate 1 or 2 goes down to the small plate under it whose turn it is once the small plates
// are out, and back to the tray before. A counter on a small plate goes back up.
export function tap(s, i) {
  const from = placeOf(s, i);
  if (from === 'tray') return stuck(s) ? null : move(s, i, turnOf(s, plateIds(s.k)));
  if (SMALL.includes(from)) return move(s, i, parentOf(from));
  if (s.halved && smallOf(from).every(id => id in s.lists)) return move(s, i, turnOf(s, smallOf(from)));
  return move(s, i, 'tray');
}
// halve sets out the two small plates under plates 1 and 2, and unhalve takes them away and sends their counters up.
export const halve = s => ({ ...s, halved: true, lists: { ...s.lists, ...Object.fromEntries(SMALL.map(id => [id, []])) } });
export function unhalve(s) {
  const lists = { ...s.lists };
  for (const id of SMALL) { lists[parentOf(id)] = [...lists[parentOf(id)], ...lists[id]]; delete lists[id]; }
  return { ...s, halved: false, lists };
}

// counts gives every value a page can show. A value is null while it reads a dash: a small plate before the small
// plates are out, same while every place it compares is empty, and over while sharing goes on or the small plates
// are out.
export function counts(spec, s) {
  const out = { tray: s.lists.tray.length, whole: s.n }, onto = sharedOnto(s);
  for (const id of [...plateIds(spec.platesCtl ? PLATES[1] : spec.plates), ...(spec.halve ? SMALL : [])]) out[id] = s.lists[id]?.length ?? null;
  out.same = onto.every(id => !s.lists[id].length) ? null : level(s, onto) ? 'same' : 'different';
  out.over = !s.halved && s.lists.tray.length < s.k && level(s, onto) ? s.lists.tray.length : null;
  return out;
}

// lineOf gives the written line of the share, such as 1/2 of 8 = 4 or 1/4 of 20 = 5 once the small plates are out,
// which stays open until the set is shared.
export const lineOf = (spec, s) => ({ part: { n: 1, d: s.halved ? 4 : s.k }, of: s.n, open: !shared(s) });

// pairsOf gives the pairs a pair page joins by lines: the first counter of plate 1 with the first of plate 2, and on.
export const pairsOf = (spec, s) => spec.pair === 'auto' ? range(Math.min(s.lists['plate-1'].length, s.lists['plate-2'].length)) : [];

// The measures a page can read out and link in its text. A page with the segment "Plates" offers every plate it can
// set out. A challenge offers none.
export function measuresOf(spec) {
  if (spec.challenge) return [];
  return [...plateIds(spec.platesCtl ? PLATES[1] : spec.plates), ...(spec.halve ? SMALL : []), 'tray', 'whole', 'same', 'over', ...(spec.written ? ['written', 'reading'] : [])];
}
// The strings of the words that same reads.
export const sameKey = v => `share-hold-${v}`;
