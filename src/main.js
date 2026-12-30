import { createSampleSchool, placeName } from './school.js';
import { Simulation, TICK_SECONDS } from './simulation.js';
import { Renderer } from './renderer.js';
import { PlanPanel } from './plan-panel.js';
import { EditorPanel } from './editor-panel.js';
import { Curve } from './curve.js';
import { element, formatTime, symbol } from './format.js';

const MAX_FRAME_SECONDS = 0.1; // stops a jump after the tab was hidden
const $ = (id) => document.getElementById(id);

const sampleSchool = createSampleSchool();
let school = sampleSchool;
const renderer = new Renderer($('map'), school);
const curve = new Curve();

let closedExits = new Set();
let simulation;
let playing = false;
let changedMidRun = false;
let usedPlan = false;
let results = [];
let lastRunFinished = false;
let leftoverSeconds = 0;
let lastFrame = performance.now();

const runInProgress = () => simulation.seconds > 0 && !simulation.done;
const getSetup = () => ({
  closedExits: [...closedExits],
  wheelchairCount: Number($('wheelchairs').value),
});
const planPanel = new PlanPanel(school, {
  getSetup,
  onPlanChange: resetRun,
  onPlanFound: () => { if (!runInProgress()) resetRun(); }, // don't interrupt a run
});
let planSetup = '';

function resetRun() {
  const setup = JSON.stringify(getSetup());
  if (setup !== planSetup) {
    planPanel.clear();
    planSetup = setup;
  }
  usedPlan = planPanel.usingPlan;
  simulation = new Simulation({
    school,
    ...getSetup(),
    plan: planPanel.activePlan,
  });
  playing = false;
  changedMidRun = false;
  leftoverSeconds = 0;
  renderer.reset();
  renderer.setPlanChanges(usedPlan ? planPanel.changes : []);
  curve.start(simulation.students.length, lastRunFinished);
  lastRunFinished = false;
  updateReadout();
}

function toggleExit(id) {
  closedExits = new Set(closedExits.has(id)
    ? [...closedExits].filter((other) => other !== id)
    : [...closedExits, id]);
  if (!runInProgress()) {
    resetRun();
  } else {
    changedMidRun = true;
    if (planPanel.searching) planPanel.clear(); // that search is now out of date
    simulation.setClosedExits([...closedExits]);
    if (simulation.done) finishRun();
  }
  showExits();
  updateReadout();
}

function togglePlay() {
  if (simulation.done) resetRun();
  playing = !simulation.done && !playing;
  updateReadout();
}

function finishRun() {
  playing = false;
  lastRunFinished = true;
  const blocked = school.exits.filter((e) => closedExits.has(e.id)).map((e) => e.name);
  results = [{
    ...simulation.result(),
    usedPlan,
    title: blocked.length ? `${blocked.join(' + ')} blocked` : 'all exits open',
    changedMidRun,
  }, ...results];
  showResults();
}

function updateReadout() {
  const stranded = simulation.count('stranded');
  $('clock').textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
  $('inside').textContent = simulation.count('inside') + stranded;
  $('safe').textContent = simulation.count('safe');
  $('stranded').textContent = stranded;
  $('stranded-box').hidden = stranded === 0;
  $('play').classList.toggle('running', playing);
  $('play').textContent = playing ? 'Pause'
    : simulation.done ? 'Run again'
    : simulation.seconds > 0 ? 'Resume' : 'Sound the alarm';
}

function showExits() {
  school.exits.forEach((exit) => {
    const blocked = closedExits.has(exit.id);
    const button = $(`exit-${exit.id}`);
    button.setAttribute('aria-pressed', String(blocked));
    button.querySelector('use').setAttribute('href', blocked ? '#cross' : '#runner');
    button.querySelector('small').textContent = blocked ? 'Blocked'
      : exit.stepFree ? 'Step-free' : 'Has steps';
  });
}

function createExitButtons() {
  $('exits').replaceChildren(...school.exits.map((exit) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = `exit-${exit.id}`;
    button.className = 'exit';
    const name = document.createElement('span');
    name.textContent = exit.name;
    name.append(document.createElement('small'));
    button.append(symbol('runner'), name, document.createElement('i'));
    button.addEventListener('click', () => toggleExit(exit.id));
    return button;
  }));
}

function showResults() {
  $('results-box').hidden = results.length === 0;
  $('results').replaceChildren(...results.map((run, i) => {
    const item = document.createElement('li');
    const time = document.createElement('strong');
    time.textContent = run.safe > 0 ? formatTime(run.seconds) : 'Nobody out';
    time.className = run.safe > 0 ? '' : 'nobody';
    item.append(time, element('span', (run.usedPlan ? 'ClearPath plan, ' : 'Nearest exit, ')
      + run.title + (run.changedMidRun ? ' (changed mid-run)' : ''), 'title'));

    const previous = results[i + 1];
    const change = previous ? Math.round(run.seconds) - Math.round(previous.seconds) : 0;
    if (change !== 0 && run.safe > 0 && previous.safe > 0) {
      item.append(element('span', `${Math.abs(change)}s ${change > 0 ? 'slower' : 'faster'} than the run before`,
        change > 0 ? 'slower' : 'faster'));
    }
    if (run.jam.personSeconds > 0) {
      item.append(element('span', `Worst jam: ${placeName(school, run.jam.x, run.jam.y)}`));
    }
    if (run.stranded > 0) item.append(element('span', `${run.stranded} students had no way out`, 'left-behind'));
    if (run.timedOut) item.append(element('span', 'Stopped after 20 minutes with students still inside', 'left-behind'));
    return item;
  }));
}

function frame(now) {
  const elapsed = Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);
  lastFrame = now;
  let simulated = 0;
  if (playing) {
    simulated = elapsed * Number(document.querySelector('input[name="speed"]:checked').value);
    leftoverSeconds += simulated;
    while (leftoverSeconds >= TICK_SECONDS && !simulation.done) {
      simulation.step();
      leftoverSeconds -= TICK_SECONDS;
    }
    curve.add(simulation.seconds, simulation.count('safe'));
    if (simulation.done) finishRun();
    updateReadout();
  }
  renderer.draw(simulation, closedExits, simulated, now);
  requestAnimationFrame(frame);
}

$('play').addEventListener('click', togglePlay);
$('reset').addEventListener('click', resetRun);
$('wheelchairs').addEventListener('input', () => {
  $('wheelchairs-value').textContent = $('wheelchairs').value;
  resetRun();
});
$('map').addEventListener('click', (event) => {
  const exit = renderer.exitAt(event.clientX, event.clientY);
  if (exit) toggleExit(exit.id);
});
$('map').addEventListener('pointermove', (event) => {
  $('map').style.cursor = renderer.exitAt(event.clientX, event.clientY) ? 'pointer' : 'default';
});
window.addEventListener('resize', () => renderer.resize());

function loadSchool(newSchool) {
  school = newSchool;
  closedExits = new Set();
  results = [];
  lastRunFinished = false;
  curve.clearAll();
  renderer.setSchool(school);
  planPanel.setSchool(school);
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  $('tagline').textContent = `${school === sampleSchool ? 'Sample school' : 'Your school'}, ${students} students`;
  $('back-to-sample').hidden = school === sampleSchool;
  createExitButtons();
  resetRun();
  showExits();
  showResults();
}

function showEditor(open) {
  playing = false;
  $('editor').hidden = !open;
  $('simulator').hidden = open;
  $('open-editor').textContent = open ? 'Back to the simulation'
    : school === sampleSchool ? 'Use your own floor plan' : 'Edit the map';
  if (open) {
    editorPanel.editor.render();
  } else {
    renderer.resize();
    updateReadout();
  }
}

const editorPanel = new EditorPanel({
  onRun: (newSchool) => {
    loadSchool(newSchool);
    showEditor(false);
    window.scrollTo(0, 0);
  },
});
$('open-editor').addEventListener('click', () => showEditor($('editor').hidden));
$('back-to-sample').addEventListener('click', () => {
  loadSchool(sampleSchool);
  showEditor(false);
});

loadSchool(sampleSchool);
requestAnimationFrame(frame);
