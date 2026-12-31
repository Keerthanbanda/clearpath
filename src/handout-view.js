// Builds each page of the teacher toolkit. Answers and teacher's notes are hidden with CSS.
import { buildSchool } from './blueprint.js';
import { recordDrill } from './drill.js';
import { element, formatTime } from './format.js';
import { DESIGN_QUESTIONS, VOCABULARY, readingQuestions } from './handouts.js';
import { lineChart } from './line-chart.js';
import { mapPicture } from './map-picture.js';
import { PLAN_SYMBOLS, symbolPicture } from './plan-symbols.js';
import { templateById, templatePicture } from './templates.js';
import { MODEL_SAYS, REFLECTIONS, WHICH_PICTURE, assumptionResults, planSteps, walkTable } from './toolkit.js';

const SEED = 501;
const WHEELCHAIRS = 2;
const SYMBOL_SIZE = 78;
const PAPER = 3; // extra pixels, because paper is much finer than a screen

const teacher = (label, text) => {
  const note = element('p', '', 'teacher-only');
  note.append(element('strong', `${label}: `), text);
  return note;
};
const writingLine = () => element('i', '', 'write-here');
const sample = (id) => ({ ...templateById(id), school: buildSchool(templateById(id).create().blueprint).school });

function questionList(questions, lines = 2) {
  const list = element('ol', '', 'handout-questions');
  list.append(...questions.map(({ ask, note }) => {
    const item = element('li');
    item.append(element('p', ask), ...Array.from({ length: lines }, writingLine), note);
    return item;
  }));
  return list;
}

function figure(image, caption) {
  const box = element('figure', '', 'sheet-figure');
  box.append(image, element('figcaption', caption));
  return box;
}
const mapOf = ({ school, name }, caption, size) => figure(mapPicture(school, { sharpness: PAPER, alt: `Map of ${name}, a made-up building`, ...size }), caption);

function table(headings, rows, name) {
  const node = element('table', '', 'sheet-table');
  const head = element('tr');
  head.append(...headings.map((text) => Object.assign(element('th', text), { scope: 'col' })));
  node.append(element('caption', name, 'visually-hidden'), head, ...rows.map(([first, ...rest]) => {
    const row = element('tr');
    row.append(Object.assign(element('th', first), { scope: 'row' }), ...rest.map((cell) => {
      const box = element('td');
      box.append(cell);
      return box;
    }));
    return row;
  }));
  return node;
}

const BUILD = {
  'read-building'({ building }) {
    const model = sample(building);
    const steps = element('ol', '', 'timed-steps');
    steps.append(...planSteps(model.school).map(({ minutes, title, ask, notes }) => {
      const item = element('li');
      const words = element('div');
      words.append(element('h3', title), element('p', ask), writingLine(), teacher('What to listen for', notes));
      item.append(element('b', `${minutes} min`), words);
      return item;
    }));
    return [mapOf(model, `${model.name}, made up for practice`), steps];
  },
  'drawing-model'({ building }) {
    const model = sample(building);
    const pair = element('div', '', 'sheet-pair');
    pair.append(mapOf(model, 'The drawing', { width: 420, height: 280 }),
      figure(Object.assign(element('img'), { src: templatePicture(model.id), alt: `3D model of ${model.name}, a made-up building`, width: 640, height: 420 }), 'The model'));
    return [pair, questionList(WHICH_PICTURE.map(({ ask, best, why }) => ({ ask: `${ask} Drawing, model or neither?`, note: teacher(best, why) })), 1),
      element('p', 'Last one: make up a question of your own that only the model can answer. Swap with a partner.'), writingLine()];
  },
  assumptions({ building }) {
    const { school, name } = sample(building);
    const results = assumptionResults(school);
    const [usual, ...changed] = results;
    const biggest = changed.reduce((most, one) => (Math.abs(one.seconds - usual.seconds) > Math.abs(most.seconds - usual.seconds) ? one : most));
    return [table(['The model says', 'True in real life? Always, sometimes or never', 'What could be different?'], MODEL_SAYS.map((says) => [says, '', '']), 'Assumptions to check'),
      element('h3', 'Now change one at a time'), element('p', `The same crowd left “${name}” four times. Only one assumption changed each time.`),
      table(['What changed', 'Everyone was out after'], results.map(({ name: change, seconds }) => [change, formatTime(seconds)]), 'What each assumption does to the answer'),
      questionList([
        { ask: 'Which change moved the answer the most? Why do you think so?', note: teacher('Answer', `“${biggest.name}” moved it by ${Math.round(Math.abs(biggest.seconds - usual.seconds))} seconds here. In another building it could be a different one.`) },
        { ask: 'Write one sentence that gives an answer from the table together with what it assumes.', note: teacher('Example', `If people walk ${MODEL_SAYS[1].match(/[\d.]+/)[0]} meters a second and everyone hears the alarm, this building is empty after ${formatTime(usual.seconds)}.`) },
      ]),
      element('p', 'With a screen, open the lesson called What a model assumes and try your own numbers.', 'no-print')];
  },
  design({ building }) {
    const model = sample(building);
    const walks = walkTable(model.school);
    const longer = walks.filter(({ isLonger }) => isLonger).map(({ room }) => room);
    return [mapOf(model, `${model.name}. The map marks which exits have steps.`),
      table(['Room', 'Walk to the nearest exit', 'Walk with no steps'], walks.map(({ room, nearest, stepFree }) => [room, nearest, stepFree]), 'How far each room is from a way out'),
      questionList([
        { ask: 'Circle every room where the walk with no steps is longer. Who does that matter to?', note: teacher('Answer', `${longer.join(', ')}. It matters to wheelchair users, and also to anyone with crutches, a stroller, a sore knee or a heavy cart.`) },
        { ask: 'Change one thing on the plan so that everybody can use the same way out. What did you change?', note: teacher('Teacher’s notes', 'A ramp beside the steps, or moving the step-free exit. There’s no single right answer. Ask what each choice costs and who it helps.') },
      ]),
      element('h3', 'Talk about it'), questionList(DESIGN_QUESTIONS.map(({ ask, notes }) => ({ ask, note: teacher('Teacher’s notes', notes) })), 1)];
  },
  reading() {
    const { name, school } = sample('learning-center');
    const run = recordDrill({ school, closedExits: [], wheelchairCount: WHEELCHAIRS, seed: SEED });
    return [lineChart([{ name: '', points: run.points, people: run.people }]), element('p', `People out over time in “${name}”, a made-up building.`, 'hint'),
      questionList(readingQuestions(run).map(({ ask, answer }) => ({ ask, note: teacher('Answer', answer) })))];
  },
  symbols() {
    const list = element('ul', '', 'symbol-sheet');
    list.append(...PLAN_SYMBOLS.map((symbol) => {
      const item = element('li');
      const words = element('div');
      words.append(element('span', 'Name'), writingLine(), element('span', 'What it tells you'), writingLine(), teacher(symbol.name, symbol.means));
      item.append(symbolPicture(symbol, SYMBOL_SIZE), words);
      return item;
    }));
    return [list];
  },
  words() {
    const list = element('dl', '', 'word-list');
    list.append(...VOCABULARY.flatMap(([word, meaning]) => [element('dt', word), element('dd', meaning)]));
    return [list, element('p', 'Pick three words. Use each one in a sentence about a building you made up.'), writingLine(), writingLine(), writingLine()];
  },
  reflect: () => [questionList(REFLECTIONS.map(({ ask, notes }) => ({ ask, note: teacher('Teacher’s notes', notes) })))],
};

export const buildPage = (page) => BUILD[page.id](page);
