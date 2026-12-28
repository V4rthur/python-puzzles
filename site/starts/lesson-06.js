// "I don't know where to start" for the marathon diary (js/start-help.js): three small steps, then the student writes the last lines alone.
// Those last lines stay out of this file and off the page: only the test has them. The Uzbek is a draft.
const T = (en, uz) => ({ en, uz });

export default {
  goal: T('One result at a time. For these eight days your program has to find:', "Har safar bitta natija. Shu sakkiz kun uchun dasturingiz quyidagilarni topishi kerak:"),
  results: [['total', 21], ['longest', 5], ['streak', 3]], // for runs = [5, 3, 0, 4, 4, 4, 0, 1]
  // result: the number this step works on. lines: in the right order, the zero character is the gap. shuffle: the order they are offered in.
  // ok: what may stand in the gap, the usual writing first. slips: wrong gaps with an answer of their own, without spaces.
  steps: [
    { result: 0, title: T('First only total', 'Avval faqat total'),
      text: T('Go through the days one by one and add up the kilometres. Forget longest and streak for now.',
        "Kunlarni birma-bir ko'rib chiqing va kilometrlarni qo'shib boring. longest va streak haqida hozircha o'ylamang."),
      lines: ['total = 0', 'for km in runs:', '    total \0 km'], shuffle: [2, 0, 1], ok: ['+=', '= total +'],
      slips: { '=': T("= keeps only today's kilometres, and the days before are lost.", "= faqat bugungi kilometrni saqlaydi, oldingi kunlar yo'qoladi."),
        '+': T('+ works the sum out, but nothing keeps it: total stays as it was.', "+ yig'indini hisoblaydi, lekin uni hech narsa saqlamaydi: total o'zgarmaydi."),
        '=+': T('Python reads =+ as = and then +km, so only today stays. Write the two signs the other way round.', "Python =+ ni avval =, keyin +km deb o'qiydi, shuning uchun faqat bugungi kun qoladi. Ikki belgini teskari tartibda yozing.") },
      hint: T('Which sign adds km to what total already holds?', "Qaysi belgi km ni total dagi songa qo'shadi?"),
      done: T('total starts at 0 and grows with every day.', "total 0 dan boshlanadi va har kuni ko'payadi.") },
    { result: 1, title: T('Now longest', 'Endi longest'),
      text: T('Remember the longest run so far. Every day, compare today with it.', "Hozirgacha eng uzun yugurishni eslab qoling. Har kuni bugungi kunni u bilan solishtiring."),
      lines: ['longest = 0', '    if km \0 longest:', '        longest = km'], shuffle: [1, 2, 0], ok: ['>', '>='],
      slips: { '<': T('Then a shorter run would take the place of a longer one.', "Unda qisqaroq yugurish uzunrog'ining o'rnini oladi."),
        '=>': T('The right idea, but Python writes these two signs the other way round.', "Fikr to'g'ri, lekin Python bu ikki belgini teskari tartibda yozadi.") },
      hint: T('When is today a new record: when km is bigger or smaller?', "Bugun qachon yangi rekord bo'ladi: km kattaroq bo'lsami yoki kichikroq?"),
      done: T('longest changes only on a day with a new record.', "longest faqat yangi rekord bo'lgan kuni o'zgaradi.") },
    { result: 2, title: T('streak, the first half', 'streak, birinchi yarmi'),
      text: T('Count the days in a row up to today, in a helper called current. A day without a run starts the count again.',
        "Bugungacha ketma-ket yugurilgan kunlarni current degan yordamchida sanang. Yugurilmagan kun sanoqni qaytadan boshlaydi."),
      lines: ['current = 0', '    if km > 0:', '        current += 1', '    else:', '        current = \0'], shuffle: [2, 4, 0, 3, 1], ok: ['0', 'km'],
      slips: { 1: T('A day without a run does not count, not even as one day.', "Yugurilmagan kun hisoblanmaydi, bir kun sifatida ham.") },
      hint: T('How many days in a row are left after a day without a run?', "Yugurilmagan kundan keyin ketma-ket nechta kun qoladi?"),
      done: T('current grows on a day with a run and goes back to 0 on a day without one.', "current yugurilgan kuni o'sadi, yugurilmagan kuni 0 ga qaytadi.") },
  ],
  // like: the step whose lines are shown as an example.
  last: { like: 1, result: 2, title: T('The last lines are yours', "Oxirgi qatorlar sizniki"),
    text: T('current knows the days in a row up to today. You need the largest one. For longest you used these three lines. Do the same with current, and call it streak.',
      "current bugungacha ketma-ket kunlarni biladi. Sizga ularning eng kattasi kerak. longest uchun shu uch qatordan foydalangan edingiz. current bilan ham shunday qiling va uni streak deb nomlang."),
    say: T('Your lines are in your code box. Put your own three where these three stood, then press Check.', "Qatorlaringiz kod oynasida. O'zingizning uch qatoringizni shu uchtasi turgan joylarga yozing, keyin Tekshirish ni bosing.") },
};
