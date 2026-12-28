// "What should come out?" (js/by-hand.js) for the café's day (question `day`): the results for the order on the page, and the usual misreadings.
// The right answers are the task's own first check; tests/by-hand.test.mjs keeps the two together. The Uzbek is a draft.
import { T } from '../js/ui.js';

const MENU = ['tea', 'coffee', 'pie'];

export default [
  { name: 'total', kind: 'number', right: '33', shown: '33', how: T('total: 8 + 12 + 5 + 8 = 33', 'total: 8 + 12 + 5 + 8 = 33'),
    hint: T('Go through the order one by one and add each price from the menu. An item without a price adds nothing.', "Buyurtmani birma-bir ko'rib chiqing va har birining menyudagi narxini qo'shing. Narxi yo'q mahsulot hech narsa qo'shmaydi."),
    slips: { 25: T('coffee was ordered twice, so its price counts twice.', "coffee ikki marta buyurtma qilingan, demak, narxi ham ikki marta qo'shiladi."),
      29.7: T('That is the price after the discount. total is the price before it.', 'Bu chegirmadan keyingi narx. total chegirmadan oldingi narx.'),
      5: T('That is how many items were ordered. total is what they cost.', 'Bu buyurtma qilingan mahsulotlar soni. total ularning narxi.'),
      4: T('That is how many items are on the menu. total is what they cost.', "Bu menyuda bor mahsulotlar soni. total ularning narxi.") } },
  { name: 'missing', kind: 'names', right: 'soup', shown: '{"soup"}', how: T('missing: soup has no price on the menu', "missing: soup ning menyuda narxi yo'q"),
    hint: T('Which item in the order has no price on the menu?', "Buyurtmadagi qaysi mahsulotning menyuda narxi yo'q?"),
    say: typed => {
      const here = typed.split(' ').find(name => MENU.includes(name));
      return here && T(`${here} is on the menu. missing holds only what is not.`, `${here} menyuda bor. missing faqat menyuda yo'qlarini saqlaydi.`);
    },
    slips: { 1: T('That is how many. missing holds the names themselves.', "Bu ularning soni. missing nomlarning o'zini saqlaydi.") } },
  { name: 'final', kind: 'number', right: '29.7', shown: '29.7', how: T('final: 33 is 30 or more, so 33 - 3.3 = 29.7', 'final: 33 soni 30 dan katta, demak, 33 - 3.3 = 29.7'),
    from: total => total >= 30 ? total * .9 : total, // what final is for the student's own total
    hint: T('Is total 30 or more? Then 10% comes off. If not, final is the same as total.', "total 30 yoki undan kattami? Unda 10% chegirma bor. Bo'lmasa, final total bilan bir xil."),
    slips: { 33: T('33 is more than 30, so 10% comes off.', '33 soni 30 dan katta, demak, 10% chegirma bor.'),
      3.3: T('That is the discount itself. Take it off total.', "Bu chegirmaning o'zi. Uni total dan ayiring."),
      23: T('10% of 33 is 3.3, not 10.', '33 ning 10 foizi 10 emas, 3.3.'),
      30: T('Do not round: 10% of 33 is 3.3.', 'Yaxlitlamang: 33 ning 10 foizi 3.3.') } },
];
