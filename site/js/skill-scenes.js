// Eight short programs, one for each skill (skills.js), and the hills that rise while they run. No page here: turn.js draws, skills-page.js shows.
// `code` and `ask`; `out`: when each line of output comes, `end`: when all has been said (times in ms).
// `line(t)`: the running line. `items` and `item(t)`: the lines of code that hold the values, and which value is in hand (-1: none).
// `hills(t)`, on a plan of 800 by 620: { x, z, r (foot), h (height, below 0 a hole), cuts (heights where one band ends and the next begins),
// hole (room for the number, seen from above), hot (how lit), faint (how far gone), rough (how untidy), show, hollow }.
// `at`: the places. `lines`: how many lines in a band. `tall`: the highest hill. `hoop`: a ring in the air at that height.
// `words(t)`: { place, big (a value), name (a word in both languages, or a value), on (false: faint), size: seen from the side and from above }.
import { T } from './ui.js';

const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k;
// From 0 to 1 between two moments, slow at both ends.
const seg = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; };
// The last value whose moment has come.
const step = (t, times) => times.reduce((v, [from, next]) => t >= from ? next : v, 0);
const put = (at, hills) => hills.map((h, i) => ({ x: at[i][0], z: at[i][1], ...h }));
const upTo = (n, unit) => Array.from({ length: Math.max(0, Math.ceil(n) - 1) }, (_, k) => (k + 1) * unit); // where the bands of a counted hill meet
const LAST = 145; // a loop looks once more whether anything is left, before the line after it runs
const FIVE = [[90, 220], [260, 400], [410, 180], [570, 400], [710, 190]];

// One hill made of three comes apart.
function cut() {
  const at = [[130, 200], [335, 480], [585, 275]], from = [[112, 92], [72, 120], [165, 60]], to = [[100, 90], [86, 62], [165, 170]]; // foot and height
  const parts = [['ali', T('name', 'ism')], ['20', T('age', 'yosh')], ['buxoro', T('city', 'shahar')]];
  return { ask: T('Which city is in this line?', "Bu qatorda qaysi shahar bor?"),
    code: 'line = "ali,20,buxoro"\nname, age, city = line.split(",")\nprint(city)', out: [[2750, 'buxoro']], end: 3200,
    line: t => step(t, [[0, 0], [650, 1], [2400, 2]]), items: [], item: () => -1,
    tall: 170, lines: 20, at: [...at, [400, 290]],
    hills: t => at.map(([x, z], i) => {
      const go = seg(t, 900, 1950), end = seg(t, 2400, 2800);
      return { x: mix(400, x, go), z: mix(290, z, go), r: mix(from[i][0], to[i][0], go), h: mix(from[i][1], to[i][1], go), hole: mix(4, [38, 34, 56][i], go), hot: i === 2 ? end : 0, faint: i < 2 ? .6 * end : 0 };
    }),
    words: t => [{ place: 3, big: '', name: t < 1000 ? '"ali,20,buxoro"' : '', size: [30, 30] },
      ...parts.map(([word, name], i) => ({ place: i, big: t > 1850 ? word : '', name: t > 1850 ? name : '', on: i === 2 || t < 2450, size: [[38, 38, 46][i], [26, 26, 29][i]] }))] };
}

// Three untidy ones become the same.
function clean() {
  const at = [[140, 190], [400, 420], [660, 190]], raw = ['" ALI"', '"Ali "', '"aLi"'], hit = i => 750 + i * 1000;
  return { ask: T('Are these three the same person?', 'Bu uchtasi bitta odammi?'),
    code: `for name in [${raw.join(', ')}]:\n    print(name.strip().lower())`, out: raw.map((_, i) => [hit(i) + 750, 'ali']), end: 3750,
    line: t => t < 600 || ((t - 600) % 1000 < 200 && t < 3000) ? 0 : 1, items: [0], item: t => t < 400 ? -1 : Math.min(2, Math.floor(Math.max(0, t - 600) / 1000)),
    tall: 130, lines: 20, at,
    hills: t => put(at, [130, 92, 112].map((h, i) => { const go = seg(t, hit(i) - 50, hit(i) + 760); return { r: mix([124, 108, 116][i], 114, go), h: mix(h, 110, go), hole: 50, rough: 1 - go, hot: seg(t, hit(i) + 300, hit(i) + 760) }; })),
    words: t => raw.map((word, i) => { const over = t > hit(i) + 420; return { place: i, big: over ? 'ali' : word, name: '', size: over ? [44, 34] : [30, 24] }; }) };
}

// A ring hangs at 50. Only what reaches through it gets on.
function keep() {
  const list = [12, 60, 35, 80, 20], S = i => 600 + i * 640, yes = n => n > 50;
  return { ask: T('Which prices are over 50?', 'Qaysi narxlar 50 dan katta?'),
    code: `for price in [${list.join(', ')}]:\n    if price > 50:\n        print(price)`, out: list.map((n, i) => [S(i) + 420, n]).filter(([, n]) => yes(n)).map(([t, n]) => [t, String(n)]), end: 4100,
    line(t) { const s = t - 600, i = Math.floor(s / 640), r = s % 640; return s < 0 || (i < 5 && r < 140) ? 0 : i > 4 || r < 340 || !yes(list[i]) ? 1 : 2; },
    items: [0], item: t => t < 600 ? -1 : Math.min(4, Math.floor((t - 600) / 640)),
    tall: 160, lines: 14, at: FIVE, hoop: { r: 82, h: 100, text: '50' },
    hills: t => put(FIVE, list.map((n, i) => { const go = seg(t, S(i) + 160, S(i) + 460); return { r: 40 + n * .85, h: n * 2, hole: 22, hot: yes(n) ? go : 0, faint: yes(n) ? 0 : go }; })),
    words: t => list.map((n, i) => ({ place: i, big: String(n), name: '', on: yes(n) || t < S(i) + 340, size: [yes(n) && t > S(i) + 340 ? 52 : 34, 25] })) };
}

// Three go into one, one band each.
function add() {
  const list = [5, 8, 2], from = [[140, 100], [140, 334], [140, 528]], TOTAL = [524, 310], S = i => 760 + i * 980;
  return { ask: T('How much is it altogether?', "Hammasi bo'lib qancha?"),
    code: `total = 0\nfor price in [${list.join(', ')}]:\n    total += price\nprint(total)`, out: [[3700, '15']], end: 4000,
    line(t) { const s = t - 600; return s < 0 ? 0 : s >= 3 * 980 + LAST ? 3 : s % 980 < 220 ? 1 : 2; }, items: [1], item: t => t < 600 || t > 3540 ? -1 : Math.floor((t - 600) / 980),
    tall: 210, lines: 20, at: [...from, TOTAL],
    hills(t) {
      const go = list.map((_, i) => seg(t, S(i), S(i) + 720)), sum = list.reduce((a, n, i) => a + n * seg(t, S(i) + 330, S(i) + 760), 0);
      return [...list.map((n, i) => ({ x: mix(from[i][0], TOTAL[0], go[i]), z: mix(from[i][1], TOTAL[1], go[i]), r: 30 + n * 11, h: n * 14, hole: mix(24, 4, go[i]), hot: go[i], show: 1 - seg(t, S(i) + 420, S(i) + 700) })),
        { x: TOTAL[0], z: TOTAL[1], r: 48 + sum * 9.8, h: sum * 14, cuts: [5, 13].map(n => n * 14), hole: 36, hot: 1, show: Math.min(1, sum) }];
    },
    words: t => [...list.map((n, i) => ({ place: i, big: t < S(i) + 60 ? String(n) : '', name: '', size: [44, 28] })),
      { place: 3, big: String(list.reduce((a, n, i) => a + (t > S(i) + 640 ? n : 0), 0)), name: T('total', "yig'indi"), on: t > S(0), size: [84, 62] }] };
}

// Every order makes its own one a band higher.
function count() {
  const at = [[190, 330], [480, 152], [672, 474]], list = ['tea', 'cola', 'tea', 'milk', 'tea', 'cola'], names = ['tea', 'cola', 'milk'], S = i => 650 + i * 640;
  const quoted = list.map(w => `"${w}"`);
  return { ask: T('How many of each drink?', 'Har bir ichimlikdan nechta?'),
    code: `orders = [${quoted.slice(0, 3).join(', ')},\n          ${quoted.slice(3).join(', ')}]\ncount = {}\nfor drink in orders:\n    count[drink] = count.get(drink, 0) + 1\nprint(count)`,
    out: [[4650, "{'tea': 3, 'cola': 2, 'milk': 1}"]], end: 5000,
    line(t) { const s = t - 650; return s < 0 ? 2 : s >= 6 * 640 + LAST ? 5 : s % 640 < 170 ? 3 : 4; }, items: [0, 1], item: t => t < 650 || t >= 4490 ? -1 : Math.floor((t - 650) / 640),
    tall: 270, lines: 22, at,
    hills: t => put(at, names.map(w => { const n = list.reduce((a, o, i) => a + (o === w ? seg(t, S(i) + 100, S(i) + 580) : 0), 0); return { r: 95 + 27.5 * n, h: n * 90, cuts: upTo(n, 90), hole: 32, hot: 1, show: Math.min(1, n * 2) }; })),
    words: t => names.map((w, k) => { const n = list.filter((o, i) => o === w && t > S(i) + 420).length; return { place: k, big: n ? String(n) : '', name: n ? w : '', size: [72, 62] }; }) };
}

// The light stays with the best one so far.
function best() {
  const list = [3, 5, 2, 6, 4], S = i => 650 + i * 720, wins = [0, 1, 3], next = { 0: 1, 1: 3 }, moves = (t, i) => seg(t, S(i) + 300, S(i) + 690);
  const lit = (t, i) => wins.includes(i) ? moves(t, i) * (i in next ? 1 - moves(t, next[i]) : 1) : 0, looked = (t, i) => seg(t, S(i) - 60, S(i) + 140) * (1 - seg(t, S(i) + 480, S(i) + 700));
  return { ask: T('What is the best score?', 'Eng yaxshi natija qaysi?'),
    code: `best = 0\nfor score in [${list.join(', ')}]:\n    if score > best:\n        best = score\nprint(best)`, out: [[4450, '6']], end: 4750,
    line(t) { const s = t - 650, i = Math.floor(s / 720), r = s % 720; return s < 0 ? 0 : s >= 5 * 720 + LAST ? 4 : r < 150 ? 1 : r < 330 || !wins.includes(i) ? 2 : 3; }, items: [1], item: t => t < 650 || t >= 4250 ? -1 : Math.floor((t - 650) / 720),
    tall: 174, lines: 8, at: FIVE,
    hills: t => put(FIVE, list.map((n, i) => ({ r: 34 + 12 * n, h: n * 29, cuts: upTo(n, 29), hole: 20, hot: Math.max(lit(t, i), .4 * looked(t, i)), faint: t > S(i) + 300 ? .75 * (1 - lit(t, i)) * seg(t, S(i) + 400, S(i) + 700) : 0 }))),
    words: t => list.map((n, i) => ({ place: i, big: String(n), name: lit(t, i) > .5 ? T('best', 'eng yaxshi') : '', on: lit(t, i) > .3 || t < S(i) + 560, size: [lit(t, i) > .5 ? 60 : 36, 30] })) };
}

// Straight to the one with that name.
function look() {
  const at = [[150, 200], [410, 400], [672, 190]], menu = [['tea', 5], ['cola', 8], ['milk', 6]];
  return { ask: T('What does a cola cost?', 'Kola qancha turadi?'),
    code: `menu = {${menu.map(([w, n]) => `"${w}": ${n}`).join(', ')}}\nprice = menu["cola"]\nprint(price)`, out: [[2500, '8']], end: 2900,
    line: t => step(t, [[0, 0], [700, 1], [2300, 2]]), items: [], item: () => -1,
    tall: 176, lines: 9, at,
    hills: t => put(at, menu.map(([, n], i) => ({ r: 40 + 13 * n, h: n * 22, cuts: upTo(n, 22), hole: 32, hot: i === 1 ? seg(t, 850, 1500) : 0, faint: i === 1 ? 0 : .8 * seg(t, 850, 1500) }))),
    words: t => menu.map(([w, n], i) => ({ place: i, big: String(n), name: w, on: i === 1 || t < 1100, size: [i === 1 && t > 1300 ? 76 : 40, i === 1 && t > 1300 ? 56 : 38] })) };
}

// Nothing is there, only a hole. The program goes on.
function survive() {
  const at = [[115, 180], [305, 420], [495, 180], [685, 420]], list = ['20', '', '19', '21'], land = [1000, 0, 2650, 3550];
  return { ask: T('One age is missing. What now?', 'Bitta yosh yozilmagan. Endi nima qilamiz?'),
    code: `for age in [${list.map(w => `"${w}"`).join(', ')}]:\n    if age == "":\n        continue\n    print(int(age))`, out: [0, 2, 3].map(i => [land[i] + 50, list[i]]), end: 4000,
    line: t => step(t, [[0, 0], [700, 1], [1000, 3], [1450, 0], [1650, 1], [1900, 2], [2250, 0], [2450, 1], [2650, 3], [3150, 0], [3350, 1], [3550, 3]]),
    items: [0], item: t => step(t, [[0, -1], [400, 0], [1450, 1], [2250, 2], [3150, 3]]),
    tall: 126, lines: 22, at,
    hills: t => put(at, list.map((w, i) => w ? { r: 104, h: w * 6, hole: 40, hot: seg(t, land[i] - 420, land[i]) } : { r: 92, h: -70, hollow: true, hot: seg(t, 1450, 1700) * (1 - seg(t, 1950, 2250)) })),
    words: t => list.map((w, i) => ({ place: i, big: w || '""', name: '', on: i !== 1 || t < 2000, size: [i !== 1 && t > land[i] - 100 ? 50 : 36, 34] })) };
}

export const SCENES = { cut: cut(), clean: clean(), keep: keep(), add: add(), count: count(), best: best(), look: look(), survive: survive() };
