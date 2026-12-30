// The simulator page: runs drills in the current practice model.
import { Curve } from './curve.js';
import { addFire } from './fire.js';
import { element, formatTime, symbol } from './format.js';
import { PlanPanel } from './plan-panel.js';
import { createRunList } from './run-list.js';
import { Simulation, TICK_SECONDS, USUAL_ASSUMPTIONS } from './simulation.js';
import { DONE, TAP, play as playSound } from './sound.js';
import { Stage } from './stage.js';
import { openCurrent, projects } from './store.js';

const MAX_FRAME_SECONDS = 0.1; // stops a jump after the tab was hidden
const $ = (id) => document.getElementById(id);
const SLIDERS = {
  'walk-speed': { key: 'walkSpeed', text: (n) => `${n.toFixed(1)} m/s` },
  reaction: { key: 'reactionSpread', text: (n) => `${n + 4} s` },
  'door-flow': { key: 'doorFlow', text: (n) => `${n.toFixed(1)}/s per meter` },
};

const { project, school } = openCurrent();
let activeSchool = school; // the school with any fire in it
const stage = new Stage(school, (id) => toggleExit(id));
const curve = new Curve();
const runList = createRunList(school);

let closedExits = new Set();
let simulation;
let playing = false;
let changedMidRun = false;
let usedPlan = false;
let lastRunFinished = false;
let leftoverSeconds = 0;
let lastFrame = performance.now();

const assumptions = () => Object.fromEntries(
  Object.entries(SLIDERS).map(([id, { key }]) => [key, Number($(id).value)]));
const isUsual = () => Object.entries(assumptions()).every(([key, value]) => value === USUAL_ASSUMPTIONS[key]);
const runInProgress = () => simulation.seconds > 0 && !simulation.done;
const getSetup = () => ({
  closedExits: [...closedExits],
  wheelchairCount: Number($('wheelchairs').value),
  assumptions: assumptions(),
});
const planPanel = new PlanPanel(school, {
  getSetup,
  onPlanChange: resetRun,
  onPlanFound: (plan) => {
    // Posters and worksheets use the plan for an ordinary day.
    if (closedExits.size === 0 && activeSchool === school && isUsual()) projects.update(project.id, { plan });
    if (!runInProgress()) resetRun(); // don't interrupt a drill
  },
});
let planSetup = '';

function resetRun() {
  const setup = JSON.stringify(getSetup());
  if (setup !== planSetup) {
    planPanel.clear();
    planSetup = setup;
  }
  usedPlan = planPanel.usingPlan;
  simulation = new Simulation({ school: activeSchool, ...getSetup(), plan: planPanel.activePlan });
  playing = false;
  changedMidRun = false;
  leftoverSeconds = 0;
  stage.reset();
  stage.setPlanChanges(usedPlan ? planPanel.changes : [], activeSchool);
  curve.start(simulation.students.length, lastRunFinished);
  lastRunFinished = false;
  updateReadout();
}

function toggleExit(id) {
  playSound(TAP);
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
  stage.skipAssembly();
  if (simulation.done) resetRun();
  playing = !simulation.done && !playing;
  updateReadout();
}

function finishRun() {
  playing = false;
  lastRunFinished = true;
  playSound(DONE);
  const closed = school.exits.filter((e) => closedExits.has(e.id)).map((e) => e.name);
  runList.add({
    ...simulation.result(),
    usedPlan,
    changedMidRun,
    title: (closed.length ? `${closed.join(' + ')} closed` : 'all exits open')
      + ($('fire').value ? `, fire in ${$('fire').value}` : '') + (isUsual() ? '' : ', changed assumptions'),
  });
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
    : simulation.done ? 'Run it again'
    : simulation.seconds > 0 ? 'Resume' : 'Start the drill';
}

function showExits() {
  school.exits.forEach((exit) => {
    const closed = closedExits.has(exit.id);
    const button = $(`exit-${exit.id}`);
    button.setAttribute('aria-pressed', String(closed));
    button.querySelector('use').setAttribute('href', closed ? '#cross' : '#runner');
    button.querySelector('small').textContent = closed ? 'Closed' : exit.stepFree ? 'Step-free' : 'Has steps';
  });
}

function createExitButtons() {
  $('exits').replaceChildren(...school.exits.map((exit) => {
    const button = element('button', '', 'exit');
    button.type = 'button';
    button.id = `exit-${exit.id}`;
    const name = element('span', exit.name);
    name.append(element('small'));
    button.append(symbol('runner'), name, element('i'));
    button.addEventListener('click', () => toggleExit(exit.id));
    return button;
  }));
}

// Pick someone far from an exit, so there is a walk to see.
function startWalk(seated = false) {
  if (simulation.done) resetRun();
  const inside = simulation.students.filter((s) => s.status === 'inside' && (!seated || s.wheelchair));
  if (inside.length === 0) return;
  const student = inside.reduce((far, s) => (s.route[s.cell] > far.route[far.cell] ? s : far));
  stage.skipAssembly();
  stage.walkWith(student);
  $('walk-note').textContent = `You’re leaving ${student.room} with ${student.wheelchair ? 'a wheelchair user' : 'a student'}.`;
  playing = true;
  updateReadout();
}

function showWalking() {
  const { walking } = stage;
  $('walk').setAttribute('aria-pressed', String(walking));
  $('walk').textContent = walking ? 'Stop walking' : 'Walk with a student';
  $('walk-note').hidden = !walking;
}

function showSliders() {
  Object.entries(SLIDERS).forEach(([id, { text }]) => { $(`${id}-value`).textContent = text(Number($(id).value)); });
  $('wheelchairs-value').textContent = $('wheelchairs').value;
  $('usual').hidden = isUsual();
}

function frame(now) {
  const elapsed = Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);
  lastFrame = now;
  let simulated = 0;
  if (playing) {
    const speed = stage.walking ? 1 : Number(document.querySelector('input[name="speed"]:checked').value);
    simulated = elapsed * speed;
    leftoverSeconds += simulated;
    while (leftoverSeconds >= TICK_SECONDS && !simulation.done) {
      simulation.step();
      leftoverSeconds -= TICK_SECONDS;
    }
    curve.add(simulation.seconds, simulation.count('safe'));
    if (simulation.done) finishRun();
    updateReadout();
  }
  stage.draw(simulation, closedExits, simulated, now);
  $('skip-build').hidden = !stage.assembling;
  if (stage.walking !== ($('walk').getAttribute('aria-pressed') === 'true')) showWalking();
  requestAnimationFrame(frame);
}

function listen() {
  $('play').addEventListener('click', togglePlay);
  $('reset').addEventListener('click', resetRun);
  ['wheelchairs', ...Object.keys(SLIDERS)].forEach((id) => $(id).addEventListener('input', () => {
    showSliders();
    resetRun();
  }));
  $('usual').addEventListener('click', () => {
    Object.entries(SLIDERS).forEach(([id, { key }]) => { $(id).value = USUAL_ASSUMPTIONS[key]; });
    showSliders();
    resetRun();
  });
  $('fire').addEventListener('change', () => {
    const { school: burning, cells } = addFire(school, $('fire').value);
    activeSchool = burning;
    stage.setFire(cells);
    planPanel.setSchool(activeSchool);
    resetRun();
  });
  $('view-switch').addEventListener('change', (e) => stage.show(e.target.value));
  $('walk').addEventListener('click', () => (stage.walking ? stage.stopWalking() : startWalk()));
  $('names').addEventListener('click', () => {
    const shown = $('names').getAttribute('aria-pressed') !== 'true';
    $('names').setAttribute('aria-pressed', String(shown));
    stage.setNames(shown);
  });
  $('zoom-in').addEventListener('click', () => stage.zoom(1));
  $('zoom-out').addEventListener('click', () => stage.zoom(-1));
  $('face-forward').addEventListener('click', () => stage.faceForward());
  $('skip-build').addEventListener('click', () => stage.skipAssembly());
  window.addEventListener('resize', () => stage.resize());
}

const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
$('model-name').textContent = project.name;
$('model-facts').textContent = `${students} students, ${school.rooms.length} rooms, ${school.exits.length} ${school.exits.length === 1 ? 'exit' : 'exits'}. Made up for practice.`;
$('fire').append(new Option('No fire', ''), ...school.hallways.map((h) => new Option(h.name)));
document.querySelector('.view-tools').hidden = !stage.solid;
createExitButtons();
showSliders();
resetRun();
showExits();
listen();
const address = new URLSearchParams(location.search);
if (address.has('build')) stage.assemble();
if (stage.solid && address.get('walk') === 'seated') startWalk(true);
requestAnimationFrame(frame);
