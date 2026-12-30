// The drill lab: predict, run, see.
import { Duel } from './duel.js';
import { element, formatTime } from './format.js';
import { LESSONS } from './lessons.js';
import { lineChart } from './line-chart.js';
import { measure } from './measure.js';
import { countTo } from './motion.js';
import { DONE, play as playSound } from './sound.js';

const FINISHED = 'clearpath-lessons';
const $ = (id) => document.getElementById(id);
const duel = new Duel($('duel'), ['Before', 'After'], { onDone: showResults });
let lesson;
let setups;
let choice = null;
let results = null;
let finished = readFinished();

function readFinished() {
  try {
    const saved = JSON.parse(localStorage.getItem(FINISHED));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function markFinished() {
  finished = new Set([...finished, lesson.id]);
  try {
    localStorage.setItem(FINISHED, JSON.stringify([...finished]));
  } catch { /* storage is off, so the check marks last until the page closes */ }
  showList();
}

function showList() {
  $('lessons').replaceChildren(...LESSONS.map((one, i) => {
    const item = element('li');
    const link = element('a');
    link.href = `#${one.id}`;
    if (one === lesson) link.setAttribute('aria-current', 'true');
    link.append(element('b', i + 1), element('span', one.title), element('small', finished.has(one.id) ? 'Done' : ''));
    item.append(link);
    return item;
  }));
}

function open(id) {
  lesson = LESSONS.find((one) => one.id === id) ?? LESSONS[0];
  setups = lesson.setups();
  choice = null;
  results = null;
  $('lesson-title').textContent = lesson.title;
  $('lesson-idea').textContent = lesson.idea;
  $('lesson-question').textContent = lesson.question;
  $('choices').replaceChildren(...lesson.choices.map(({ text }, i) => {
    const label = element('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'choice', value: i });
    input.addEventListener('change', () => {
      choice = i;
      $('run').disabled = false;
    });
    label.append(input, element('span', text));
    return label;
  }));
  $('run').disabled = true;
  $('run').hidden = false;
  $('finish').hidden = true;
  $('results').hidden = true;
  $('lesson-status').textContent = '';
  duel.prepare(setups);
  showList();
}

async function run() {
  const running = lesson;
  $('run').hidden = true;
  $('finish').hidden = false;
  $('choices').querySelectorAll('input').forEach((input) => { input.disabled = true; });
  duel.play();
  $('duel').scrollIntoView({ block: 'center' });
  try {
    const measured = await measure(setups.map(({ options }) => options));
    if (running !== lesson) return; // they moved on to another lesson
    results = measured;
    showResults();
  } catch (error) {
    $('lesson-status').textContent = error.message;
  }
}

// Shown once the drill has been watched and the average is ready.
function showResults() {
  if (!results || !duel.player.done || !$('results').hidden) return;
  const [before, after] = results.map((result) => result[lesson.measure]);
  const right = lesson.choices.findIndex(({ fits }) => fits(before, after));
  $('choices').querySelectorAll('label').forEach((label, i) => {
    label.className = i === right ? 'right' : i === choice ? 'wrong' : '';
  });
  $('finish').hidden = true;
  $('results').hidden = false;
  $('verdict').textContent = right === choice ? 'You called it.' : 'Not what you expected.';
  $('result-names').replaceChildren(...setups.map(({ name }, i) => {
    const box = element('div', '', `result result-${i}`);
    const number = element('b');
    countTo(number, [before, after][i], formatTime);
    box.append(number, element('span', name));
    return box;
  }));
  $('result-what').textContent = `${lesson.measure === 'stepFreeSeconds' ? 'Until every wheelchair user is out' : 'Until everyone is out'}, averaged over ${results[0].crowds} different crowds.`;
  $('chart').replaceChildren(lineChart(setups.map(({ name }, i) => ({ name, points: results[i].points, people: results[i].people }))));
  $('why').textContent = lesson.why;
  $('talk').textContent = lesson.talk;
  const next = LESSONS[(LESSONS.indexOf(lesson) + 1) % LESSONS.length];
  $('next').href = `#${next.id}`;
  $('next').querySelector('span').textContent = `Next: ${next.title}`;
  markFinished();
  playSound(DONE);
}

$('run').addEventListener('click', run);
$('finish').addEventListener('click', () => duel.finish());
$('again').addEventListener('click', () => open(lesson.id));
const openFromAddress = () => open(location.hash.slice(1));
window.addEventListener('hashchange', () => {
  openFromAddress();
  window.scrollTo(0, 0);
});
openFromAddress();
