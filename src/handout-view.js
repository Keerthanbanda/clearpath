// Builds each classroom handout. Answers and teacher's notes are hidden with CSS.
import { recordDrill } from './drill.js';
import { element } from './format.js';
import { DESIGN_QUESTIONS, VOCABULARY, readingQuestions } from './handouts.js';
import { lineChart } from './line-chart.js';
import { PLAN_SYMBOLS, symbolPicture } from './plan-symbols.js';
import { buildSchool } from './blueprint.js';
import { templateById } from './templates.js';

const SEED = 501;
const WHEELCHAIRS = 2;
const SYMBOL_SIZE = 78;

const teacher = (label, text) => {
  const note = element('p', '', 'teacher-only');
  note.append(element('strong', `${label}: `), text);
  return note;
};
const writingLine = () => element('i', '', 'write-here');

function questionList(questions) {
  const list = element('ol', '', 'handout-questions');
  list.append(...questions.map(({ ask, note }) => {
    const item = element('li');
    item.append(element('p', ask), writingLine(), writingLine(), note);
    return item;
  }));
  return list;
}

function symbols() {
  const list = element('ul', '', 'symbol-sheet');
  list.append(...PLAN_SYMBOLS.map((symbol) => {
    const item = element('li');
    const words = element('div');
    words.append(element('span', 'Name'), writingLine(), element('span', 'What it tells you'), writingLine(), teacher(symbol.name, symbol.means));
    item.append(symbolPicture(symbol, SYMBOL_SIZE), words);
    return item;
  }));
  return [list];
}

function vocabulary() {
  const list = element('dl', '', 'word-list');
  list.append(...VOCABULARY.flatMap(([word, meaning]) => [element('dt', word), element('dd', meaning)]));
  return [list, element('p', 'Pick three words. Use each one in a sentence about a building you made up.'), writingLine(), writingLine(), writingLine()];
}

function reading() {
  const { name, create } = templateById('learning-center');
  const { school } = buildSchool(create().blueprint);
  const run = recordDrill({ school, closedExits: [], wheelchairCount: WHEELCHAIRS, seed: SEED });
  return [lineChart([{ name: '', points: run.points, people: run.people }]), element('p', `People out over time in “${name}”, a made-up building.`, 'hint'),
    questionList(readingQuestions(run).map(({ ask, answer }) => ({ ask, note: teacher('Answer', answer) })))];
}

export const HANDOUTS = [
  { id: 'symbols', name: 'Plan symbols', title: 'What does this symbol mean?', intro: 'Name each symbol, then say what it tells you.', build: symbols },
  { id: 'words', name: 'Words to know', title: 'Words to know', intro: 'You’ll hear these in the lessons and in real drills.', build: vocabulary },
  { id: 'reading', name: 'Read a result', title: 'Read a result', intro: 'The line shows how many people are out at each moment of a practice drill.', build: reading },
  { id: 'design', name: 'Design for everyone', title: 'Design for everyone', intro: 'Talk in pairs, then write down your best idea.',
    build: () => [questionList(DESIGN_QUESTIONS.map(({ ask, notes }) => ({ ask, note: teacher('Teacher’s notes', notes) })))] },
];
