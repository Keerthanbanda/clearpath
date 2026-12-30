// The comparison studio: the same building and crowd, with two different setups.
import { downloadText } from './download.js';
import { addFire } from './fire.js';
import { element, formatTime } from './format.js';
import { lineChart } from './line-chart.js';
import { measure } from './measure.js';
import { assumptionsOf, describeSetup, observe } from './observations.js';
import { registerCommands } from './palette.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { fillModelPicker, openCurrent } from './store.js';
import { TwinView } from './twin-view.js';

const WHEELCHAIRS = 4;
const NOTICEABLE = 3; // seconds; less than this could just be the crowd
const $ = (id) => document.getElementById(id);
const { project, school, plan } = openCurrent();
const twin = new TwinView($('twin'), $('playback'), { pickStyles: true });
const sides = ['a', 'b'].map((id) => createSide($(`side-${id}`), id));
let request = 0;
let lastResults = null;

function slider(id, label, { min, max, step, value, text }) {
  const row = element('label', label, 'slider');
  row.htmlFor = id; // or the label would belong to the number beside it
  const output = element('output', text(value));
  const input = Object.assign(document.createElement('input'), { type: 'range', id, min, max, step });
  input.value = value;
  input.addEventListener('input', () => { output.textContent = text(Number(input.value)); });
  row.append(output, input);
  return { row, input };
}

// Setup B starts with one exit closed, so the first comparison has something to show.
function createSide(box, id) {
  const closed = id === 'b' && school.exits.length > 1 ? school.exits.at(-1) : null;
  const exits = school.exits.map((exit) => {
    const label = element('label', '', 'check');
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: exit !== closed });
    label.append(input, element('span', exit.name));
    return { exit, input, label };
  });
  const group = element('fieldset');
  group.append(element('legend', 'Open exits'), ...exits.map(({ label }) => label));
  const fire = element('select');
  fire.append(new Option('No practice fire', ''), ...school.hallways.map((hall) => new Option(hall.name)));
  fire.setAttribute('aria-label', 'Practice fire in a hallway');
  const reaction = slider(`reaction-${id}`, 'Slowest room starts after', { min: 0, max: 60, step: 5, value: USUAL_ASSUMPTIONS.reactionSpread, text: (n) => `${n + 4} s` });
  const doors = slider(`doors-${id}`, 'People through each meter of door', { min: 0.8, max: 1.8, step: 0.1, value: USUAL_ASSUMPTIONS.doorFlow, text: (n) => `${n.toFixed(1)}/s` });
  box.append(group, fire, reaction.row, doors.row);
  let planBox = null;
  if (plan) {
    const label = element('label', '', 'check');
    planBox = Object.assign(document.createElement('input'), { type: 'checkbox' });
    label.append(planBox, element('span', 'Use the saved exit plan'));
    box.append(label);
  }
  return () => {
    const burning = addFire(school, fire.value);
    return {
      school: burning.school,
      fireCells: burning.cells,
      closedExits: exits.filter(({ input }) => !input.checked).map(({ exit }) => exit.id),
      wheelchairCount: WHEELCHAIRS,
      plan: planBox?.checked ? plan : {},
      assumptions: { reactionSpread: Number(reaction.input.value), doorFlow: Number(doors.input.value) },
    };
  };
}

const readSetups = () => sides.map((read) => read());

function prepare() {
  request += 1; // any answer still on its way is out of date
  twin.prepare(readSetups());
  $('comparison').hidden = true;
  $('status').textContent = '';
}

// The same numbers as the table, for a spreadsheet.
function toSpreadsheet([a, b]) {
  const row = (name, key) => `${name},${Math.round(a[key])},${Math.round(b[key])}`;
  return ['Average of 5 crowds,Setup A,Setup B', row('Seconds until everyone is out', 'seconds'), row('Seconds for the average person', 'averageSeconds'),
    row('Seconds for wheelchair users', 'stepFreeSeconds'), row('People with no way out', 'stranded')].join('\n');
}

function showTable(results) {
  const time = (n, { timedOut }) => (timedOut ? 'Over 20:00' : formatTime(n));
  const rows = [
    ['Until everyone is out', (r) => time(r.seconds, r)],
    ['Average person out', (r) => formatTime(r.averageSeconds)],
    ['Wheelchair users out', (r) => time(r.stepFreeSeconds, r)],
    ['People with no way out', (r) => String(r.stranded)],
  ];
  $('rows').replaceChildren(...rows.map(([name, read]) => {
    const row = element('tr');
    const head = element('th', name);
    head.scope = 'row';
    row.append(head, ...results.map((result) => element('td', read(result))));
    return row;
  }));
}

const listOf = (texts) => texts.map((text) => element('li', text));

function showNotes(setups, results) {
  $('compared').textContent = `${project.name}, ${results[0].people} people. Made up for practice.`;
  $('setups').replaceChildren(...setups.map((setup, i) => {
    const item = element('li');
    item.append(element('b', `Setup ${'AB'[i]}: `), `${describeSetup(setup, school)}.`);
    return item;
  }));
  $('observations').replaceChildren(...listOf(observe(setups, results, school)));
  // The two settings that can differ are listed with each setup above.
  $('assumptions').replaceChildren(...listOf([assumptionsOf()[0], ...assumptionsOf().slice(3)]));
}

async function run() {
  prepare();
  const mine = request;
  const setups = readSetups();
  twin.toggle();
  $('status').textContent = 'Running five crowds through each setup…';
  try {
    const results = await measure(setups);
    if (mine !== request) return;
    const change = Math.round(results[1].seconds) - Math.round(results[0].seconds);
    $('status').textContent = '';
    lastResults = results;
    $('comparison').hidden = false;
    $('difference').textContent = Math.abs(change) < NOTICEABLE ? 'On average, both setups take about the same time.'
      : `On average, setup ${change > 0 ? 'A' : 'B'} empties the building ${Math.abs(change)} seconds sooner.`;
    showTable(results);
    showNotes(setups, results);
    $('chart').replaceChildren(lineChart(results.map(({ points, people }, i) => ({ name: `Setup ${'AB'[i]}`, points, people }))));
  } catch (error) {
    $('status').textContent = error.message;
  }
}

fillModelPicker($('model'), project);
$('sides').addEventListener('change', prepare);
$('run').addEventListener('click', run);
$('print').addEventListener('click', () => window.print());
$('save').addEventListener('click', () => downloadText('clearpath-comparison.csv', toSpreadsheet(lastResults)));
$('layout').addEventListener('change', (e) => twin.share({ both: 50, a: 100, b: 0 }[e.target.value]));
$('zoom-in').addEventListener('click', () => twin.zoom(1.25));
$('zoom-out').addEventListener('click', () => twin.zoom(0.8));
$('face-forward').addEventListener('click', () => twin.resetCamera());
$('fullscreen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('twin-stage').requestFullscreen()));
registerCommands([
  { name: 'Run both setups', icon: 'play', run },
  { name: 'Reset both cameras', icon: 'reset', run: () => twin.resetCamera() },
]);
prepare();
