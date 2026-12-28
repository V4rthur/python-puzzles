// "I don't know where to start" for the shop tools (js/start-help.js): two functions in small steps, then the student writes `summary` alone.
// `summary` stays out of this file and off the page: only the test has it. The Uzbek is a draft. The fields are explained in lesson-06.js; new here:
// apart: the step is a function of its own, under the lines before it. wide: the gap holds a whole condition.
const T = (en, uz) => ({ en, uz });

export default {
  goal: T('One function at a time. For prices = [100, 50] they have to give:', "Har safar bitta funksiya. prices = [100, 50] uchun ular quyidagini berishi kerak:"),
  results: [['discount(prices)', '[90.0, 45.0]'], ['cheapest(prices)', '50'], ['summary(100, 50)', '(2, 150)']],
  steps: [
    { result: 0, title: T('First only discount', 'Avval faqat discount'),
      text: T('Start an empty list, go through the prices one by one, and put each lower price in it. Forget the other two functions for now.',
        "Bo'sh ro'yxatdan boshlang, narxlarni birma-bir ko'rib chiqing va har bir arzonlashgan narxni unga qo'shing. Qolgan ikki funksiya haqida hozircha o'ylamang."),
      lines: ['def discount(prices, percent=10):', '    new = []', '    for p in prices:', '        low = p - p*percent/100', '        new.append(round(low, 2))', '    \0 new'], shuffle: [4, 1, 5, 0, 3, 2], ok: ['return'],
      slips: { print: T('print shows the list, but gives nothing back to the program.', "print ro'yxatni ko'rsatadi, lekin dasturga hech narsa qaytarmaydi.") },
      hint: T('Which word gives the finished list back to the program?', "Tayyor ro'yxatni dasturga qaysi so'z qaytaradi?"),
      done: T('The new prices go into a new list, so prices itself does not change.', "Yangi narxlar yangi ro'yxatga tushadi, shuning uchun prices o'zgarmaydi.") },
    { result: 1, apart: true, wide: true, title: T('Now cheapest', 'Endi cheapest'),
      text: T('An empty list has no smallest price, so look for that case first.', "Bo'sh ro'yxatda eng kichik narx yo'q, shuning uchun avval shu holatni tekshiring."),
      lines: ['def cheapest(prices):', '    if \0:', '        return None', '    return min(prices)'], shuffle: [2, 3, 0, 1], ok: ['not prices', 'len(prices) == 0', 'prices == []', 'not len(prices)', 'len(prices) < 1', 'not(prices)'],
      slips: { prices: T('This is true when there are prices. You need the opposite: no prices at all.', "Bu narxlar bor bo'lganda to'g'ri bo'ladi. Sizga aksi kerak: umuman narx yo'q."),
        'len(prices)': T('This is true when there are prices. You need the opposite: no prices at all.', "Bu narxlar bor bo'lganda to'g'ri bo'ladi. Sizga aksi kerak: umuman narx yo'q."),
        'prices==0': T('A list is never equal to 0. Its length can be.', "Ro'yxat hech qachon 0 ga teng bo'lmaydi. Uning uzunligi teng bo'lishi mumkin."),
        'prices==None': T('An empty list is still a list, not None.', "Bo'sh ro'yxat ham ro'yxat, None emas."),
        pricesisNone: T('An empty list is still a list, not None.', "Bo'sh ro'yxat ham ro'yxat, None emas.") },
      hint: T('How do you ask whether a list has nothing in it?', "Ro'yxatda hech narsa yo'qligini qanday tekshirasiz?"),
      done: T('The empty list is answered first, so min always has something to look at.', "Avval bo'sh ro'yxatga javob beriladi, shuning uchun min da doim qaraydigan narsa bor.") },
  ],
  last: { result: 2, title: T('summary is yours', 'summary sizniki'),
    text: T('*prices collects all the numbers of the call. Inside the function use it like a list: how many are there, and what is their sum? Return both together.',
      "*prices chaqiruvdagi barcha sonlarni yig'adi. Funksiya ichida undan ro'yxat kabi foydalaning: nechta son bor va ularning yig'indisi qancha? Ikkalasini birga qaytaring."),
    say: T('Your two functions are in your code box. Write summary under them, then press Check.', "Ikki funksiyangiz kod oynasida. Ularning tagiga summary ni yozing, keyin Tekshirish ni bosing.") },
};
