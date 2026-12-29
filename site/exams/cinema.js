// The first exam (exam.html): a loop, a dictionary, functions. New tasks, not in any lesson. No solution stands here: only tests/exam.test.mjs has them. The Uzbek is a draft.
const T = (en, uz) => ({ en, uz });

export const MINUTES = 30;
export const TITLE = T('An evening at the cinema', 'Kinoteatrdagi oqshom');
export const TASKS = [
  { id: 'door', type: 'code', points: 2, name: T('Who may come in?', 'Kim kira oladi?'),
    prompt: T('The film is for people of 16 and older. ages already exists. Create:\n• allowed: how many people may come in\n• youngest: the age of the youngest person who may come in (None if nobody may)\n(2 points, one for each)',
      "Film 16 yosh va undan kattalar uchun. ages allaqachon mavjud. Quyidagilarni yarating:\n• allowed: nechta odam kira oladi\n• youngest: kira oladiganlar ichida eng yoshining yoshi (hech kim kira olmasa None)\n(2 ball, har biri uchun bittadan)"),
    code: 'ages = [12, 17, 25, 8, 40, 16]',
    data: [
      { before: 'ages = [12, 17, 25, 8, 40, 16]', expect: 'E = (4, 16)' },
      { before: 'ages = [51, 15, 33]', expect: 'E = (2, 33)' },
      { before: 'ages = [9, 14]', expect: 'E = (0, None)' }],
    tests: [{ code: 'assert allowed == E[0]', msg: T('allowed is wrong', "allowed noto'g'ri") },
      { code: 'assert youngest == E[1]', msg: T('youngest is wrong', "youngest noto'g'ri") }] },
  { id: 'snacks', type: 'code', points: 2, name: T('The snack bar', 'Bufet'),
    prompt: T('orders and prices already exist. Create:\n• sold: a dictionary with how many times each product was ordered, for example {"cola": 2, ...}\n• income: the money for all orders\n(2 points, one for each)',
      "orders va prices allaqachon mavjud. Quyidagilarni yarating:\n• sold: har bir mahsulot necha marta buyurtma qilinganini ko'rsatadigan lug'at, masalan {\"cola\": 2, ...}\n• income: barcha buyurtmalar puli\n(2 ball, har biri uchun bittadan)"),
    code: 'orders = ["popcorn", "cola", "popcorn", "tea", "cola", "popcorn"]\nprices = {"popcorn": 20, "cola": 8, "tea": 5}',
    data: [
      { before: 'orders = ["popcorn", "cola", "popcorn", "tea", "cola", "popcorn"]\nprices = {"popcorn": 20, "cola": 8, "tea": 5}', expect: 'E = ({"popcorn": 3, "cola": 2, "tea": 1}, 81)' },
      { before: 'orders = ["juice", "juice", "nuts"]\nprices = {"nuts": 15, "juice": 9, "cola": 8}', expect: 'E = ({"juice": 2, "nuts": 1}, 33)' },
      { before: 'orders = []\nprices = {"tea": 5}', expect: 'E = ({}, 0)' }],
    tests: [{ code: 'assert dict(sold) == E[0]', msg: T('sold is wrong', "sold noto'g'ri") },
      { code: 'assert income == E[1]', msg: T('income is wrong', "income noto'g'ri") }] },
  { id: 'tickets', type: 'code', points: 2, name: T('Tickets for a family', 'Oila uchun chiptalar'),
    prompt: T('Write two functions:\n• ticket(price, age=30): 0 for a child under 7, half the price from 7 to 17, the full price from 18\n• family(price, ages): what the tickets of all these people cost together\n(2 points, one for each)',
      "Ikkita funksiya yozing:\n• ticket(price, age=30): 7 yoshgacha bola uchun 0, 7 yoshdan 17 yoshgacha narxning yarmi, 18 yoshdan to'liq narx\n• family(price, ages): shu odamlarning barcha chiptalari birga qancha turadi\n(2 ball, har biri uchun bittadan)"),
    code: '',
    data: [{ before: '', expect: '' }],
    tests: [{ code: 'assert [ticket(40, a) for a in (6, 7, 17, 18)] == [0, 20, 20, 40] and ticket(50) == 50', msg: T('ticket is wrong', "ticket noto'g'ri") },
      { code: 'assert family(40, [35, 33, 12, 4]) == 100 and family(60, [70]) == 60 and family(40, []) == 0', msg: T('family is wrong', "family noto'g'ri") }] },
];
