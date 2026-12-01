// One idea each, shared by every lesson and review that tests it. `lesson`: where it is taught first.
const T = (en, uz) => ({ en, uz });
const idea = (lesson, en, uz) => ({ lesson, title: T(en, uz) });

export default {
  'default-argument': idea('lesson-08', 'Default arguments', 'Standart argumentlar'),
  'local-scope': idea('lesson-08', 'Local variables', "Lokal o'zgaruvchilar"),
  'varargs': idea('lesson-08', '*args: any number of arguments', '*args: istalgancha argument'),
  'mutable-default': idea('lesson-08', 'Mutable default arguments', "O'zgaruvchan standart argumentlar"),
  'return-in-loop': idea('lesson-08', 'return inside a loop', 'Sikl ichidagi return'),
  'empty-input': idea('lesson-08', 'Empty input', "Bo'sh ma'lumot"),
};
