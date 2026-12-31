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
import { showChecks, showPeople, showSteps } from './studio-panels.js';
import { canVisit, neighbor } from './studio-steps.js';
import { pictureOf } from './thumbnail.js';

const DEFAULT_BUILDING_METERS = 60;
const BLANK_SIZE = { width: 1400, height: 1000 };
const ZOOM = 1.3;
const SAMPLE = 'samples/floor-plan.svg';
const $ = (id) => document.getElementById(id);

const isNew = new URLSearchParams(location.search).has('new');
let project = isNew ? null : projects.current;
let fromPicture = false; // is there a picture to read?
let step = 'add';
let reading = false;
let connected = false;
let school = null;
let hasKept = false; // is the map from before this visit in the model's history?
let drawnMap = null; // the map in the picture on the last step
const editor = new Editor($('drawing'), show);
const itemForm = new ItemForm(editor);
const readingView = new ReadingView(editor);

// Every change is saved, so leaving the page never loses work.
function save() {
  if (editor.history.length === 0 || editor.blueprint === project?.blueprint) return;
  const { blueprint, picture: { width, height } } = editor;
  const name = $('project-name').value.trim() || 'My practice model';
  if (project) {
    if (!hasKept) projects.keepVersion(project.id);
    projects.saveMap(project.id, blueprint);
  }
  else project = projects.create({ name, blueprint, size: { width, height } });
  project = projects.get(project.id) ?? project;
  hasKept = true;
}

function showProblems() {
  const result = buildSchool(editor.blueprint);
  school = result.school;
  $('run-school').disabled = !school || reading;
  $('not-ready').hidden = Boolean(school);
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

function goTo(next) {
  step = next;
  editor.select(null);
}

// The 3D picture is only drawn on the last step, and only when the map has changed.
function showBuilt() {
  $('built').hidden = !school;
  if (!school || drawnMap === editor.blueprint) return;
  drawnMap = editor.blueprint;
  $('built').src = pictureOf(school);
}

function showTools() {
  $('fade-row').hidden = !fromPicture;
  $('toolbar').inert = reading || !canVisit(step, step);
  $('zoom-tools').inert = reading;
  $('drawing').classList.toggle('busy', reading);
  $('read-plan').disabled = reading;
  $('read-with-claude').hidden = !connected;
  $('read-with-claude').disabled = reading;
  document.querySelectorAll('[data-pick-tool]').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.pickTool === editor.tool)));
  $('undo').disabled = editor.history.length === 0;
  $('redo').disabled = editor.undone.length === 0;
  $('grid').setAttribute('aria-pressed', String(editor.hasGrid));
  $('zoom-text').textContent = `${Math.round(editor.view.scale * 100)}%`;
  $('building-width').value = Math.round(editor.buildingMeters ?? DEFAULT_BUILDING_METERS);
  $('building-width').disabled = editor.buildingMeters === null;
}

function show() {
  const open = Boolean(editor.picture);
  $('studio-start').hidden = open;
  $('studio-work').hidden = !open;
  showSteps(step, { hasGuesses: fromPicture, onPick: goTo });
  if (!open) return;
  save();
  showTools();
  itemForm.show();
  showTally();
  showProblems();
  if (step === 'check') showChecks(editor);
  if (step === 'people') showPeople(editor);
  if (step === 'build') showBuilt();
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
    setStatus('');
    openMap(picture, emptyBlueprint(DEFAULT_BUILDING_METERS / picture.width), 'look');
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
  editor.showAll();
  editor.select(null);
  readingView.start();
  show();
  try {
    const result = await reader(picture, (progress) => readingView.show(progress));
    if (!result.is_floor_plan) {
      throw new Error('I couldn’t find rooms in that picture. Try a clearer one, or draw the map yourself.');
    }
    await readingView.finish();
    step = 'check';
    editor.commit(blueprintFromReading(result, picture));
    setStatus(result.width_source === 'printed_scale'
      ? 'It used the scale printed on the plan.' : 'The building width is a guess, so check it in step 7.');
    $('unsure-notes').replaceChildren(...result.unsure_about.map((note) => element('li', note)));
    $('read-plan').textContent = 'Read it again';
    $('read-plan').classList.remove('primary');
    play(DONE);
  } catch (error) {
    readingView.clear();
    step = 'look';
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

function shortcut(event) {
  if (!editor.picture || reading || document.querySelector('dialog[open]') || event.target.matches('input:not([type=range], [type=checkbox]), select')) return;
  const key = event.key.toLowerCase();
  const withCommand = event.metaKey || event.ctrlKey;
  const actions = withCommand
    ? { z: () => (event.shiftKey ? editor.redo() : editor.undo()), y: () => editor.redo() }
    : { '+': () => editor.zoom(ZOOM), '=': () => editor.zoom(ZOOM), '-': () => editor.zoom(1 / ZOOM), 0: () => editor.showAll(), g: () => editor.toggleGrid() };
  if (!actions[key]) return;
  event.preventDefault();
  actions[key]();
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
    openMap(blankPicture(BLANK_SIZE), emptyBlueprint(DEFAULT_BUILDING_METERS / BLANK_SIZE.width), 'fix');
    editor.setTool('room');
  });
  $('read-plan').addEventListener('click', () => read(readPicture));
  $('read-with-claude').addEventListener('click', () => {
    if (window.confirm('Send this picture to Claude? It leaves this computer, goes to Anthropic and costs whoever runs this server a little money. Only send made-up buildings.')) read(readWithClaude);
  });
  $('undo').addEventListener('click', () => editor.undo());
  $('redo').addEventListener('click', () => editor.redo());
  $('zoom-in').addEventListener('click', () => editor.zoom(ZOOM));
  $('zoom-out').addEventListener('click', () => editor.zoom(1 / ZOOM));
  $('zoom-all').addEventListener('click', () => editor.showAll());
  $('grid').addEventListener('click', () => editor.toggleGrid());
  $('step-back').addEventListener('click', () => goTo(neighbor(step, -1, fromPicture).id));
  $('step-next').addEventListener('click', () => goTo(neighbor(step, 1, fromPicture).id));
  window.addEventListener('keydown', shortcut);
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
  openMap(blankPicture(project.size), project.blueprint, 'fix');
}
checkConnection();
