// The Learning Lab: basics, drill lessons (predict, run, see) and the quiz.
import { ACTIVITIES } from './activities.js';
import { showActivity } from './activity-view.js';
import { Duel } from './duel.js';
import { element, formatTime, showFilled } from './format.js';
import { LESSONS } from './lessons.js';
import { lineChart } from './line-chart.js';
import { measure } from './measure.js';
import { countTo } from './motion.js';
import { finishLesson, finishedLessons } from './progress.js';
import { showQuiz } from './quiz-view.js';
import { showReview } from './review-view.js';
import { readScores } from './quiz.js';
import { DONE, play as playSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const duel = new Duel($('duel'), ['Before', 'After'], { onDone: showResults });
let lesson;
let setups;
let choice = null;
let results = null;
let finished = finishedLessons();

const ALL = [...ACTIVITIES, ...LESSONS];
const CHECK = { id: 'check', title: 'Before and after' };
const REVIEW = { id: 'review', title: 'Review finished lessons' };

function listItem(one, mark, note) {
  const item = element('li');
  const link = element('a');
  link.href = `#${one.id}`;
  if (one === lesson) link.setAttribute('aria-current', 'true');
  link.append(element('b', mark), element('span', one.title), element('small', note));
  item.append(link);
  return item;
}

function showList() {
  const left = ALL.filter(({ id }) => !finished.has(id));
  const done = ALL.length - left.length;
  $('progress').textContent = done === ALL.length ? 'All done. Nice work.' : `${done} of ${ALL.length} done`;
  Object.assign($('progress-bar'), { max: ALL.length, value: done });
  const next = left.find((one) => one !== lesson) ?? null;
  $('continue').hidden = done === 0 || !next || Boolean(lesson && !finished.has(lesson.id) && ALL.includes(lesson));
  if (next) { $('continue').href = `#${next.id}`; $('continue').firstChild.textContent = `Continue: ${next.title}`; }
  const items = ALL.map((one, i) => listItem(one, i + 1, finished.has(one.id) ? 'Done' : ''));
  $('basics').replaceChildren(...items.slice(0, ACTIVITIES.length));
  $('lessons').replaceChildren(...items.slice(ACTIVITIES.length));
  const { before, after } = readScores();
  $('check-list').replaceChildren(listItem(REVIEW, '↺', ''), listItem(CHECK, '?', after !== null ? 'Done' : before !== null ? 'Again?' : 'Optional'));
}

function open(id) {
  const activity = ACTIVITIES.find((one) => one.id === id);
  const isDrill = !activity && id !== CHECK.id && id !== REVIEW.id;
  if (!isDrill) duel.player.playing = false;
  $('activity').hidden = isDrill;
  $('drill-lesson').hidden = !isDrill;
  if (isDrill) { openDrill(id); return; }
  lesson = activity ?? (id === REVIEW.id ? REVIEW : CHECK);
  if (activity) {
    const next = ALL[ALL.indexOf(activity) + 1];
    showActivity($('activity'), activity, { next, onFinish: () => { finished = finishLesson(activity.id); showList(); playSound(DONE); } });
  } else if (lesson === REVIEW) showReview($('activity'));
  else showQuiz($('activity'));
  showList();
}

function openDrill(id) {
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
  finished = finishLesson(lesson.id);
  showList();
  playSound(DONE);
}

$('run').addEventListener('click', run);
$('finish').addEventListener('click', () => duel.finish());
$('again').addEventListener('click', () => open(lesson.id));
const openFromAddress = () => open(location.hash.slice(1) || ACTIVITIES[0].id);
window.addEventListener('hashchange', () => {
  openFromAddress();
  window.scrollTo(0, 0);
});
openFromAddress();
showFilled();
