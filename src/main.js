// The simulator page: runs drills in the current practice model.
import { addFire } from './fire.js';
import { element, formatTime, symbol } from './format.js';
import { listenForInspector } from './inspector.js';
import { registerCommands } from './palette.js';
import { PlanPanel } from './plan-panel.js';
import { Playback } from './playback.js';
import { Recording } from './recording.js';
import { createRunList } from './run-list.js';
import { TICK_SECONDS, USUAL_ASSUMPTIONS } from './simulation.js';
import { DONE, TAP, play as playSound } from './sound.js';
import { Stage } from './stage.js';
import { openCurrent, projects } from './store.js';
import { fillStylePicker } from './view-styles.js';

const AWAKE_MILLISECONDS = 900; // keep drawing this long after someone does something
const MAX_FRAME_SECONDS = 0.1; // stops a jump after the tab was hidden
const $ = (id) => document.getElementById(id);
const SLIDERS = {
  'walk-speed': { key: 'walkSpeed', text: (n) => `${n.toFixed(1)} m/s` },
  reaction: { key: 'reactionSpread', text: (n) => `${n + 4} s` },
  'door-flow': { key: 'doorFlow', text: (n) => `${n.toFixed(1)}/s per meter` },
};

const { project, school } = openCurrent();
let activeSchool = school; // the school with any fire in it
const isPhone = window.matchMedia('(max-width: 860px)').matches; // the tools cover more of the picture there
const stage = new Stage(school, (id) => toggleExit(id), isPhone ? { frame: [-0.9, 0.6, -0.72, 0.62] } : { flatFrame: [-0.9, 0.8, -0.62, 0.62] });
const bar = new Playback($('playback'), { lines: ['before', 'now'], onPlay: () => togglePlay(), onReplay: () => replay(), onReset: () => resetRun(), onSeek: (seconds) => seek(seconds) });
const runList = createRunList(school);

let closedExits = new Set();
let recording;
let simulation; // the drill at the moment on screen
let before = { points: [], people: 1 }; // the last finished drill, for the chart
let counted = false; // whether this drill is in the list already
let playing = false;
let usedPlan = false;
let leftoverSeconds = 0;
let lastFrame = performance.now();
let awakeUntil = 0;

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
  if (counted) before = { points: recording.points, people: simulation.students.length };
  recording = new Recording({ school: activeSchool, ...getSetup(), plan: planPanel.activePlan });
  simulation = recording.simulation;
  playing = false;
  counted = false;
  leftoverSeconds = 0;
  stage.reset();
  stage.setPlanChanges(usedPlan ? planPanel.changes : [], activeSchool);
  updateReadout();
}

// Jump to a moment. The seconds just before it are replayed, so lines show up.
function seek(seconds) {
  let started = false;
  recording.seek(seconds, { watch: (moment) => {
    if (!started) stage.skipTo(moment);
    started = true;
    stage.watch(moment, TICK_SECONDS);
  } });
  simulation = recording.simulation;
  if (!started) stage.skipTo(simulation);
  leftoverSeconds = 0;
  if (simulation.done) playing = false;
  closedExits = new Set(recording.closedExits);
  showExits();
  updateReadout();
}

function replay() {
  if (simulation.done && !counted) finishRun();
  stage.skipAssembly();
  seek(0);
  playing = true;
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
    if (planPanel.searching) planPanel.clear(); // that search is now out of date
    recording.setClosedExits([...closedExits]);
    counted = false;
    if (simulation.done) finishRun();
  }
  showExits();
  updateReadout();
}

function togglePlay() {
  stage.skipAssembly();
  if (simulation.done) { replay(); return; }
  playing = !playing;
  updateReadout();
}

function finishRun() {
  playing = false;
  if (counted) return; // watching the same drill again isn’t a new result
  counted = true;
  playSound(DONE);
  const closed = school.exits.filter((e) => closedExits.has(e.id)).map((e) => e.name);
  runList.add({
    ...simulation.result(),
    usedPlan,
    changedMidRun: recording.changes.length > 0,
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
  showBar();
}

function showBar() {
  bar.show({
    seconds: simulation.seconds, length: recording.length, playing, done: simulation.done,
    curves: [before, { points: recording.points, people: simulation.students.length }],
    note: before.points.length ? 'Dashed: the drill before' : '',
  });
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
  $('walk').querySelector('span').textContent = walking ? 'Stop walking' : 'Walk with a student';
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
    const speed = stage.walking ? 1 : bar.speed;
    simulated = elapsed * speed;
    leftoverSeconds += simulated;
    while (leftoverSeconds >= TICK_SECONDS && !simulation.done) {
      recording.step();
      leftoverSeconds -= TICK_SECONDS;
    }
    if (simulation.done) finishRun();
    updateReadout();
  }
  if (recording.length === null && recording.findLength() !== null) showBar();
  // Nothing is drawn while the picture is resting.
  if (playing || stage.moving || now < awakeUntil) stage.draw(simulation, closedExits, simulated, now);
  $('skip-build').hidden = !stage.assembling;
  if (stage.walking !== ($('walk').getAttribute('aria-pressed') === 'true')) showWalking();
  requestAnimationFrame(frame);
}

const wake = () => { awakeUntil = performance.now() + AWAKE_MILLISECONDS; };

function pickStyle(style) {
  $('styles').querySelector(`[value=${style}]`).click();
  wake();
}

function listen() {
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
  fillStylePicker($('styles'), 'view', (style) => stage.setStyle(style));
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
  $('light').addEventListener('change', () => stage.solid?.setLight($('light').value));
  $('fullscreen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen()));
  new ResizeObserver(() => { stage.resize(); wake(); }).observe($('map-space'));
  ['pointermove', 'pointerdown', 'click', 'keydown', 'input', 'wheel', 'clearpath-settings'].forEach((type) => window.addEventListener(type, wake, { passive: true }));
  listenForInspector();
  registerCommands([
    { name: 'Start or pause the drill', icon: 'play', words: 'run', run: togglePlay },
    { name: 'Reset the drill', icon: 'reset', run: resetRun },
    { name: 'Show the building in 3D', icon: 'cube', run: () => pickStyle('studio') },
    { name: 'Show the building from above', icon: 'blueprint', words: 'flat plan top 2d', run: () => pickStyle('top') },
    { name: 'Reset the camera', icon: 'orbit', run: () => stage.faceForward() },
    { name: 'Make a report of this building', icon: 'report', run: () => { location.href = 'report.html'; } },
  ]);
}

const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
$('model-name').textContent = project.name;
$('model-facts').textContent = `${students} students, ${school.rooms.length} rooms, ${school.exits.length} ${school.exits.length === 1 ? 'exit' : 'exits'}. Made up for practice.`;
$('fire').append(new Option('No fire', ''), ...school.hallways.map((h) => new Option(h.name)));
document.querySelectorAll('.needs-3d').forEach((tool) => { tool.hidden = !stage.solid; });
createExitButtons();
showSliders();
resetRun();
showExits();
listen();
const address = new URLSearchParams(location.search);
if (address.has('build')) stage.assemble();
if (stage.solid && address.get('walk') === 'seated') startWalk(true);
wake();
requestAnimationFrame(frame);
