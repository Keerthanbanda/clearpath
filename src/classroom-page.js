// The Classroom Hub: the teacher toolkit, with a class guide, activities to print and a student view.
import { element, showFilled } from './format.js';
import { buildPage } from './handout-view.js';
import { LESSONS } from './lessons.js';
import { KIT } from './toolkit.js';

const MINUTES = { start: 5, lesson: 9, end: 5 };
const $ = (id) => document.getElementById(id);

function step(minutes, title, ...parts) {
  const item = element('li');
  const words = element('div');
  words.append(element('h3', title), ...parts);
  item.append(element('b', `${minutes} min`), words);
  return item;
}

function lessonStep({ id, title, question, choices, why, talk }) {
  const list = element('ul', '', 'guesses');
  list.append(...choices.map(({ text }) => element('li', text)));
  const link = element('a', 'Open this lesson');
  link.href = `learn.html#${id}`;
  link.className = 'no-print';
  const answer = element('p', '', 'teacher-only');
  answer.append(element('strong', 'Why it happens: '), why);
  const ask = element('p');
  ask.append(element('strong', 'Then ask: '), talk);
  return step(MINUTES.lesson, title, element('p', question), list, element('p', 'Have everyone vote before you press Run.'), answer, ask, link);
}

const chosenLessons = () => LESSONS.filter(({ id }) => $(`pick-${id}`).checked);
const guideMinutes = () => MINUTES.start + chosenLessons().length * MINUTES.lesson + MINUTES.end;

function buildGuide() {
  const chosen = chosenLessons();
  const steps = element('ol');
  steps.id = 'guide-steps';
  steps.append(
    step(MINUTES.start, 'Before you start', element('p', 'Say that the buildings are made up and nobody in the simulation is real. Some students have been through a real emergency. Tell them they can step out.')),
    ...chosen.map(lessonStep),
    step(MINUTES.end, 'Finish', element('p', 'Ask what a real crowd does that this model leaves out. Then point to your school’s own plan, which is the one to follow.')),
  );
  return [steps];
}

const GUIDE = { id: 'guide', name: 'Class guide', title: 'How crowds leave a building', intro: 'A class guide from ClearPath. Every building in it is made up.',
  goal: 'Predict what a crowd will do, test it, and explain what happened.', needs: 'One screen for the class' };
const GROUPS = KIT.map((group, i) => (i === 0 ? { ...group, pages: [GUIDE, ...group.pages] } : group));
const ROLES = {
  teacher: { lead: 'Lessons, activities and pages to print, each with a goal and a length.', groups: GROUPS, title: 'More to hand out', more: [
    ['worksheet.html', 'Building worksheet', 'Your model’s map with questions and an answer key'],
    ['posters.html', 'Practice posters', 'One for each room of a made-up building'],
    ['report.html', 'Drill report', 'What happens when each exit closes']] },
  student: { lead: 'Practice pages you can do on paper, and things to try on the screen.', groups: KIT, title: 'Try it on the screen', more: [
    ['learn.html#check', 'Five-question quiz', 'Take it before and after. Your score stays in this browser.'],
    ['learn.html', 'Lessons', 'Guess first, then let the drill check you'],
    ['studio.html?new', 'Draw a building', 'Make one up and see how people leave']] },
};
const pagesOf = (one) => ROLES[one].groups.flatMap(({ pages }) => pages);
const minutesOf = (page) => page.minutes ?? guideMinutes();
let role = 'teacher';
let pageId = GUIDE.id;

// What it's for and how long it takes, at the top of every page.
function facts(page) {
  const list = element('dl', '', 'sheet-facts');
  list.append(...[['Time', `About ${minutesOf(page)} minutes`], ['Goal', page.goal], ['You need', page.needs]].map(([name, text]) => {
    const row = element('div');
    row.append(element('dt', name), element('dd', text));
    return row;
  }));
  return list;
}

function sheetOf(page) {
  const sheet = element('section', '', 'kit-page');
  sheet.append(element('h2', page.title), element('p', page.intro, 'sheet-intro'), facts(page), ...(page === GUIDE ? buildGuide() : buildPage(page)),
    element('footer', 'Made with ClearPath. For learning only. In a real emergency, follow your school’s plan.'));
  return sheet;
}

function show() {
  const page = pagesOf(role).find(({ id }) => id === pageId);
  const isGuide = page === GUIDE;
  const hasNotes = role === 'teacher';
  $('for-guide').hidden = !isGuide;
  $('notes-row').hidden = !hasNotes || page.id === 'words'; // that page has nothing to hide
  $('guide').classList.toggle('with-notes', hasNotes && $('notes').checked);
  $('print').disabled = isGuide && chosenLessons().length === 0;
  $('guide-length').textContent = chosenLessons().length === 0 ? 'Pick at least one lesson.' : `About ${guideMinutes()} minutes.`;
  $('sheets').replaceChildren(sheetOf(page));
  document.querySelectorAll('#pages small').forEach((small) => { small.textContent = `${minutesOf(pagesOf(role).find(({ id }) => id === small.dataset.page))} min`; });
}

function pick({ id, name }) {
  const label = element('label');
  const words = element('span', name);
  const small = element('small');
  small.dataset.page = id;
  words.append(small);
  label.append(Object.assign(document.createElement('input'), { type: 'radio', name: 'page', value: id, checked: id === pageId }), words);
  return label;
}

function showRole() {
  const { lead, groups, title, more } = ROLES[role];
  const pages = pagesOf(role);
  if (!pages.some(({ id }) => id === pageId)) pageId = pages[0].id;
  $('hub-lead').textContent = lead;
  $('pages').replaceChildren($('pages').firstElementChild, ...groups.flatMap(({ group, pages: inGroup }) => [element('h3', group), ...inGroup.map(pick)]));
  $('more-title').textContent = title;
  $('more').replaceChildren(...more.map(([href, name, about]) => {
    const item = element('li');
    item.append(Object.assign(element('a', name), { href }), element('span', about));
    return item;
  }));
  show();
}

// Puts every page on the sheet, each starting on its own piece of paper, and takes them off again.
async function printAll() {
  $('sheets').replaceChildren(...pagesOf(role).map(sheetOf));
  await Promise.all([...$('sheets').querySelectorAll('img')].map((image) => image.decode().catch(() => {}))); // a missing picture shouldn't stop the rest
  window.addEventListener('afterprint', show, { once: true });
  window.print();
}

$('picks').append(...LESSONS.map(({ id, title }, i) => {
  const label = element('label', '', 'check');
  const input = Object.assign(document.createElement('input'), { type: 'checkbox', id: `pick-${id}`, checked: i < 2 });
  label.append(input, element('span', title));
  return label;
}));
$('role').addEventListener('change', (e) => { role = e.target.value; showRole(); });
$('pages').addEventListener('change', (e) => { pageId = e.target.value; show(); });
$('picks').addEventListener('change', show);
$('notes').addEventListener('change', show);
$('print').addEventListener('click', () => window.print());
$('print-all').addEventListener('click', printAll);
showRole();
showFilled();
