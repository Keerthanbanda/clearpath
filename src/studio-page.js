// The floor plan studio: add a picture, read it, fix it, and build the model.
import {
  LARGEST_BUILDING_METERS, SMALLEST_BUILDING_METERS, blueprintFromReading, buildSchool, emptyBlueprint, isHallway,
} from './blueprint.js';
import { Editor } from './editor.js';
import { element } from './format.js';
import { ItemForm } from './item-form.js';
import { blankPicture, preparePicture } from './prepare-picture.js';
import { ReadingView } from './reading-view.js';
import { readPicture } from './read-picture.js';
import { readWithClaude } from './read-with-claude.js';
import { DONE, play } from './sound.js';
import { projects } from './store.js';

const DEFAULT_BUILDING_METERS = 60;
const BLANK_SIZE = { width: 1400, height: 1000 };
const SAMPLE = 'samples/floor-plan.svg';
const $ = (id) => document.getElementById(id);

const isNew = new URLSearchParams(location.search).has('new');
let project = isNew ? null : projects.current;
let fromPicture = false; // is there a picture to read?
let step = 'add';
let reading = false;
let connected = false;
let school = null;
const editor = new Editor($('drawing'), show);
const itemForm = new ItemForm(editor);
const readingView = new ReadingView(editor);

// Every change is saved, so leaving the page never loses work.
function save() {
  if (editor.history.length === 0 || editor.blueprint === project?.blueprint) return;
  const { blueprint, picture: { width, height } } = editor;
  const name = $('project-name').value.trim() || 'My practice model';
  if (project) projects.saveMap(project.id, blueprint);
  else project = projects.create({ name, blueprint, size: { width, height } });
  project = projects.get(project.id) ?? project;
}

function showProblems() {
  const result = buildSchool(editor.blueprint);
  school = result.school;
  $('run-school').disabled = !school || reading;
  $('no-problems').hidden = result.problems.length > 0;
  $('problems').replaceChildren(...result.problems.map(({ level, text, id }) => {
    const item = element('li', '', level);
    const label = element(id ? 'button' : 'span', text);
    if (id) {
      label.type = 'button';
      label.addEventListener('click', () => editor.select(id));
    }
    item.append(label);
    return item;
  }));
}

function showTally() {
  const { spaces, doors, exits } = editor.blueprint;
  const rooms = spaces.filter((space) => !isHallway(space));
  const counts = [['Rooms', rooms.length], ['Doors', doors.length], ['Exits', exits.length],
    ['Students', rooms.reduce((sum, room) => sum + room.students, 0)]];
  $('tally').replaceChildren(...counts.map(([label, count]) => {
    const box = element('div');
    box.append(element('dt', label), element('dd', count));
    return box;
  }));
}

function show() {
  const open = Boolean(editor.picture);
  $('studio-start').hidden = open;
  $('studio-work').hidden = !open;
  const order = ['add', 'read', 'review', 'build'];
  document.querySelectorAll('#steps li').forEach((item) => {
    const place = order.indexOf(item.dataset.step) - order.indexOf(step);
    item.className = place < 0 ? 'done' : place === 0 ? 'now' : '';
    item.toggleAttribute('aria-current', place === 0);
  });
  if (!open) return;
  save();
  $('studio-title').textContent = reading ? 'Reading your plan' : step === 'read' ? 'Ready to read' : 'Review the map';
  $('reading-box').hidden = !fromPicture;
  $('build-box').hidden = step === 'read';
  $('fade-row').hidden = !fromPicture;
  $('toolbar').inert = reading;
  $('drawing').classList.toggle('busy', reading);
  $('read-plan').disabled = reading;
  $('read-with-claude').hidden = !connected;
  $('read-with-claude').disabled = reading;
  document.querySelectorAll('[data-pick-tool]').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.pickTool === editor.tool)));
  $('undo').disabled = editor.history.length === 0;
  $('building-width').value = Math.round(editor.buildingMeters ?? DEFAULT_BUILDING_METERS);
  $('building-width').disabled = editor.buildingMeters === null;
  itemForm.show();
  showTally();
  showProblems();
}

function openMap(picture, blueprint, nextStep) {
  step = nextStep;
  editor.open(picture, blueprint);
  readingView.clear();
  window.scrollTo(0, 0);
}

function setStatus(text, isError = false) {
  $('read-status').textContent = text;
  $('read-status').classList.toggle('left-behind', isError);
}

async function openPicture(url, name) {
  if (reading) return;
  $('start-problem').textContent = '';
  try {
    const picture = await preparePicture(url);
    project = null; // a new picture is a new model
    fromPicture = true;
    $('project-name').value = name;
    $('read-plan').textContent = 'Read this plan';
    $('read-plan').classList.add('primary');
    $('unsure-box').hidden = true;
    setStatus('');
    openMap(picture, emptyBlueprint(DEFAULT_BUILDING_METERS / picture.width), 'read');
  } catch (error) {
    if (editor.picture) setStatus(error.message, true);
    else $('start-problem').textContent = error.message;
  }
}

async function openFile(file) {
  if (!$('made-up').checked) {
    $('start-problem').textContent = 'First check the box to confirm this is a made-up plan.';
    return;
  }
  const url = URL.createObjectURL(file);
  await openPicture(url, file.name.replace(/\.\w+$/, '').slice(0, 60));
  URL.revokeObjectURL(url);
}

async function read(reader) {
  const { picture } = editor;
  reading = true;
  step = 'read';
  setStatus('');
  $('unsure-box').hidden = true;
  editor.select(null);
  readingView.start();
  show();
  try {
    const result = await reader(picture, (progress) => readingView.show(progress));
    if (!result.is_floor_plan) {
      throw new Error('I couldn’t find rooms in that picture. Try a clearer one, or draw the map yourself.');
    }
    await readingView.finish();
    step = 'review';
    editor.commit(blueprintFromReading(result, picture));
    setStatus(result.width_source === 'printed_scale'
      ? 'It used the scale printed on the plan.' : 'The building width is a guess, so check it below.');
    $('unsure').replaceChildren(...result.unsure_about.map((note) => element('li', note)));
    $('unsure-box').hidden = result.unsure_about.length === 0;
    $('read-plan').textContent = 'Read it again';
    $('read-plan').classList.remove('primary');
    play(DONE);
  } catch (error) {
    readingView.clear();
    setStatus(error.message, true);
  } finally {
    reading = false;
    show();
  }
}

function build() {
  if (!school) return;
  if (!project) project = projects.create({ name: $('project-name').value, blueprint: editor.blueprint, size: editor.picture });
  projects.rename(project.id, $('project-name').value);
  projects.open(project.id);
  location.href = 'simulator.html?build';
}

function listen() {
  $('made-up').addEventListener('change', () => { $('start-choices').inert = !$('made-up').checked; });
  $('start-choices').inert = !$('made-up').checked; // the browser may remember the check mark
  $('picture-file').addEventListener('change', (e) => {
    const [file] = e.target.files;
    if (file) openFile(file);
    e.target.value = '';
  });
  ['dragover', 'dragleave', 'drop'].forEach((type) => $('studio-start').addEventListener(type, (e) => {
    e.preventDefault();
    $('studio-start').classList.toggle('dropping', type === 'dragover');
    if (type === 'drop' && e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
  }));
  $('use-sample').addEventListener('click', () => {
    $('made-up').checked = true; // it's ours, and it is made up
    openPicture(SAMPLE, 'Maple practice school');
  });
  $('start-blank').addEventListener('click', () => {
    $('project-name').value = 'My practice model';
    openMap(blankPicture(BLANK_SIZE), emptyBlueprint(DEFAULT_BUILDING_METERS / BLANK_SIZE.width), 'review');
    editor.setTool('room');
  });
  $('read-plan').addEventListener('click', () => read(readPicture));
  $('read-with-claude').addEventListener('click', () => read(readWithClaude));
  $('undo').addEventListener('click', () => editor.undo());
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'z' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.target.matches('input, select')) return;
    e.preventDefault();
    editor.undo();
  });
  $('run-school').addEventListener('click', build);
  $('fade').addEventListener('input', (e) => {
    editor.pictureOpacity = Number(e.target.value);
    editor.render();
  });
  $('project-name').addEventListener('change', (e) => { if (project) projects.rename(project.id, e.target.value); });
  $('building-width').addEventListener('change', (e) => {
    const meters = Number(e.target.value);
    if (meters >= SMALLEST_BUILDING_METERS && meters <= LARGEST_BUILDING_METERS) editor.setBuildingMeters(meters);
    else show(); // puts the old number back
  });
  document.querySelectorAll('[data-pick-tool]').forEach((button) =>
    button.addEventListener('click', () => editor.setTool(button.dataset.pickTool)));
}

async function checkConnection() {
  try {
    const response = await fetch('api/status');
    connected = response.ok && (await response.json()).connected;
  } catch {
    connected = false; // plain hosting has no server, which is fine
  }
  show();
}

listen();
show();
if (project) {
  $('project-name').value = project.name;
  openMap(blankPicture(project.size), project.blueprint, 'review');
}
checkConnection();
