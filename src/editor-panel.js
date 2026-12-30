// Everything around the drawing area: upload, AI reading, and the forms.
import {
  LARGEST_BUILDING_METERS, SMALLEST_BUILDING_METERS, blueprintFromReading, buildSchool, emptyBlueprint,
} from './blueprint.js';
import { Editor } from './editor.js';
import { element } from './format.js';
import { sizeForClaude } from './image-size.js';

const SMALLEST_PICTURE = 200;
const DEFAULT_BUILDING_METERS = 60;
const JPEG_QUALITY = 0.9;
const MOST_STUDENTS_IN_ROOM = 500;
const SAMPLE = 'samples/floor-plan.svg';
const $ = (id) => document.getElementById(id);

// Load a picture and shrink it to a size the AI can read exactly.
async function preparePicture(url) {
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
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; // see-through pictures would turn black
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return { width, height, url: canvas.toDataURL('image/jpeg', JPEG_QUALITY) };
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
    $('use-sample').addEventListener('click', () => this.openPicture(SAMPLE));
    $('read-plan').addEventListener('click', () => this.readWithAi());
    $('undo').addEventListener('click', () => this.editor.undo());
    $('run-school').addEventListener('click', () => this.onRun(this.school));
    $('delete-item').addEventListener('click', () => this.editor.deleteSelected());
    document.querySelectorAll('[data-pick-tool]').forEach((button) =>
      button.addEventListener('click', () => this.editor.setTool(button.dataset.pickTool)));
    this.listenToForm();
    this.checkConnection();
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
    $('ai-offline').hidden = this.connected;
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
    try {
      const picture = await preparePicture(url);
      this.editor.open(picture, emptyBlueprint(DEFAULT_BUILDING_METERS / picture.width));
    } catch (error) {
      this.setStatus(error.message, true);
    }
  }

  async readWithAi() {
    const { picture } = this.editor;
    const started = Date.now();
    const tick = () => this.setStatus(
      `Reading the plan… ${Math.round((Date.now() - started) / 1000)}s. This can take a minute or two.`);
    this.reading = true;
    this.show();
    tick();
    const timer = setInterval(tick, 1000);
    try {
      const response = await fetch('api/read-plan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          data: picture.url.split(',')[1], width: picture.width, height: picture.height,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      this.editor.commit(blueprintFromReading(body.reading, picture));
      this.showReading(body.reading);
    } catch (error) {
      this.setStatus(error instanceof SyntaxError || error instanceof TypeError
        ? 'Couldn’t reach the server. Check that it’s running and try again.' : error.message, true);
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
    $('map-details').hidden = !open;
    $('read-plan').hidden = !open || !this.connected;
    $('read-plan').disabled = this.reading;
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
