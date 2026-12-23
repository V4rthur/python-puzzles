// The situations and small rules of the page try-stuck.html. Design: docs/superpowers/specs/2026-12-23-where-are-you-stuck-design.md
import { T } from '../js/ui.js';
import { LESSONS } from '../js/lessons.js';

// What the program has to do, in plain words: the student has not met the names of the skills yet.
const DOES = {
  add: T('Add up all the numbers', "Sonlarni bir-biriga qo'shish"),
  keep: T('Keep only the ones that fit', 'Faqat mos kelganlarini qoldirish'),
  clean: T('Make the same things look the same', "Bir xil narsalarni bir xil ko'rinishga keltirish"),
  look: T('Find the value that belongs to a name', 'Nomga tegishli qiymatni topish'),
  best: T('Find the biggest or the smallest', 'Eng kattasini yoki eng kichigini topish'),
  count: T('Count how many of each', 'Har biridan nechtaligini sanash'),
  survive: T('Skip what is empty or damaged', "Bo'sh yoki buzilganini o'tkazib yuborish"),
};
export const doing = id => DOES[id];

// `page`: the skill's own page. Until it has one, `lesson` is where to go over it again.
export const SKILLS = {
  clean: { name: T('Clean it', 'Tozalang'), sign: T('the same thing, written differently', 'bir xil narsa, har xil yozilgan'), lesson: 2 },
  look: { name: T('Look it up', 'Mosini toping'), sign: T('the price of this item', 'shu narsaning narxi'), lesson: 4 },
  keep: { name: T('Keep some', 'Keraklisini qoldiring'), sign: T('only those that…', 'faqat … bo\'lganlari'), lesson: 5 },
  survive: { name: T('Survive bad data', "Xato ma'lumotga tayyor turing"), sign: T('some are missing or damaged', "ba'zilari yo'q yoki buzilgan"), lesson: 5 },
  add: { name: T('Add it up', 'Jamlang'), sign: T('altogether', "hammasi bo'lib"), lesson: 6 },
  best: { name: T('Find the best', 'Eng yaxshisini toping'), sign: T('the most, the cheapest, the winner', "eng ko'p, eng arzon, g'olib"), lesson: 6 },
  count: { name: T('Count by name', "Nomi bo'yicha sanang"), sign: T('how many of each', 'har biridan nechta'), page: 'try-count.html' },
};

// \0 is the missing piece. `piece` is one right answer; Python decides, so other right answers pass too.
export const SITUATIONS = [
  { id: 'add', title: T('How many steps did you walk altogether?', "Hammasi bo'lib necha qadam yurdingiz?"),
    text: T('Your phone wrote down your steps for each day.', 'Telefoningiz har kungi qadamlaringizni yozib bordi.'),
    choices: ['count', 'add', 'best'],
    code: 'total = 0\nfor day in steps:\n    total = \0', piece: 'total + day', test: 'total == E',
    data: [{ before: 'steps = [4200, 8100, 6500, 3900]', expect: 'E = 22700' }, { before: 'steps = [100, 100]', expect: 'E = 200' }] },
  { id: 'keep', title: T('Which of these phones can you buy?', 'Bu telefonlardan qaysilarini sotib ola olasiz?'),
    text: T("You have 2 000 000 so'm. These are the prices in the shop.", "Sizda 2 000 000 so'm bor. Bular do'kondagi narxlar."),
    choices: ['keep', 'best', 'add'],
    code: 'can_buy = []\nfor price in prices:\n    if \0:\n        can_buy.append(price)', piece: 'price <= money', test: 'can_buy == E',
    data: [{ before: 'money = 2000000\nprices = [1900000, 3200000, 1500000]', expect: 'E = [1900000, 1500000]' }, { before: 'money = 500000\nprices = [700000, 300000]', expect: 'E = [300000]' }] },
  { id: 'clean', title: T('All three students are from Buxoro. Why does Python see three different cities?', "Uchala talaba ham Buxorodan. Nega Python uch xil shahar deb o'ylaydi?"),
    text: T('The students typed the city by hand.', "Talabalar shaharni qo'lda yozishgan."),
    choices: ['count', 'keep', 'clean'],
    code: 'clean = []\nfor city in cities:\n    city = city.\0\n    clean.append(city)', piece: 'strip().lower()', test: 'len(clean) == 3 and len(set(clean)) == 1 and clean[0].lower() == E',
    data: [{ before: 'cities = ["Buxoro", " buxoro", "BUXORO "]', expect: 'E = "buxoro"' }, { before: 'cities = ["xiva ", "XIVA", " Xiva"]', expect: 'E = "xiva"' }] },
  { id: 'look', title: T('What does each thing in this order cost?', 'Bu buyurtmadagi har bir narsa qancha turadi?'),
    text: T('The menu has the prices. The waiter wrote down only the names.', 'Narxlar menyuda bor. Ofitsiant esa faqat nomlarini yozgan.'),
    choices: ['add', 'look', 'count'],
    code: 'bill = []\nfor item in order:\n    bill.append(\0)', piece: 'menu[item]', test: 'bill == E',
    data: [{ before: 'menu = {"tea": 5000,\n        "somsa": 12000,\n        "juice": 15000}\norder = ["somsa", "tea"]', expect: 'E = [12000, 5000]' }, { before: 'menu = {"plov": 30000, "salad": 9000}\norder = ["salad", "salad"]', expect: 'E = [9000, 9000]' }] },
  { id: 'best', title: T("Four friends ran 100 metres. What was the winner's time?", "To'rt do'st 100 metrga yugurdi. G'olibning vaqti qancha?"),
    text: T('The times are in seconds.', 'Vaqtlar soniyada berilgan.'),
    choices: ['best', 'add', 'keep'],
    code: 'best = times[0]\nfor time in times:\n    if \0:\n        best = time', piece: 'time < best', test: 'best == E',
    data: [{ before: 'times = [14.2, 12.9, 13.5, 15.1]', expect: 'E = 12.9' }, { before: 'times = [11.0, 12.0]', expect: 'E = 11.0' }, { before: 'times = [13.0, 12.5, 11.8]', expect: 'E = 11.8' }] },
  { id: 'count', title: T('How many votes did each city get?', 'Har bir shahar nechta ovoz oldi?'),
    text: T('The group is choosing a city for a trip. Each student gave one vote.', 'Guruh sayohat uchun shahar tanlayapti. Har bir talaba bitta ovoz berdi.'),
    choices: ['best', 'keep', 'count'],
    code: 'count = {}\nfor city in votes:\n    count[city] = \0 + 1', piece: 'count.get(city, 0)', test: 'count == E',
    data: [{ before: 'votes = ["Xiva", "Buxoro", "Xiva",\n         "Samarqand", "Xiva"]', expect: 'E = {"Xiva": 3, "Buxoro": 1, "Samarqand": 1}' }, { before: 'votes = ["Nukus", "Nukus"]', expect: 'E = {"Nukus": 2}' }] },
  { id: 'survive', title: T('Python should add up these ages, but it stops with an error. What must the program do first?', "Python bu yoshlarni qo'shishi kerak, lekin xato bilan to'xtaydi. Dastur avval nima qilishi kerak?"),
    text: T('Five students filled in a form. Two of them left the age empty.', "Besh talaba shaklni to'ldirdi. Ikkitasi yoshini yozmagan."),
    choices: ['clean', 'survive', 'count'],
    code: 'total = 0\nfor age in ages:\n    if \0:\n        total = total + int(age)', piece: 'age != ""', test: 'total == E',
    data: [{ before: 'ages = ["19", "", "21", "", "20"]', expect: 'E = 60' }, { before: 'ages = ["", "18"]', expect: 'E = 18' }] },
];

// The dot before the gap and the colon after it are already in the line, so a piece typed with its own is right too.
export const assemble = (q, piece) => q.code.replace('\0', () => piece.trim().replace(/^\.+|:+$/g, '').trim());

// A slip of the fingers is not a gap in knowledge: these errors give one more try.
export const isSlip = line => /^(SyntaxError|IndentationError|NameError|AttributeError)/.test(line);

export const GROUPS = {
  can: T('You can do this', 'Buni qila olasiz'),
  know: T('You see it, but can\'t write it yet', "Ko'ryapsiz, lekin hali yoza olmaysiz"),
  write: T('You can write it, but did not see it was needed', "Yoza olasiz, lekin kerakligini ko'rmadingiz"),
  new: T('Still new for you', 'Siz uchun hali yangi'),
};
export const level = r => r.spot ? (r.write ? 'can' : 'know') : r.write ? 'write' : 'new';

// Where to start: what is closest to done, and there a skill with a page of its own comes first. Null: nothing is missing.
export function startHere(results) {
  for (const group of ['know', 'write', 'new']) {
    const here = Object.keys(SKILLS).filter(id => level(results[id]) === group);
    if (here.length) return here.find(id => SKILLS[id].page) || here[0];
  }
  return null;
}

// What the green card and the green button of the result say. A lesson opens only for a student who has signed in.
export function nextStep(results, signedIn) {
  const id = startHere(results), skill = SKILLS[id || 'count'], open = { button: T('Open Count by name', 'Sahifani ochish'), href: skill.page };
  if (!id) return { title: T('A whole task, alone', "Butun masala, o'zingiz"), ...open,
    text: T('You did all seven. Now try one with an empty box: press "Try it alone first" there.', "Yettitasini ham bajardingiz. Endi bo'sh oynada bittasini yeching: u yerda \"Avval o'zim urinib ko'raman\" tugmasini bosing.") };
  if (skill.page) return { title: skill.name, ...open,
    text: T('Eight short steps, then one task alone. About 15 minutes.', "Sakkizta qisqa qadam, keyin bitta masalani o'zingiz yechasiz. Taxminan 15 daqiqa.") };
  const no = skill.lesson, { title, quiz } = LESSONS.find(l => l.no === no);
  const again = T(`Go over it again in lesson ${no}, ${title.en}.`, `Uni ${no}-dars, ${title.uz} bo'limida takrorlang.`);
  return signedIn ? { title: skill.name, text: again, button: T(`Open lesson ${no}`, `${no}-darsni ochish`), href: `learn.html?l=${quiz}` }
    : { title: skill.name, text: T(`${again.en} Sign in with your group code, then open lesson ${no}.`, `${again.uz} Guruh kodingiz bilan kiring, keyin ${no}-darsni oching.`), button: T('Sign in', 'Kirish'), href: './' };
}
