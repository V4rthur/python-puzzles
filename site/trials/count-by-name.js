// The tasks and small rules of the trial page try-count.html. Design: docs/superpowers/specs/2026-12-23-count-by-name-design.md
import { T } from '../js/ui.js';

const S = s => T(s, s);
export const STAGES = [T('Spot it', 'Aniqlang'), T('Build it', "Yig'ing"), T('Do it alone', "O'zingiz bajaring")];

const SIZES = 'sizes = ["M", "L", "M", "S", "M"]', LATE = 'late = ["Ali", "Vali", "Ali", "Ali"]';
const LOOKS = [T('One number', 'Bitta son'), T('A number for each name', 'Har bir nom uchun son'), T('One name', 'Bitta nom')];
const LATE_LISTS = [
  { before: LATE, expect: 'E = {"Ali": 3, "Vali": 1}' },
  { before: 'late = ["Dilnoza"]', expect: 'E = {"Dilnoza": 1}' },
  { before: 'late = ["Sardor", "Vali", "Sardor", "Vali"]', expect: 'E = {"Sardor": 2, "Vali": 2}' }];
const LATE_TESTS = [{ code: 'assert count == E', msg: T("count is not right yet. For the list above it should be {'Ali': 3, 'Vali': 1}. The program is tried on other lists too.",
  "count hali to'g'ri emas. Yuqoridagi ro'yxat uchun u {'Ali': 3, 'Vali': 1} bo'lishi kerak. Dastur boshqa ro'yxatlarda ham sinab ko'riladi.") }];

// \0 is a gap to type into: `gaps` lists the texts that are right, the model one first.
export const SCREENS = [
  { stage: -1, kind: 'start', title: T('Count by name', "Nomi bo'yicha sanang"),
    level: T('For students who have finished loops (lesson 6).', 'Sikllarni (6-dars) tugatganlar uchun.'),
    text: T('How many of each? Shops, schools and apps ask this every day.\n\nAt the end you will do it alone, in an empty box. First come eight short steps that get you ready. Mistakes are fine: you can try again.',
      "Har biridan nechta? Do'konlar, maktablar va ilovalar buni har kuni so'raydi.\n\nOxirida buni bo'sh oynada o'zingiz bajarasiz. Undan oldin sizni tayyorlaydigan sakkizta qisqa qadam bor. Xato qilish mumkin: qayta urinib ko'rasiz.") },

  { stage: 0, kind: 'tap', title: T('How many of each size did we sell?', "Har bir o'lchamdan nechta sotdik?"), code: SIZES, choices: LOOKS, answer: 1,
    why: T('The sign is the word "each": every size gets its own number. M → 3, L → 1, S → 1. This is called Count by name.',
      "Belgisi \"har bir\" so'zi: har bir o'lcham o'z soniga ega bo'ladi. M → 3, L → 1, S → 1. Bu usul \"Nomi bo'yicha sanang\" deb ataladi."),
    miss: { 0: T('One number, 5, says how many shirts there are. It does not say how many of them are M.', "Bitta son, ya'ni 5, jami nechta futbolka borligini aytadi. Ulardan nechtasi M ekanini aytmaydi."),
      2: T('One name is one winner. Here every size needs its own number.', "Bitta nom bitta g'olib degani. Bu yerda esa har bir o'lchamga o'z soni kerak.") } },
  { stage: 0, kind: 'tap', title: T('How many shirts did we sell altogether?', 'Jami nechta futbolka sotdik?'), code: SIZES, choices: LOOKS, answer: 0,
    why: T('One number for everything: 5. So "how many" alone is not the sign of Count by name. Look for the word "each".',
      "Hammasi uchun bitta son: 5. Demak, \"nechta\" so'zining o'zi hali belgi emas. \"Har bir\" so'zini qidiring."),
    miss: { 1: T('That gives M → 3, L → 1, S → 1. This question does not ask about the sizes.', "Bu M → 3, L → 1, S → 1 ni beradi. Bu savol esa o'lchamlar haqida emas."),
      2: T('The question asks for a number, not for a size.', "Savolda o'lcham emas, son so'ralyapti.") } },
  { stage: 0, kind: 'tap', title: T('How many times was each student late?', 'Har bir talaba necha marta kechikdi?'), code: LATE, choices: LOOKS, answer: 1,
    why: T('A new story, the same sign: "each". Ali → 3, Vali → 1. Count by name again.', "Yangi hikoya, lekin belgisi o'sha: \"har bir\". Ali → 3, Vali → 1. Yana nomi bo'yicha sanaymiz."),
    miss: { 0: T('One number, 4, mixes Ali and Vali together.', "Bitta son, ya'ni 4, Ali bilan Valini aralashtirib yuboradi."),
      2: T('One name would only say who was late most often.', "Bitta nom faqat kim eng ko'p kechikkanini aytadi.") } },
  { stage: 0, kind: 'tap', title: T('Which size sold the most?', "Qaysi o'lcham eng ko'p sotildi?"), code: SIZES, choices: LOOKS, answer: 2,
    why: T('One name: M. To find it, you first count by name and then look for the biggest number.', "Bitta nom: M. Uni topish uchun avval nomi bo'yicha sanaysiz, keyin eng katta sonni qidirasiz."),
    miss: { 0: T('A number says how many. The question is which size.', "Son nechtaligini aytadi. Savol esa qaysi o'lcham haqida."),
      1: T('You need these numbers on the way. But the answer itself is only one size.', "Bu sonlar yo'l-yo'lakay kerak bo'ladi. Lekin javobning o'zi faqat bitta o'lcham.") } },

  { stage: 1, kind: 'tap', title: T('What is printed?', 'Ekranga nima chiqadi?'), code: 'count = {"M": 2}\nfor size in ["M", "L"]:\n    count[size] = count.get(size, 0) + 1\nprint(count)', output: true,
    choices: [S("{'M': 3, 'L': 1}"), S("{'M': 1, 'L': 1}"), S("KeyError: 'L'")], answer: 0,
    why: T('M already has 2, so get gives 2. L has no number yet, so get gives 0. The same line works for an old name and for a new one.',
      "M da allaqachon 2 bor, shuning uchun get 2 ni beradi. L da hali son yo'q, shuning uchun get 0 ni beradi. Bitta qator eski nom uchun ham, yangi nom uchun ham ishlaydi."),
    miss: { 1: T('M already had 2. get(size, 0) gives 0 only when the name is not there yet.', "M da allaqachon 2 bor edi. get(size, 0) faqat nom hali yo'q bo'lsa 0 beradi."),
      2: T('count["L"] alone would stop with this error. get gives 0 instead.', "count[\"L\"] ning o'zi shu xato bilan to'xtardi. get esa 0 beradi.") } },

  { stage: 1, kind: 'build', title: T('Put the lines in order and fill the gaps.', "Qatorlarni tartibga soling va bo'sh joylarni to'ldiring."),
    text: T('The sizes were typed by hand, so "m" and "M" are the same size. Make count: how many of each size, written in capital letters.',
      "O'lchamlar qo'lda yozilgan, shuning uchun \"m\" va \"M\" bitta o'lcham. count ni tuzing: har bir o'lchamdan nechta, bosh harflar bilan."),
    lines: ['count = \0', 'for size in sizes:', '    name = size.\0()', '    count[name] = count.get(name, \0) + 1'],
    gaps: { 0: ['{}', 'dict()'], 2: ['upper'], 3: ['0'] }, shuffle: [3, 1, 0, 2], accept: [[0, 1, 2, 3]],
    solution: 'count = {}\nfor size in sizes:\n    name = size.upper()\n    count[name] = count.get(name, 0) + 1',
    hints: [{ text: T('Prepare first, then repeat. The two shifted lines happen again for every size.', "Avval tayyorlang, keyin takrorlang. Ichkariga surilgan ikki qator har bir o'lcham uchun qaytariladi.") },
      { text: T('The gaps are: an empty dictionary, the tool that makes letters capital, and the number a new name starts from.', "Bo'sh joylar: bo'sh lug'at, harflarni katta qiladigan vosita va yangi nom boshlanadigan son.") }],
    why: T('This is the whole counter: an empty dictionary, a loop, a clean name, and one more for that name.', "Mana butun sanagich: bo'sh lug'at, sikl, toza nom va shu nomga yana bitta."),
    data: [{ before: 'sizes = ["M", "l", "m", "S", "M"]', expect: 'E = {"M": 3, "L": 1, "S": 1}' },
      { before: 'sizes = ["xl"]', expect: 'E = {"XL": 1}' },
      { before: 'sizes = ["s", "S", "L", "s"]', expect: 'E = {"S": 3, "L": 1}' }],
    tests: [{ code: 'assert count == E', msg: T('The program runs, but count is not right yet. The names must be in capital letters, and a new name starts from 0.',
      "Dastur ishlaydi, lekin count hali to'g'ri emas. Nomlar bosh harflar bilan bo'lishi kerak, yangi nom esa 0 dan boshlanadi.") }] },

  { stage: 1, kind: 'write', title: T('Repair it: Python stops.', "Tuzating: Python to'xtab qoladi."),
    text: T('A teacher writes down a name each time a student comes late. This program should count how many times each student was late, but Python stops with an error.\n\nPress Run to see it. Then repair the program.',
      "O'qituvchi har safar kechikkan talabaning ismini yozib qo'yadi. Bu dastur har bir talaba necha marta kechikkanini sanashi kerak, lekin Python xato bilan to'xtaydi.\n\nXatoni ko'rish uchun Ishga tushirish tugmasini bosing. Keyin dasturni tuzating."),
    start: 'count = {}\nfor name in late:\n    count[name] = count[name] + 1\nprint(count)',
    solution: 'count = {}\nfor name in late:\n    count[name] = count.get(name, 0) + 1\nprint(count)',
    hints: [{ text: T('When the name Ali comes for the first time, it has no number yet. What number should a new name start from?', "Ali ismi birinchi marta kelganda, uning hali soni yo'q. Yangi nom qaysi sondan boshlanishi kerak?") },
      { text: T('count.get(name, 0) gives the number of the name, or 0 when the name is new.', "count.get(name, 0) nomning sonini beradi, nom yangi bo'lsa, 0 beradi.") }],
    why: T('A new name needs a number to start from. That was missing.', "Yangi nomga boshlang'ich son kerak. Dasturda shu yetishmayotgan edi."),
    data: LATE_LISTS, tests: LATE_TESTS },
  { stage: 1, kind: 'write', title: T('Repair it: Python runs, but the answer is wrong.', "Tuzating: Python ishlaydi, lekin javob noto'g'ri."),
    text: T('A friend repaired the same program like this. Now Python does not stop, but it says that everyone was late once.\n\nPress Run to see it. Then repair the program.',
      "Do'stingiz o'sha dasturni mana bunday tuzatdi. Endi Python to'xtamaydi, lekin hamma bir martadan kechikkan deb chiqaradi.\n\nBuni ko'rish uchun Ishga tushirish tugmasini bosing. Keyin dasturni tuzating."),
    start: 'count = {}\nfor name in late:\n    count[name] = 0\n    count[name] = count[name] + 1\nprint(count)',
    solution: 'count = {}\nfor name in late:\n    if name not in count:\n        count[name] = 0\n    count[name] = count[name] + 1\nprint(count)',
    hints: [{ text: T('Follow the name Ali by hand, line by line. What happens to its number when it comes for the second time?', "Ali ismini qo'lda, qatorma-qator kuzating. U ikkinchi marta kelganda, uning soni nima bo'ladi?") },
      { text: T('count[name] = 0 runs every time a name comes. It should happen only when the name is new.', "count[name] = 0 nom har safar kelganda ishlaydi. U faqat nom yangi bo'lganda ishlashi kerak.") }],
    why: T('A name starts from 0 only the first time. After that its number must stay.', "Nom faqat birinchi marta 0 dan boshlanadi. Keyin uning soni saqlanib qolishi kerak."),
    data: LATE_LISTS, tests: LATE_TESTS },

  { stage: 2, kind: 'alone', title: T('The football club', 'Futbol klubi'),
    text: T('Each pair is one payment: the name first, then the money. One payment is one month. The names were typed by hand, so "Ali" and "ALI" are the same person. A loop takes the pairs one by one, as in any list.\n\nMake months: how many months has each student paid? Write the names in small letters, without spaces at the ends.',
      "Har bir juftlik bitta to'lov: avval ism, keyin pul. Bitta to'lov bitta oy uchun. Ismlar qo'lda yozilgan, shuning uchun \"Ali\" va \"ALI\" bitta odam. Sikl juftliklarni har qanday ro'yxatdagidek birma-bir oladi.\n\nmonths ni tuzing: har bir talaba necha oy uchun to'lagan? Ismlarni kichik harflar bilan, chetlarida bo'sh joysiz yozing."),
    start: '', solution: 'months = {}\nfor payment in payments:\n    name = payment[0].strip().lower()\n    months[name] = months.get(name, 0) + 1',
    hints: [{ text: T('What will the answer look like? A number for each name.', "Javob qanday ko'rinishda bo'ladi? Har bir nom uchun son.") },
      { text: T('payment[0] is the name. Clean it before you count.', 'payment[0] bu ism. Sanashdan oldin uni tozalang.') },
      { text: T('A smaller step. Start with these lines: clean the name, then add the line that counts.', "Kichikroq qadam. Shu qatorlardan boshlang: ismni tozalang, keyin sanaydigan qatorni qo'shing."),
        code: 'months = {}\nfor payment in payments:\n    name = payment[0]' }],
    why: T('You counted by name in a new story.', "Yangi hikoyada nomi bo'yicha sanadingiz."),
    data: [{ before: 'payments = [("Ali", 50000),\n            ("vali ", 50000),\n            ("ALI", 50000),\n            ("Dilnoza", 50000)]', expect: 'E = {"ali": 2, "vali": 1, "dilnoza": 1}' },
      { before: 'payments = [("Sardor", 40000), ("sardor", 60000), (" Vali", 50000), ("SARDOR ", 50000)]', expect: 'E = {"sardor": 3, "vali": 1}' },
      { before: 'payments = [("Dilnoza", 50000)]', expect: 'E = {"dilnoza": 1}' }],
    // The names come first: a student who added up the money is told what is already right.
    tests: [{ code: 'assert set(months) == set(E)', msg: T('The names are not right yet. Each student must be there once, in small letters, without spaces at the ends.',
      "Ismlar hali to'g'ri emas. Har bir talaba bir marta, kichik harflar bilan va chetlarida bo'sh joysiz yozilishi kerak.") },
    { code: 'assert months == E', msg: T('The names are right. Now look at the numbers: each payment is one month.', "Ismlar to'g'ri. Endi sonlarga qarang: har bir to'lov bitta oy uchun.") }],
    reasons: [
      ['months = {}\nfor payment in payments:', T('A number for each name: this is Count by name. Start with an empty dictionary and take the payments one by one.', "Har bir nom uchun son: bu \"Nomi bo'yicha sanang\" usuli. Bo'sh lug'atdan boshlang va to'lovlarni birma-bir oling.")],
      ['    name = payment[0].strip().lower()', T('The name is the first part of the pair. strip and lower turn "ALI" into "ali" and "vali " into "vali".', "Ism juftlikning birinchi qismi. strip va lower \"ALI\" ni \"ali\" ga, \"vali \" ni \"vali\" ga aylantiradi.")],
      ['    months[name] = months.get(name, 0) + 1', T('One payment is one month, so you add 1. You do not need the money here.', "Bitta to'lov bitta oy uchun, shuning uchun 1 qo'shasiz. Pul bu yerda kerak emas.")]] },

  { stage: 3, kind: 'done', title: T('Finished', 'Tugadi') },
];

const bare = text => (text || '').replace(/\s/g, '').replace(/^(\w+)\(\)$/, (all, name) => name === 'dict' ? all : name);
// The brackets after a gap are already in the line, so a tool typed with its own brackets is right too.
export const gapOk = (q, line, text) => q.gaps[line].includes(bare(text));
export const assemble = (q, slots, fills) => slots.map(line => q.lines[line].replace('\0', () =>
  q.lines[line].includes('\0()') ? bare(fills[line]) : (fills[line] || '').trim())).join('\n');

// The explained answer opens after the last hint too, so a student who wrote nothing can reach it.
export const canExplain = s => s.status === 'right' || s.wrong > 1 || s.hints > 2;

// How the last task went, for the screenshot the teacher gets.
export function lastLine(s) {
  const n = s.wrong + 1, h = Math.min(s.hints, 2), tries = `${n} ${n === 1 ? 'try' : 'tries'}`, hints = `${h} ${h === 1 ? 'hint' : 'hints'}`;
  if (s.status !== 'right') return T('The last task is not solved yet. Try it again tomorrow, without looking at the answer.', "Oxirgi topshiriq hali yechilmadi. Ertaga javobga qaramasdan yana urinib ko'ring.");
  if (s.peeked) return T(`You solved the last task after reading the explained answer, in ${tries}.`, `Oxirgi topshiriqni izohli yechimni o'qigandan keyin, ${n} ta urinishda yechdingiz.`);
  if (!h) return n === 1 ? T('You solved the last task alone, on the first try.', "Oxirgi topshiriqni o'zingiz, birinchi urinishda yechdingiz.")
    : T(`You solved the last task without hints, in ${tries}.`, `Oxirgi topshiriqni maslahatsiz, ${n} ta urinishda yechdingiz.`);
  return s.hints > 2 ? T(`You solved the last task with ${hints}, the first lines and ${tries}.`, `Oxirgi topshiriqni ${h} ta maslahat va birinchi qatorlar yordamida, ${n} ta urinishda yechdingiz.`)
    : T(`You solved the last task with ${hints} and ${tries}.`, `Oxirgi topshiriqni ${h} ta maslahat bilan, ${n} ta urinishda yechdingiz.`);
}

export const isDone = s => s.status === 'right' || s.status === 'shown';
export function stepsLine(steps) {
  const did = steps.filter(isDone), good = did.filter(s => s.first).length;
  if (!did.length) return T('You went straight to the last task.', "Siz to'g'ridan-to'g'ri oxirgi topshiriqqa o'tdingiz.");
  return did.length === steps.length ? T(`Steps right on the first try: ${good} of ${steps.length}`, `Birinchi urinishda to'g'ri qadamlar: ${steps.length} tadan ${good} ta`)
    : T(`Steps right on the first try: ${good} of the ${did.length} you did`, `Birinchi urinishda to'g'ri qadamlar: bajarilgan ${did.length} tadan ${good} ta`);
}
