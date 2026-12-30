// The safety report: tests every exit, then looks for a faster plan.
import { adviceFrom } from './exit-test.js';
import { element, formatTime } from './format.js';
import { SAMPLE_WHEELCHAIRS } from './sample-plan.js';
import { loadSchool, saveName, savePlan } from './saved-school.js';

const USUAL_SIMULATIONS = 200; // about how many the planner runs, for the progress bar
const EXIT_SHARE = 0.25; // of the progress bar
const $ = (id) => document.getElementById(id);
const { school, name } = loadSchool();
const exitName = (id) => school.exits.find((exit) => exit.id === id).name;
const seconds = (value) => `${Math.round(value)} second${Math.round(value) === 1 ? '' : 's'}`;

function showFacts() {
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  const today = new Date().toLocaleDateString('en-US', { dateStyle: 'long' });
  $('school-name').value = name;
  $('school-facts').textContent = `${students} students, ${school.rooms.length} rooms, `
    + `${school.exits.length} ${school.exits.length === 1 ? 'exit' : 'exits'}. ${SAMPLE_WHEELCHAIRS} wheelchair users. ${today}`;
}

function resultRow(label, result, slowest, open) {
  const change = Math.round(result.seconds - open.seconds);
  const left = result.stranded - open.stranded;
  const row = element('tr');
  const head = element('th', label);
  head.scope = 'row';
  const bar = element('i', '', left > 0 || change > 0 ? 'bar worse-bar' : 'bar');
  bar.style.width = `${(result.seconds / slowest) * 100}%`;
  const time = element('td');
  time.append(element('b', result.timedOut ? 'Over 20:00' : formatTime(result.seconds)), bar);
  const text = result === open ? '' : left > 0 ? `${left} can’t get out`
    : change === 0 ? 'No change' : `${seconds(Math.abs(change))} ${change > 0 ? 'slower' : 'faster'}`;
  row.append(head, time, element('td', text, left > 0 || change > 0 ? 'worse' : 'same'));
  return row;
}

function showExits(report) {
  const { open, blocked } = report;
  const worst = blocked[0];
  const slowest = Math.max(open.seconds, ...blocked.map((b) => b.seconds));
  const left = worst.stranded - open.stranded;
  $('headline').textContent = left > 0 ? `The ${worst.exit} is the one you can’t lose.`
    : worst.slower >= 1 ? `The ${worst.exit} matters most.` : 'No single exit slows this school down.';
  $('headline-note').textContent = left > 0
    ? `With it blocked, ${left} ${left === 1 ? 'person has' : 'people have'} no way out.`
    : `With it blocked, the last person gets out at ${formatTime(worst.seconds)} instead of ${formatTime(open.seconds)}.`;
  $('exit-rows').replaceChildren(resultRow('Nothing', open, slowest, open),
    ...blocked.map((result) => resultRow(result.exit, result, slowest, open)));

  const faster = blocked.find((b) => b.slower <= -3 && b.stranded <= open.stranded);
  $('surprise').textContent = faster
    ? `Blocking the ${faster.exit} makes this school faster. That means too many people are using it, and a better plan can fix that without closing it.` : '';
  $('advice').replaceChildren(...adviceFrom(report).map((text) => element('li', text)));
  $('exit-results').hidden = false;
  $('advice-box').hidden = $('advice').children.length === 0;
}

function showPlan(found) {
  $('working').hidden = true;
  $('print').disabled = false;
  $('plan-box').hidden = false;
  if (!found.helps) {
    $('plan-headline').textContent = 'Your nearest exits already work well.';
    $('plan-note').textContent = `ClearPath tested ${found.simulations} evacuations and found nothing faster.`;
    return;
  }
  savePlan(found.plan);
  const moved = Object.keys(found.plan).filter((room) => found.plan[room] !== found.nearest[room]);
  $('plan-headline').textContent = `A faster plan saves ${seconds(found.before - found.after)}.`;
  $('plan-note').textContent = `Only ${moved.length} ${moved.length === 1 ? 'room changes' : 'rooms change'} exits. The average drops from ${formatTime(found.before)} to ${formatTime(found.after)} across ${found.testCrowds} new crowds.`;
  $('plan-list').replaceChildren(...moved.map((room) => {
    const item = element('li', room);
    item.append(element('span', `${exitName(found.plan[room])}, not the ${exitName(found.nearest[room])}`));
    return item;
  }));
}

function run() {
  const worker = new Worker(new URL('./report-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.exits) showExits(data.exits);
    else if (data.plan) {
      showPlan(data.plan);
      worker.terminate();
    } else if (data.step === 'exits') {
      $('working-text').textContent = 'Blocking each exit in turn…';
      $('working-bar').value = (data.done / data.total) * EXIT_SHARE;
    } else {
      $('working-text').textContent = `Looking for a faster plan… ${data.done} evacuations tested`;
      $('working-bar').value = EXIT_SHARE + (1 - EXIT_SHARE) * Math.min(data.done / USUAL_SIMULATIONS, 0.97);
    }
  };
  worker.onerror = (event) => {
    console.error('Report failed', event.message);
    $('working-text').textContent = 'The report stopped working. Refresh the page to try again.';
    $('working-bar').hidden = true;
  };
  worker.postMessage({ school, wheelchairCount: SAMPLE_WHEELCHAIRS });
}

$('school-name').addEventListener('change', (e) => saveName(e.target.value));
$('print').addEventListener('click', () => window.print());
showFacts();
run();
