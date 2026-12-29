// Not in the students' list. They still open by link, and the skills, the teacher page and saved answers use them.
const HIDDEN = [1, 2, 10, 11, 12, 15, 23];
// `no` is the place in the 24-lesson course: file names, skills.js and saved work go by it. `number` is the one people see; a hidden lesson has none.
let shown = 0;
const L = (no, en, uz, quiz = null) => { const hidden = HIDDEN.includes(no); return { no, number: hidden ? null : ++shown, title: { en, uz }, quiz, hidden }; };

export const LESSONS = [
  L(1, 'Introduction, Numbers', 'Kirish, sonlar', 'lesson-01'),
  L(2, 'Strings', 'Satrlar', 'lesson-02'),
  L(3, 'Lists, Tuples', "Ro'yxatlar, kortejlar", 'lesson-03'),
  L(4, 'Dictionaries, Sets', "Lug'atlar, to'plamlar", 'lesson-04'),
  L(5, 'Conditional Statements', 'Shart operatorlari', 'lesson-05'),
  L(6, 'Loops', 'Sikllar', 'lesson-06'),
  L(7, 'Practice', 'Amaliyot', 'review-1-6'),
  L(8, 'Functions', 'Funksiyalar', 'lesson-08'),
  L(9, 'Exception handling, File handling', 'Istisnolar bilan ishlash, fayllar bilan ishlash', 'lesson-09'),
  L(10, 'Classes', 'Klasslar', 'lesson-10'),
  L(11, 'Modules, Packages, Virtual Environments', 'Modullar, paketlar, virtual muhitlar', 'lesson-11'),
  L(12, 'Practice(CsvFileHandler in classes  )', 'Amaliyot (klasslarda CsvFileHandler)', 'review-8-11'),
  L(13, 'Datetime, JSON', 'Datetime, JSON', 'lesson-13'),
  L(14, 'Requests(API , json parsing)', "Requests (API, JSON ma'lumotlarini tahlil qilish)", 'lesson-14'),
  L(15, 'Requests – webscraping ,Selenium', 'Requests: veb-skreyping, Selenium', 'lesson-15'),
  L(16, 'Databases', "Ma'lumotlar bazalari", 'lesson-16'),
  L(17, 'NumPy, Pandas(introduction, Series)', 'NumPy, Pandas (kirish, Series)', 'lesson-17'),
  L(18, 'Pandas(DataFrame)', 'Pandas (DataFrame)', 'lesson-18'),
  L(19, 'Pandas(Selecting, Filtering)', 'Pandas (tanlash, filtrlash)', 'lesson-19'),
  L(20, 'Pandas(Grouping)', 'Pandas (guruhlash)', 'lesson-20'),
  L(21, 'Practice', 'Amaliyot', 'review-13-20'),
  L(22, 'Pandas(Combining Objects)', 'Pandas (obyektlarni birlashtirish)', 'lesson-22'),
  L(23, 'Matplotlib(NumPy+pandas)', 'Matplotlib (NumPy + pandas)', 'lesson-23'),
  L(24, 'Overall Practice', 'Umumiy amaliyot', 'review-all-v2'),
];

// Exercises that belong to no lesson and show only in the skills. A row like a hidden lesson's, so whatever names an exercise can name these.
export const EXTRA = { no: null, number: null, title: { en: 'More practice', uz: "Qo'shimcha mashqlar" }, quiz: 'skills-1', hidden: true };
export const rowOf = quiz => [...LESSONS, EXTRA].find(l => l.quiz === quiz);

// Quiz ids that also have a learning lesson in site/learn/.
export const LEARN = ['lesson-01', 'lesson-02', 'lesson-03', 'lesson-04','lesson-05', 'lesson-06', 'lesson-18', 'lesson-19', 'lesson-20', 'lesson-17', 'lesson-22', 'lesson-13', 'lesson-16', 'lesson-08', 'lesson-09', 'lesson-10', 'lesson-11', 'lesson-14', 'lesson-15', 'lesson-23'];

// Every puzzle by id; a file that fails to load is null, which only costs its lesson the score.
export const loadQuizzes = () => Promise.all([...LESSONS.filter(l => l.quiz), EXTRA].map(l =>
  import(`../quizzes/${l.quiz}.js`).then(m => [l.quiz, m.default], () => [l.quiz, null]))).then(Object.fromEntries);
