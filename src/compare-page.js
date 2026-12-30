// The comparison studio: the same building and crowd, with two different setups.
import { Duel } from './duel.js';
import { addFire } from './fire.js';
import { element, formatTime } from './format.js';
import { lineChart } from './line-chart.js';
import { measure } from './measure.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { fillModelPicker, openCurrent } from './store.js';

const WHEELCHAIRS = 4;
const NOTICEABLE = 3; // seconds; less than this could just be the crowd
const $ = (id) => document.getElementById(id);
const { project, school, plan } = openCurrent();
const duel = new Duel($('duel'), ['Setup A', 'Setup B']);
const sides = ['a', 'b'].map((id) => createSide($(`side-${id}`), id));
let request = 0;

function slider(id, label, { min, max, step, value, text }) {
  const row = element('label', label, 'slider');
  const output = element('output', text(value));
  const input = Object.assign(document.createElement('input'), { type: 'range', id, min, max, step });
  input.value = value;
  input.addEventListener('input', () => { output.textContent = text(Number(input.value)); });
  row.append(output, input);
  return { row, input };
}

function createSide(box, id) {
  const exits = school.exits.map((exit) => {
    const label = element('label', '', 'check');
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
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

const readSetups = () => sides.map((read, i) => ({ name: `Setup ${'AB'[i]}`, options: read() }));

function prepare() {
  request += 1; // any answer still on its way is out of date
  duel.prepare(readSetups());
  $('comparison').hidden = true;
  $('status').textContent = '';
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

async function run() {
  prepare();
  const mine = request;
  const setups = readSetups();
  duel.play();
  $('status').textContent = 'Running five crowds through each setup…';
  try {
    const results = await measure(setups.map(({ options }) => options));
    if (mine !== request) return;
    const change = Math.round(results[1].seconds) - Math.round(results[0].seconds);
    $('status').textContent = '';
    $('comparison').hidden = false;
    $('difference').textContent = Math.abs(change) < NOTICEABLE ? 'Both setups take about the same time.'
      : `Setup ${change > 0 ? 'A' : 'B'} empties the building ${Math.abs(change)} seconds sooner.`;
    showTable(results);
    $('chart').replaceChildren(lineChart(results.map(({ points, people }, i) => ({ name: `Setup ${'AB'[i]}`, points, people }))));
  } catch (error) {
    $('status').textContent = error.message;
  }
}

fillModelPicker($('model'), project);
$('sides').addEventListener('change', prepare);
$('run').addEventListener('click', run);
prepare();
