// One idea each, shared by every lesson and review that tests it. `lesson`: where it is taught first.
// The rest is what the page shows after a miss: a card (hook, analogy, example, trap), a worked example, and
// similar questions ("twins"). Twins never count toward a lesson's score. `needs`: ideas this one builds on.
const T = (en, uz) => ({ en, uz });
const predict = (code, answer, why) => ({ type: 'predict', code, answer, why });
// A task: one piece of code to fix or write, checked like a lesson's.
const task = (prompt, start, test, msg, why) => ({ type: 'code', prompt, start, data: [{ before: '', expect: '' }], tests: [{ code: test, msg }], why });
const idea = (id, lesson, title, rest) => [id, { lesson, title, ...rest, twins: rest.twins.map((t, i) => ({ id: `${id}-t${i + 1}`, ...t })) }];

export default Object.fromEntries([
  idea('default-argument', 'lesson-08', T('Default arguments', 'Standart argumentlar'), {
    needs: [],
    hook: T('A default fills a missing value.', "Standart qiymat yetishmagan joyni to'ldiradi."),
    analogy: T('Like ordering tea: you get sugar unless you say otherwise.', "Choy buyurtmasi kabi: boshqacha aytmasangiz, shakar solinadi."),
    example: 'def greet(name, word="Hi"):\n    return word + " " + name\nprint(greet("Ali"))\nprint(greet("Ali", "Salom"))',
    trap: T('The default is used only when you pass nothing for that name.', "Standart qiymat faqat o'sha nom uchun hech narsa berilmaganda ishlatiladi."),
    worked: { code: 'def box(w, h=2):\n    return w * h\nprint(box(3))\nprint(box(3, 5))', steps: [
      T('box(3) gives no h, so h is 2. The result is 6.', "box(3) h bermaydi, shuning uchun h 2 ga teng. Natija 6."),
      T('box(3, 5) gives h the value 5. The result is 15.', "box(3, 5) h ga 5 beradi. Natija 15."),
    ] },
    twins: [
      predict('def price(cost, tip=1):\n    return cost + tip\nprint(price(7), price(7, 4))', '8 11',
        T('Without a tip, 1 is added. With 4, the default is replaced.', "tip berilmasa 1 qo'shiladi. 4 berilsa, standart qiymat almashadi.")),
      predict('def row(ch, n=3):\n    return ch * n\nprint(row("a"), row(n=2, ch="b"))', 'aaa bb',
        T('The first call uses n=3. Named arguments can come in any order.', "Birinchi chaqiruv n=3 ni ishlatadi. Nomli argumentlar istalgan tartibda keladi.")),
      task(T('Change area so that area(4) gives 4: the height is 1 when it is not given.', "area(4) 4 qaytarishi uchun area ni o'zgartiring: balandlik berilmasa 1 bo'lsin."),
        'def area(width, height):\n    return width * height', 'assert area(4) == 4 and area(4, 3) == 12',
        T('area(4) must give 4, and area(4, 3) must give 12', 'area(4) 4, area(4, 3) esa 12 qaytarishi kerak'),
        T('height=1 supplies the value only when the caller leaves it out.', "height=1 qiymatni faqat chaqiruvchi bermaganda qo'yadi.")),
    ],
  }),
  idea('local-scope', 'lesson-08', T('Local variables', "Lokal o'zgaruvchilar"), {
    needs: [],
    hook: T('Names made inside stay inside.', "Ichkarida yaratilgan nomlar ichkarida qoladi."),
    analogy: T('Like notes on a whiteboard that is wiped when the meeting ends.', "Yig'ilish tugagach o'chiriladigan doskadagi yozuvlar kabi."),
    example: 'n = 1\ndef f():\n    n = 2\n    return n\nprint(f(), n)',
    trap: T('To keep a value from a function, return it and store it.', "Funksiyadagi qiymatni saqlab qolish uchun uni qaytaring va yozib oling."),
    worked: { code: 'score = 0\ndef win():\n    score = 10\nwin()\nprint(score)', steps: [
      T('score = 10 inside win makes a new local name.', "win ichidagi score = 10 yangi lokal nom yaratadi."),
      T('It disappears when win ends, so print shows the outer 0.', "win tugagach u yo'qoladi, shuning uchun print tashqaridagi 0 ni ko'rsatadi."),
    ] },
    twins: [
      predict('color = "red"\ndef paint():\n    color = "blue"\npaint()\nprint(color)', 'red',
        T('paint makes its own color. The outer one does not change.', "paint o'zining color ini yaratadi. Tashqaridagisi o'zgarmaydi.")),
      predict('x = 3\ndef double(x):\n    x = x * 2\n    return x\ny = double(x)\nprint(x, y)', '3 6',
        T('The x inside double is local. y receives the returned 6.', "double ichidagi x lokal. y qaytarilgan 6 ni oladi.")),
      task(T('Fix the code so that total becomes 5. Make add_five return the new value, and store it.', "total 5 bo'lishi uchun kodni tuzating. add_five yangi qiymatni qaytarsin va uni yozib oling."),
        'total = 0\ndef add_five(n):\n    total = n + 5\nadd_five(total)', 'assert total == 5 and add_five(1) == 6',
        T('total must be 5, and add_five(1) must give 6', "total 5 bo'lishi, add_five(1) esa 6 qaytarishi kerak"),
        T('The function returns the value, and the line outside stores it in total.', "Funksiya qiymatni qaytaradi, tashqaridagi qator esa uni total ga yozadi.")),
    ],
  }),
  idea('varargs', 'lesson-08', T('*args: any number of arguments', '*args: istalgancha argument'), {
    needs: [],
    hook: T('*args collects every argument.', "*args barcha argumentlarni yig'adi."),
    analogy: T('Like a bag: you can put in as many things as you like.', "Xalta kabi: ichiga istagancha narsa solish mumkin."),
    example: 'def show(*items):\n    return len(items)\nprint(show(), show(1, 2, 3))',
    trap: T('With no arguments the collection is empty, not missing.', "Argument berilmasa, to'plam bo'sh bo'ladi, yo'q bo'lmaydi."),
    worked: { code: 'def biggest(*nums):\n    return max(nums)\nprint(biggest(4, 9, 2))', steps: [
      T('nums becomes the tuple (4, 9, 2).', 'nums (4, 9, 2) kortejiga aylanadi.'),
      T('max picks the biggest item, 9.', 'max eng katta elementni, 9 ni tanlaydi.'),
    ] },
    twins: [
      predict('def count(*words):\n    return len(words)\nprint(count("a", "b"), count())', '2 0',
        T('Two arguments make a tuple of 2. None make an empty tuple.', "Ikki argument 2 elementli kortej beradi. Argument bo'lmasa, kortej bo'sh.")),
      predict('def first(*items):\n    return items[0]\nprint(first(8, 5, 1))', '8',
        T('items is a tuple, so position 0 holds the first argument.', "items kortej, shuning uchun 0-o'rinda birinchi argument turadi.")),
      task(T('Change total so it works with any number of arguments, also none.', "total istalgancha argument bilan, hatto argumentsiz ham ishlaydigan qilib o'zgartiring."),
        'def total(a, b):\n    return a + b', 'assert total(1, 2, 3) == 6 and total() == 0 and total(5) == 5',
        T('total must work with three arguments, one, and none', 'total uchta, bitta va nolta argument bilan ishlashi kerak'),
        T('*nums collects them all, and sum of nothing is 0.', "*nums hammasini yig'adi, bo'sh yig'indi esa 0.")),
    ],
  }),
  idea('mutable-default', 'lesson-08', T('Mutable default arguments', "O'zgaruvchan standart argumentlar"), {
    needs: ['default-argument'],
    hook: T('A default list is made once.', "Standart ro'yxat bir marta yaratiladi."),
    analogy: T('Like one shared notebook on a desk: everyone writes in the same one.', "Stoldagi bitta umumiy daftar kabi: hamma o'sha daftarga yozadi."),
    example: 'def add(item, box=None):\n    if box is None:\n        box = []\n    box.append(item)\n    return box\nprint(add(1), add(2))',
    trap: T('Use None as the default, and make the list inside the function.', "Standart qiymat sifatida None yozing va ro'yxatni funksiya ichida yarating."),
    worked: { code: 'def add(x, bag=[]):\n    bag.append(x)\n    return bag\nadd(1)\nprint(add(2))', steps: [
      T('bag is made once, when Python reads the def line.', "bag Python def qatorini o'qiganda bir marta yaratiladi."),
      T('add(1) puts 1 in it. add(2) adds 2 to the same list.', "add(1) unga 1 ni qo'shadi. add(2) 2 ni o'sha ro'yxatga qo'shadi."),
    ] },
    twins: [
      predict('def log(msg, history=[]):\n    history.append(msg)\n    return history\nlog("a")\nprint(log("b"))', "['a', 'b']",
        T('history is the same list in both calls.', "history ikkala chaqiruvda ham bitta ro'yxat.")),
      predict('def tag(name, tags=[]):\n    tags.append(name)\n    return len(tags)\ntag("x")\ntag("y")\nprint(tag("z"))', '3',
        T('All three calls add to one list.', "Uchala chaqiruv bitta ro'yxatga qo'shadi.")),
      task(T('Fix keep so that each call without a list starts with an empty one.', "Ro'yxat berilmagan har bir chaqiruv bo'sh ro'yxatdan boshlanishi uchun keep ni tuzating."),
        'def keep(x, seen=[]):\n    seen.append(x)\n    return seen', 'assert keep(1) == [1] and keep(2) == [2] and keep(3, [0]) == [0, 3]',
        T('each call without a list must start empty, and a given list must be used', "ro'yxatsiz chaqiruv bo'sh boshlanishi, berilgan ro'yxat esa ishlatilishi kerak"),
        T('None means "no list given", so a new one is made inside.', "None \"ro'yxat berilmadi\" degani, shuning uchun ichkarida yangisi yaratiladi.")),
    ],
  }),
  idea('return-in-loop', 'lesson-08', T('return inside a loop', 'Sikl ichidagi return'), {
    needs: [],
    hook: T('return ends the function at once.', "return funksiyani darhol tugatadi."),
    analogy: T('Like leaving a shop at the first shelf: you never see the rest.', "Do'kondan birinchi javondayoq chiqib ketish kabi: qolganini ko'rmaysiz."),
    example: 'def total(ns):\n    s = 0\n    for n in ns:\n        s += n\n    return s\nprint(total([1, 2, 3]))',
    trap: T('When you need every item, put return after the loop.', "Har bir element kerak bo'lsa, return ni sikldan keyin yozing."),
    worked: { code: 'def count(ns):\n    c = 0\n    for n in ns:\n        c += 1\n        return c\nprint(count([5, 6, 7]))', steps: [
      T('The first round makes c equal to 1.', "Birinchi aylanishda c 1 ga teng bo'ladi."),
      T('return is inside the loop, so the function stops there and prints 1.', "return sikl ichida, shuning uchun funksiya shu yerda to'xtaydi va 1 chiqadi."),
    ] },
    twins: [
      predict('def add(ns):\n    s = 0\n    for n in ns:\n        s += n\n        return s\nprint(add([4, 5, 6]))', '4',
        T('return runs in the first round, when s is only 4.', "return birinchi aylanishda, s hali 4 bo'lganda ishlaydi.")),
      predict('def find(ns):\n    for n in ns:\n        if n > 3:\n            return n\n    return 0\nprint(find([1, 5, 9]), find([1]))', '5 0',
        T('The first number over 3 ends the search. If none is found, 0 comes after the loop.', "3 dan katta birinchi son qidiruvni tugatadi. Topilmasa, sikldan keyin 0 qaytadi.")),
      task(T('Fix longest so it checks every word before it answers.', "longest javob berishdan oldin barcha so'zlarni tekshiradigan qilib tuzating."),
        'def longest(words):\n    best = ""\n    for w in words:\n        if len(w) > len(best):\n            best = w\n        return best', 'assert longest(["a", "ccc", "bb"]) == "ccc"',
        T('longest must look at every word', "longest har bir so'zni ko'rib chiqishi kerak"),
        T('With return after the loop, every word is compared first.', "return sikldan keyin bo'lsa, avval barcha so'zlar solishtiriladi.")),
    ],
  }),
  idea('empty-input', 'lesson-08', T('Empty input', "Bo'sh ma'lumot"), {
    needs: [],
    hook: T('Ask: what if it is empty?', "So'rang: agar u bo'sh bo'lsa-chi?"),
    analogy: T('Like sharing sweets among no friends: there is nothing to divide by.', "Shirinlikni nol do'stga bo'lish kabi: bo'lishning iloji yo'q."),
    example: 'def first(items):\n    if not items:\n        return None\n    return items[0]\nprint(first([]), first([4]))',
    trap: T('Check for empty before you divide or take an item.', "Bo'lishdan yoki element olishdan oldin bo'shligini tekshiring."),
    worked: { code: 'def mean(ns):\n    if len(ns) == 0:\n        return 0\n    return sum(ns) / len(ns)\nprint(mean([]), mean([2, 4]))', steps: [
      T('mean([]) stops at the check and gives 0.', "mean([]) tekshiruvda to'xtaydi va 0 qaytaradi."),
      T('mean([2, 4]) divides the sum, 6, by the count, 2. That is 3.0.', "mean([2, 4]) yig'indi 6 ni soni 2 ga bo'ladi. Bu 3.0."),
    ] },
    twins: [
      predict('def last(s):\n    if s == "":\n        return "-"\n    return s[-1]\nprint(last(""), last("cat"))', '- t',
        T('Empty text is caught first. Otherwise the last letter is returned.', "Bo'sh matn avval ushlanadi. Aks holda oxirgi harf qaytadi.")),
      predict('print(sum([]), len([]))', '0 0',
        T('An empty list adds up to 0 and has 0 items. Dividing them would fail.', "Bo'sh ro'yxat yig'indisi 0, elementlari ham 0. Ularni bo'lib bo'lmaydi.")),
      task(T('Change biggest so that an empty list gives None.', "Bo'sh ro'yxat None berishi uchun biggest ni o'zgartiring."),
        'def biggest(nums):\n    return max(nums)', 'assert biggest([]) is None and biggest([2, 9, 4]) == 9',
        T('an empty list must give None, others the largest number', "bo'sh ro'yxat None, boshqalari eng katta sonni berishi kerak"),
        T('The check comes first, so max never sees an empty list.', "Tekshiruv birinchi keladi, shuning uchun max bo'sh ro'yxatni ko'rmaydi.")),
    ],
  }),
]);
