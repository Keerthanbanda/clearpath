// The Classroom Hub: a guide to teach from, handouts to print, and a student view.
import { element } from './format.js';
import { HANDOUTS } from './handout-view.js';
import { LESSONS } from './lessons.js';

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

function buildGuide() {
  const chosen = chosenLessons();
  const minutes = MINUTES.start + chosen.length * MINUTES.lesson + MINUTES.end;
  $('guide-length').textContent = chosen.length === 0 ? 'Pick at least one lesson.' : `About ${minutes} minutes. Our estimate, so try it once first.`;
  const steps = element('ol');
  steps.id = 'guide-steps';
  steps.append(
    step(MINUTES.start, 'Before you start', element('p', 'Say that the buildings are made up and nobody in the simulation is real. Some students have been through a real emergency. Tell them they can step out.')),
    ...chosen.map(lessonStep),
    step(MINUTES.end, 'Finish', element('p', 'Ask what a real crowd does that this model leaves out. Then point to your school’s own plan, which is the one to follow.')),
  );
  return [steps];
}

const GUIDE = { id: 'guide', name: 'Class guide', title: 'How crowds leave a building', intro: 'A class guide from ClearPath. Every building in it is made up.', build: buildGuide };
const ROLES = {
  teacher: { lead: 'A guide to teach from, and pages to hand out. Pick one and print it.', pages: [GUIDE, ...HANDOUTS], title: 'More to hand out', more: [
    ['worksheet.html', 'Building worksheet', 'Your model’s map with questions and an answer key'],
    ['posters.html', 'Practice posters', 'One for each room of a made-up building'],
    ['report.html', 'Drill report', 'What happens when each exit closes']] },
  student: { lead: 'Practice pages you can do on paper, and things to try on the screen.', pages: HANDOUTS, title: 'Try it on the screen', more: [
    ['learn.html#check', 'Five-question quiz', 'Take it before and after. Your score stays in this browser.'],
    ['learn.html', 'Lessons', 'Guess first, then let the drill check you'],
    ['studio.html', 'Draw a building', 'Make one up and see how people leave']] },
};
let role = 'teacher';
let pageId = GUIDE.id;

function show() {
  const { pages } = ROLES[role];
  const page = pages.find(({ id }) => id === pageId) ?? pages[0];
  const isGuide = page === GUIDE;
  const hasNotes = role === 'teacher';
  $('for-guide').hidden = !isGuide;
  $('notes-row').hidden = !hasNotes || page.id === 'words'; // that page has nothing to hide
  $('guide').classList.toggle('with-notes', hasNotes && $('notes').checked);
  $('print').disabled = isGuide && chosenLessons().length === 0;
  $('sheet-name').textContent = page.title;
  $('sheet-intro').textContent = page.intro;
  $('sheet-body').replaceChildren(...page.build());
}

function showRole() {
  const { lead, pages, title, more } = ROLES[role];
  if (!pages.some(({ id }) => id === pageId)) pageId = pages[0].id;
  $('hub-lead').textContent = lead;
  $('pages').replaceChildren($('pages').firstElementChild, ...pages.map(({ id, name }) => {
    const label = element('label');
    label.append(Object.assign(document.createElement('input'), { type: 'radio', name: 'page', value: id, checked: id === pageId }), element('span', name));
    return label;
  }));
  $('more-title').textContent = title;
  $('more').replaceChildren(...more.map(([href, name, about]) => {
    const item = element('li');
    item.append(Object.assign(element('a', name), { href }), element('span', about));
    return item;
  }));
  show();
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
showRole();
