// The Classroom Hub: pick lessons and get a guide to teach from.
import { element } from './format.js';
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

function show() {
  const chosen = LESSONS.filter(({ id }) => $(`pick-${id}`).checked);
  const minutes = MINUTES.start + chosen.length * MINUTES.lesson + MINUTES.end;
  $('guide').classList.toggle('with-notes', $('notes').checked);
  $('guide-length').textContent = chosen.length === 0 ? 'Pick at least one lesson.' : `About ${minutes} minutes. Our estimate, so try it once first.`;
  $('print').disabled = chosen.length === 0;
  $('guide-steps').replaceChildren(
    step(MINUTES.start, 'Before you start', element('p', 'Say that the buildings are made up and nobody in the simulation is real. Some students have been through a real emergency. Tell them they can step out.')),
    ...chosen.map(lessonStep),
    step(MINUTES.end, 'Finish', element('p', 'Ask what a real crowd does that this model leaves out. Then point to your school’s own plan, which is the one to follow.')),
  );
}

$('picks').append(...LESSONS.map(({ id, title }, i) => {
  const label = element('label', '', 'check');
  const input = Object.assign(document.createElement('input'), { type: 'checkbox', id: `pick-${id}`, checked: i < 2 });
  label.append(input, element('span', title));
  return label;
}));
$('picks').addEventListener('change', show);
$('notes').addEventListener('change', show);
$('print').addEventListener('click', () => window.print());
show();
