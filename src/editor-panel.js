// Everything around the drawing area: upload, AI reading, and the forms.
import {
  LARGEST_BUILDING_METERS, SMALLEST_BUILDING_METERS, blueprintFromReading, buildSchool, emptyBlueprint,
} from './blueprint.js';
import { findTilt } from './clean-picture.js';
import { Editor } from './editor.js';
import { element } from './format.js';
import { sizeForClaude } from './image-size.js';
import { readPicture } from './read-picture.js';

const SMALLEST_PICTURE = 200;
const DEFAULT_BUILDING_METERS = 60;
const JPEG_QUALITY = 0.9;
const SMALLEST_TILT = 0.1; // degrees
const MOST_STUDENTS_IN_ROOM = 500;
const SAMPLE = 'samples/floor-plan.svg';
const $ = (id) => document.getElementById(id);

// Load a picture, shrink it to a size every reader can use, and straighten it.
export async function preparePicture(url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error('That file isn’t a picture I can open. Try a JPG or PNG.');
  }
  if (Math.min(image.naturalWidth, image.naturalHeight) < SMALLEST_PICTURE) {
    throw new Error('That picture is too small to read. Try a bigger one.');
  }
  const { width, height } = sizeForClaude(image.naturalWidth, image.naturalHeight);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const draw = (degrees) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#fff'; // see-through pictures would turn black
    context.fillRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.rotate((-degrees * Math.PI) / 180);
    context.drawImage(image, -width / 2, -height / 2, width, height);
  };
  draw(0);
  const tilt = findTilt(context.getImageData(0, 0, width, height));
  if (Math.abs(tilt) >= SMALLEST_TILT) draw(tilt);
  return { width, height, url: canvas.toDataURL('image/jpeg', JPEG_QUALITY) };
}

// Optional: only offered when this server is connected to a Claude account.
async function readWithClaude({ url, width, height }) {
  try {
    const response = await fetch('api/read-plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ data: url.split(',')[1], width, height }),
    });
    const body = await response.json();
    if (response.ok) return body.reading;
    throw new Error(body.error);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new Error('Couldn’t reach the server. Check that it’s running and try again.');
    }
    throw error;
  }
}

export class EditorPanel {
  constructor({ onRun }) {
    this.onRun = onRun;
    this.connected = false;
    this.reading = false;
    this.editor = new Editor($('drawing'), () => this.show());

    $('picture-file').addEventListener('change', (e) => {
      const [file] = e.target.files;
      if (file) this.openFile(file);
      e.target.value = '';
    });
    const start = $('editor-start');
    ['dragover', 'dragleave', 'drop'].forEach((type) => start.addEventListener(type, (e) => {
      e.preventDefault();
      start.classList.toggle('dropping', type === 'dragover');
      if (type === 'drop' && e.dataTransfer.files[0]) this.openFile(e.dataTransfer.files[0]);
    }));
    $('use-sample').addEventListener('click', () => this.openPicture(SAMPLE));
    $('read-plan').addEventListener('click', () => this.read(readPicture));
    $('read-with-claude').addEventListener('click', () => this.read(readWithClaude));
    $('undo').addEventListener('click', () => this.editor.undo());
    $('run-school').addEventListener('click', () => this.onRun(this.school, this.editor.blueprint));
    $('delete-item').addEventListener('click', () => this.editor.deleteSelected());
    document.querySelectorAll('[data-pick-tool]').forEach((button) =>
      button.addEventListener('click', () => this.editor.setTool(button.dataset.pickTool)));
    this.listenToForm();
    this.checkConnection();
  }

  get hasPicture() {
    return Boolean(this.editor.picture);
  }

  listenToForm() {
    const update = (id, change) =>
      $(id).addEventListener('change', (e) => this.editor.updateSelected(change(e.target)));
    update('item-name', (input) => ({ name: input.value.trim() || 'Unnamed' }));
    update('item-kind', (input) => (input.value === 'hallway'
      ? { kind: 'hallway', students: 0 } : { kind: input.value }));
    update('item-students', (input) => ({
      students: Math.min(Math.max(Math.round(Number(input.value)) || 0, 0), MOST_STUDENTS_IN_ROOM),
    }));
    update('item-double', (input) => ({ meters: input.checked ? 2 : 1 }));
    update('item-step-free', (input) => ({ stepFree: input.checked }));
    $('building-width').addEventListener('change', (e) => {
      const meters = Number(e.target.value);
      const fits = meters >= SMALLEST_BUILDING_METERS && meters <= LARGEST_BUILDING_METERS;
      if (fits) this.editor.setBuildingMeters(meters);
      else this.show(); // puts the old number back
    });
  }

  async checkConnection() {
    try {
      const response = await fetch('api/status');
      this.connected = response.ok && (await response.json()).connected;
    } catch {
      this.connected = false;
    }
    this.show();
  }

  async openFile(file) {
    const url = URL.createObjectURL(file);
    await this.openPicture(url);
    URL.revokeObjectURL(url);
  }

  async openPicture(url) {
    if (this.reading) return;
    this.setStatus('');
    $('read-plan').classList.add('primary');
    $('read-plan').textContent = 'Find the rooms';
    try {
      const picture = await preparePicture(url);
      this.editor.open(picture, emptyBlueprint(DEFAULT_BUILDING_METERS / picture.width));
    } catch (error) {
      this.setStatus(error.message, true);
    }
  }

  async read(reader) {
    const { picture } = this.editor;
    const started = Date.now();
    const tick = () => this.setStatus(
      `Reading the plan… ${Math.round((Date.now() - started) / 1000)}s`);
    this.reading = true;
    this.show();
    tick();
    const timer = setInterval(tick, 1000);
    try {
      const reading = await reader(picture);
      if (!reading.is_floor_plan) {
        throw new Error('I couldn’t find rooms in that picture. Try a clearer one, or draw the map yourself.');
      }
      this.editor.commit(blueprintFromReading(reading, picture));
      this.showReading(reading);
    } catch (error) {
      this.setStatus(error.message, true);
    } finally {
      clearInterval(timer);
      this.reading = false;
      this.show();
    }
  }

  showReading(reading) {
    const rooms = reading.spaces.filter((s) => s.kind !== 'hallway').length;
    const size = reading.width_source === 'printed_scale'
      ? 'It used the printed scale.' : 'The building width is a guess, so check it.';
    $('read-plan').classList.remove('primary'); // the next step is running it
    $('read-plan').textContent = 'Read it again';
    this.setStatus(`Found ${rooms} rooms, ${reading.doors.length} doors and ${reading.exits.length} exits. ${size}`);
    $('unsure').replaceChildren(...reading.unsure_about.map((note) => element('li', note)));
    $('unsure-box').hidden = reading.unsure_about.length === 0;
  }

  setStatus(text, isError = false) {
    $('unsure-box').hidden = true;
    $('read-status').textContent = text;
    $('read-status').classList.toggle('left-behind', isError);
  }

  show() {
    const { editor } = this;
    const open = Boolean(editor.picture);
    $('editor-start').hidden = open;
    $('drawing').toggleAttribute('hidden', !open);
    $('toolbar').hidden = !open;
    $('editor-panel').hidden = !open;
    $('read-with-claude').hidden = !open || !this.connected;
    ['read-plan', 'read-with-claude'].forEach((id) => { $(id).disabled = this.reading; });
    if (!open) return;

    document.querySelectorAll('[data-pick-tool]').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.pickTool === editor.tool)));
    $('undo').disabled = editor.history.length === 0;
    $('building-width').value = Math.round(editor.buildingMeters ?? DEFAULT_BUILDING_METERS);
    $('building-width').disabled = editor.buildingMeters === null;
    this.showSelected(editor.selected);
    this.showProblems();
  }

  showSelected(selected) {
    $('item-form').hidden = !selected;
    if (!selected) return;
    const { list, item } = selected;
    const isRoom = list === 'spaces' && item.kind !== 'hallway';
    $('item-title').textContent = { spaces: 'Selected space', doors: 'Selected door', exits: 'Selected exit' }[list];
    $('name-row').hidden = list === 'doors';
    $('kind-row').hidden = list !== 'spaces';
    $('students-row').hidden = !isRoom;
    $('double-row').hidden = list !== 'doors';
    $('step-free-row').hidden = list !== 'exits';
    $('item-name').value = item.name ?? '';
    $('item-kind').value = item.kind ?? 'classroom';
    $('item-students').value = item.students ?? 0;
    $('item-double').checked = item.meters > 1;
    $('item-step-free').checked = Boolean(item.stepFree);
  }

  showProblems() {
    const { school, problems } = buildSchool(this.editor.blueprint);
    this.school = school;
    $('run-school').disabled = !school || this.reading;
    $('no-problems').hidden = problems.length > 0;
    $('problems').replaceChildren(...problems.map(({ level, text, id }) => {
      const item = element('li', '', level);
      const label = element(id ? 'button' : 'span', text);
      if (id) {
        label.type = 'button';
        label.addEventListener('click', () => this.editor.select(id));
      }
      item.append(label);
      return item;
    }));
  }
}
