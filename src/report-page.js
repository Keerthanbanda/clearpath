// The report center: makes a drill report for a model and keeps the old ones.
import { CROWDS, lessonsFrom } from './exit-test.js';
import { recordDrill } from './drill.js';
import { downloadText } from './download.js';
import { element, formatTime } from './format.js';
import { EVERY_LESSON, lessonsDone } from './lesson-list.js';
import { lineChart } from './line-chart.js';
import { countTo } from './motion.js';
import { assumptionsOf } from './observations.js';
import { finishedLessons } from './progress.js';
import { showReportList } from './report-list.js';
import { DONE, play as playSound } from './sound.js';
import { fillModelPicker, openCurrent, projects } from './store.js';
import { pictureOf } from './thumbnail.js';
import { walkBars, walkKey } from './walk-bars.js';
import { walksFrom } from './walks.js';

const WHEELCHAIRS = 4;
const FARTHEST_SHOWN = 5; // rooms
const SAME_WALK = 1; // meters
const USUAL_SIMULATIONS = 200; // about how many the planner runs, for the progress bar
const EXIT_SHARE = 0.25; // of the progress bar
const $ = (id) => document.getElementById(id);
const { project, school } = openCurrent();
const address = new URLSearchParams(location.search);
const exitName = (id) => school.exits.find((exit) => exit.id === id)?.name ?? 'an exit that was removed';
const seconds = (value) => `${Math.round(value)} ${Math.round(value) === 1 ? 'second' : 'seconds'}`;
const savedReports = () => projects.get(project.id)?.reports ?? [];

function resultRow(label, result, slowest, open) {
  const change = Math.round(result.seconds) - Math.round(open.seconds);
  const left = result.stranded - open.stranded;
  const row = element('tr');
  const head = element('th', label);
  head.scope = 'row';
  const bar = element('i', '', 'bar');
  bar.style.setProperty('--share', result.seconds / slowest);
  const time = element('td');
  time.append(element('b', result.timedOut ? 'Over 20:00' : formatTime(result.seconds)), bar);
  const text = result === open ? '' : left > 0 ? `${left} had no way out`
    : change === 0 ? 'No change' : `${seconds(Math.abs(change))} ${change > 0 ? 'slower' : 'faster'}`;
  row.append(head, time, element('td', text, left > 0 ? 'left-behind' : ''));
  return row;
}

// One crowd can be much slower than the next, so draw the one closest to the average.
function typicalDrill(average) {
  const drills = CROWDS.map((seed) => recordDrill({ school, wheelchairCount: WHEELCHAIRS, seed }));
  const distance = ({ seconds }) => Math.abs(seconds - average);
  return drills.reduce((best, drill) => (distance(drill) < distance(best) ? drill : best));
}

function showExits(exits) {
  const { open, blocked } = exits;
  const slowest = Math.max(open.seconds, ...blocked.map((b) => b.seconds));
  countTo($('open-time'), open.seconds, formatTime);
  $('exit-rows').replaceChildren(resultRow('All exits open', open, slowest, open),
    ...blocked.map((result) => resultRow(`${result.exit} closed`, result, slowest, open)));
  $('lessons').replaceChildren(...lessonsFrom(exits).map((text) => element('li', text)));
  const { points, people } = typicalDrill(open.seconds);
  $('chart').replaceChildren(lineChart([{ name: '', points, people }]), element('p', `One of the ${CROWDS.length} crowds, the closest to the average. An illustration, not a prediction.`, 'hint'));
  $('exit-results').hidden = false;
}

function showPlan(found) {
  $('plan-box').hidden = false;
  if (!found.helps) {
    $('plan-headline').textContent = 'The nearest exits already work well.';
    $('plan-note').textContent = `ClearPath tried ${found.simulations} drills and found nothing faster.`;
    $('plan-list').replaceChildren();
    return;
  }
  const moved = Object.keys(found.plan).filter((room) => found.plan[room] !== found.nearest[room]);
  $('plan-headline').textContent = `Sharing the exits differently saves ${seconds(found.before - found.after)}.`;
  $('plan-note').textContent = `Only ${moved.length} ${moved.length === 1 ? 'room changes' : 'rooms change'} exits. The average drops from ${formatTime(found.before)} to ${formatTime(found.after)} across ${found.testCrowds} new crowds.`;
  $('plan-list').replaceChildren(...moved.map((room) => {
    const item = element('li');
    item.append(element('b', room), element('span', `${exitName(found.plan[room])}, not the ${exitName(found.nearest[room])}`));
    return item;
  }));
}

function showAccess() {
  const walks = walksFrom(school);
  const longer = walks.filter(({ extra }) => extra > SAME_WALK);
  const noWay = walks.some(({ stepFree }) => !Number.isFinite(stepFree));
  $('access-text').textContent = noWay ? 'This building has no exit without steps, so a wheelchair user can’t leave by themselves in this model.'
    : longer.length === 0 ? 'Every room has the same walk to an exit with or without steps.'
      : `From ${longer.length} of ${walks.length} rooms, the nearest exit without steps is farther than the nearest exit.${longer.length > FARTHEST_SHOWN ? ` These ${FARTHEST_SHOWN} have the biggest difference.` : ''}`;
  $('access-bars').replaceChildren(walkKey(), walkBars([...walks].sort((a, b) => b.extra - a.extra).slice(0, FARTHEST_SHOWN)));
}

function showLessons() {
  const done = lessonsDone(finishedLessons());
  $('lessons-note').textContent = done.length > 0 ? `${done.length} of ${EVERY_LESSON.length}, up to today.` : 'None yet. Finished lessons from the Learning Lab show up here.';
  $('lessons-done').replaceChildren(...done.map(({ title, idea }) => {
    const item = element('li');
    item.append(element('b', `${title}. `), idea);
    return item;
  }));
}

function showScenario({ crowds, blocked }) {
  const drills = crowds * (blocked.length + 1);
  $('scenario').textContent = `The scenario: an alarm sounds while every room is full. Everyone walks to the nearest exit they can use. The drill ran ${drills} times, with ${crowds} different crowds for each setup.`;
}

// The same numbers as the table, for a spreadsheet.
function toSpreadsheet({ open, blocked }) {
  const quote = (text) => `"${text.replaceAll('"', '""').replace(/^[=+@-]/, "'$&")}"`;
  const row = (name, result) => [quote(name), Math.round(result.seconds), result.stranded].join(',');
  return ['Drill,Seconds until everyone is out,People with no way out', row('All exits open', open),
    ...blocked.map((result) => row(`${result.exit} closed`, result))].join('\n');
}

function showReport(report) {
  $('save').hidden = false;
  $('save').onclick = () => downloadText('clearpath-report.csv', toSpreadsheet(report.exits));
  $('start').hidden = true;
  $('working').hidden = true;
  $('report').hidden = false;
  $('print').hidden = false;
  $('made').textContent = `Made ${new Date(report.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' })}`;
  // The map may have been edited since. The old numbers would then be about a different building.
  $('outdated').hidden = report.mapVersion === undefined || report.mapVersion === JSON.stringify(project.blueprint).length;
  showScenario(report.exits);
  showExits(report.exits);
  showAccess();
  showLessons();
  $('assumptions').replaceChildren(...assumptionsOf().map((text) => element('li', text)));
  showPlan(report.plan);
  showList(report.id);
}

function showList(current) {
  const parts = { box: $('saved'), list: $('saved-reports'), search: $('find-report'), order: $('report-order'), building: $('report-building'), none: $('no-match') };
  showReportList(parts, projects, {
    project: project.id, current,
    onDelete: ({ id, projectId }) => { if (id === current && projectId === project.id) location.search = `?project=${project.id}`; },
  });
}

function make() {
  $('start').hidden = true;
  $('report').hidden = true;
  $('working').hidden = false;
  const worker = new Worker(new URL('./report-worker.js', import.meta.url), { type: 'module' });
  let exits;
  worker.onmessage = ({ data }) => {
    if (data.exits) exits = data.exits;
    else if (data.plan) {
      worker.terminate();
      projects.addReport(project.id, { exits, plan: data.plan, mapVersion: JSON.stringify(project.blueprint).length });
      if (data.plan.helps) projects.update(project.id, { plan: data.plan.plan });
      showReport(savedReports()[0]);
      playSound(DONE);
    } else if (data.step === 'exits') {
      $('working-text').textContent = `Closing one exit at a time. ${data.done} of ${data.total} drills run.`;
      $('working-bar').value = (data.done / data.total) * EXIT_SHARE;
    } else {
      $('working-text').textContent = `Looking for a better way to share the exits. ${data.done} drills run.`;
      $('working-bar').value = EXIT_SHARE + (1 - EXIT_SHARE) * Math.min(data.done / USUAL_SIMULATIONS, 0.97);
    }
  };
  worker.onerror = () => {
    worker.terminate();
    $('working-text').textContent = 'The report stopped working. Refresh the page to try again.';
    $('working-bar').hidden = true;
  };
  worker.postMessage({ school, wheelchairCount: WHEELCHAIRS });
}

const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
$('model-name').textContent = project.name;
$('model-facts').textContent = `${students} students, ${school.rooms.length} rooms, ${school.exits.length} ${school.exits.length === 1 ? 'exit' : 'exits'}, ${WHEELCHAIRS} wheelchair users. A made-up building.`;
$('model-picture').src = pictureOf(school, { width: 1100, height: 700 });
$('print').addEventListener('click', () => window.print());
document.querySelectorAll('[data-make]').forEach((button) => button.addEventListener('click', make));
fillModelPicker($('model'), project);
showList(null);
const chosen = savedReports().find(({ id }) => id === address.get('report')) ?? savedReports()[0];
if (chosen) showReport(chosen);
