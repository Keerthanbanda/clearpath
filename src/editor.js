// The drawing area: shows the picture with the rooms, doors and exits on top,
// and lets you add, move, resize and delete them.
import { WHOLE, panBy, viewBoxOf, zoomAt } from './editor-view.js';
import { bounds, defaultStudents, isHallway } from './blueprint.js';

const SVG = 'http://www.w3.org/2000/svg';
const MOST_UNDOS = 50;
const SNAP_SCREEN_PIXELS = 8;
const SMALLEST_DRAG_SCREEN_PIXELS = 10;
const LETTER_SHAPE = 0.6; // a letter is about this wide compared with its height
const ARROW_METERS = 0.5;
const GRID_METERS = 0.5; // the same squares the simulation uses
const GRID_LINE_EVERY = 10; // squares
const WHEEL_ZOOM = 0.0022;
const LISTS = ['spaces', 'doors', 'exits'];
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const CORNERS = [['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']];

function shape(tag, attributes) {
  const node = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  return node;
}

const moveSpace = (s, dx, dy) =>
  ({ ...s, left: s.left + dx, right: s.right + dx, top: s.top + dy, bottom: s.bottom + dy });

export class Editor {
  constructor(svg, onChange) {
    this.svg = svg;
    this.onChange = onChange;
    this.tool = 'select';
    this.nextId = 0;
    this.pictureOpacity = 0.45;
    this.hasGrid = false;
    svg.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    svg.addEventListener('pointerdown', (e) => this.pointerDown(e));
    svg.addEventListener('pointermove', (e) => this.pointerMove(e));
    svg.addEventListener('pointerup', () => this.pointerUp());
    svg.addEventListener('pointercancel', () => this.pointerUp());
    svg.addEventListener('keydown', (e) => this.keyDown(e));
    svg.addEventListener('focusin', (e) => {
      const id = e.target.dataset?.id;
      if (id && id !== this.selectedId && !this.drag) this.select(id);
    });
  }

  open(picture, blueprint) {
    this.picture = picture;
    this.blueprint = blueprint;
    this.history = [];
    this.undone = [];
    this.selectedId = null;
    this.drag = null;
    this.look(WHOLE);
    this.onChange();
  }

  // Blueprints are never edited in place, so undo just goes back to an old one.
  commit(blueprint, previous = this.blueprint) {
    this.history = [...this.history, previous].slice(-MOST_UNDOS);
    this.undone = [];
    this.blueprint = blueprint;
    this.render();
    this.onChange();
  }

  undo() {
    if (this.history.length === 0) return;
    this.undone = [...this.undone, this.blueprint];
    this.blueprint = this.history.at(-1);
    this.history = this.history.slice(0, -1);
    this.select(null);
  }

  redo() {
    if (this.undone.length === 0) return;
    this.history = [...this.history, this.blueprint];
    this.blueprint = this.undone.at(-1);
    this.undone = this.undone.slice(0, -1);
    this.select(null);
  }

  // Show another part of the drawing.
  look(view) {
    this.view = view;
    this.svg.setAttribute('viewBox', viewBoxOf(view, this.picture));
    this.render();
  }

  zoom(times, point = { x: this.view.x + this.picture.width / this.view.scale / 2, y: this.view.y + this.picture.height / this.view.scale / 2 }) {
    this.look(zoomAt(this.view, this.picture, times, point));
    this.onChange();
  }

  showAll() {
    this.look(WHOLE);
    this.onChange();
  }

  // Pinch, or Ctrl and the wheel, zooms. A plain wheel moves a drawing that's zoomed
  // in, and otherwise scrolls the page as usual.
  wheel(event) {
    if (!this.picture || (!event.ctrlKey && !event.metaKey && this.view.scale === 1)) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) this.zoom(Math.exp(-event.deltaY * WHEEL_ZOOM * (event.ctrlKey ? 3 : 1)), this.pointAt(event));
    else this.look(panBy(this.view, this.picture, event.deltaX * this.unit, event.deltaY * this.unit));
  }

  toggleGrid() {
    this.hasGrid = !this.hasGrid;
    this.render();
    this.onChange();
  }

  get gridSize() {
    return GRID_METERS / this.blueprint.metersPerPixel;
  }

  select(id) {
    this.selectedId = id;
    this.render();
    this.onChange();
  }

  setTool(tool) {
    this.tool = tool;
    this.svg.dataset.tool = tool;
    this.onChange();
  }

  get selected() {
    for (const list of LISTS) {
      const item = this.blueprint.spaces && this.blueprint[list].find((i) => i.id === this.selectedId);
      if (item) return { list, item };
    }
    return null;
  }

  withItem(list, item) {
    return {
      ...this.blueprint,
      [list]: this.blueprint[list].map((old) => (old.id === item.id ? item : old)),
    };
  }

  updateSelected(changes) {
    const { list, item } = this.selected;
    const { check, ...checked } = item; // a person has looked at it now
    this.commit(this.withItem(list, { ...checked, ...changes }));
  }

  deleteSelected() {
    if (!this.selected) return;
    const { list, item } = this.selected;
    this.selectedId = null;
    this.commit({
      ...this.blueprint, [list]: this.blueprint[list].filter((other) => other.id !== item.id),
    });
  }

  add(list, item) {
    const added = { ...item, id: `new-${this.nextId++}` };
    this.selectedId = added.id;
    this.commit({ ...this.blueprint, [list]: [...this.blueprint[list], added] });
    this.setTool('select');
  }

  // How many picture pixels one screen pixel covers.
  get unit() {
    return this.picture.width / this.view.scale / (this.svg.getBoundingClientRect().width || this.picture.width);
  }

  pointAt(event) {
    const box = this.svg.getBoundingClientRect();
    const fit = (value, most) => Math.min(Math.max(value, 0), most);
    return {
      x: fit(this.view.x + (event.clientX - box.left) * this.unit, this.picture.width),
      y: fit(this.view.y + (event.clientY - box.top) * this.unit, this.picture.height),
    };
  }

  // Pull an edge onto a nearby wall so rooms line up, or onto the grid when it's on.
  snap(value, axis, ignoreId) {
    const names = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
    const edges = this.blueprint.spaces.filter((s) => s.id !== ignoreId)
      .flatMap((s) => names.map((name) => s[name]));
    const nearest = edges.sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    if (Math.abs(nearest - value) < SNAP_SCREEN_PIXELS * this.unit) return nearest;
    return this.toGrid(value);
  }

  toGrid(value) {
    return this.hasGrid ? Math.round(value / this.gridSize) * this.gridSize : value;
  }

  pointerDown(event) {
    if (!this.picture || event.button !== 0) return;
    const start = this.pointAt(event);
    if (this.tool === 'hand') {
      this.svg.setPointerCapture(event.pointerId);
      this.drag = { mode: 'hand', from: [event.clientX, event.clientY] };
      return undefined;
    }
    if (this.tool === 'door') return this.add('doors', { ...start, meters: 1 });
    if (this.tool === 'exit') {
      const name = `Exit ${this.blueprint.exits.length + 1}`;
      return this.add('exits', { ...start, name, meters: 2, stepFree: false });
    }
    this.svg.setPointerCapture(event.pointerId);
    if (this.tool !== 'select') {
      this.drag = { mode: 'draw', start, end: start };
      return undefined;
    }
    const id = event.target.closest('[data-id]')?.dataset.id ?? null;
    const corner = event.target.dataset.corner?.split(' ');
    this.select(id);
    if (id) {
      event.preventDefault();
      this.svg.querySelector(`[data-id="${id}"]`)?.focus();
      this.drag = {
        mode: corner ? 'resize' : 'move', corner, start, before: this.blueprint, ...this.selected,
      };
    }
    return undefined;
  }

  pointerMove(event) {
    if (!this.drag) return;
    if (this.drag.mode === 'hand') {
      const [x, y] = this.drag.from;
      this.drag = { ...this.drag, from: [event.clientX, event.clientY] };
      this.look(panBy(this.view, this.picture, (x - event.clientX) * this.unit, (y - event.clientY) * this.unit));
      return;
    }
    const point = this.pointAt(event);
    const { mode, start, item, list, corner } = this.drag;
    if (mode === 'draw') {
      this.drag = { ...this.drag, end: point };
      this.render();
      return;
    }
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    let next;
    if (mode === 'resize') {
      const [side, end] = corner;
      next = {
        ...item, [side]: this.snap(point.x, 'x', item.id), [end]: this.snap(point.y, 'y', item.id),
      };
    } else if (list === 'spaces') {
      const left = this.snap(item.left + dx, 'x', item.id);
      const top = this.snap(item.top + dy, 'y', item.id);
      next = moveSpace(item, left - item.left, top - item.top);
    } else {
      next = { ...item, x: this.toGrid(item.x + dx), y: this.toGrid(item.y + dy) };
    }
    this.blueprint = this.withItem(list, next);
    this.render();
  }

  pointerUp() {
    const { drag } = this;
    this.drag = null;
    if (!drag || drag.mode === 'hand') return;
    if (drag.mode === 'draw') {
      this.finishDrawing(drag);
      return;
    }
    if (this.blueprint === drag.before) return;
    const { list, item } = this.selected;
    const tidy = list !== 'spaces' ? item : {
      ...item,
      left: Math.min(item.left, item.right), right: Math.max(item.left, item.right),
      top: Math.min(item.top, item.bottom), bottom: Math.max(item.top, item.bottom),
    };
    this.commit(this.withItem(list, tidy), drag.before);
  }

  finishDrawing({ start, end }) {
    const [x0, x1] = [start.x, end.x].sort((a, b) => a - b).map((x) => this.snap(x, 'x'));
    const [y0, y1] = [start.y, end.y].sort((a, b) => a - b).map((y) => this.snap(y, 'y'));
    if (Math.min(x1 - x0, y1 - y0) < SMALLEST_DRAG_SCREEN_PIXELS * this.unit) {
      this.render();
      return;
    }
    const kind = this.tool === 'hallway' ? 'hallway' : 'classroom';
    const box = { left: x0, right: x1, top: y0, bottom: y1 };
    const count = this.blueprint.spaces.filter((s) => isHallway(s) === (kind === 'hallway')).length + 1;
    this.add('spaces', {
      ...box, kind, name: `${kind === 'hallway' ? 'Hallway' : 'Room'} ${count}`,
      students: defaultStudents(kind, box, this.blueprint.metersPerPixel),
    });
  }

  keyDown(event) {
    if (event.key === 'Escape') this.select(null);
    if (!this.selected) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.deleteSelected();
    }
    if (!ARROWS[event.key]) return;
    event.preventDefault();
    const [dx, dy] = ARROWS[event.key].map((d) => (d * ARROW_METERS) / this.blueprint.metersPerPixel);
    const { list, item } = this.selected;
    this.commit(this.withItem(list, list === 'spaces' ? moveSpace(item, dx, dy)
      : { ...item, x: item.x + dx, y: item.y + dy }));
  }

  render() {
    if (!this.picture) return;
    const keepFocus = this.svg.contains(document.activeElement);
    const { spaces, doors, exits } = this.blueprint;
    const hallwaysFirst = [...spaces].sort((a, b) => isHallway(b) - isHallway(a));
    this.svg.replaceChildren(
      shape('image', { href: this.picture.url, width: this.picture.width, height: this.picture.height, opacity: this.pictureOpacity }),
      ...this.drawGrid(),
      ...hallwaysFirst.map((s) => this.drawSpace(s)),
      ...doors.map((d) => this.drawPoint(d, 'door', 'Door')),
      ...exits.map((e) => this.drawPoint(e, 'exit-mark', e.name)),
      ...this.drawChecks(),
      ...this.drawHandles(),
      ...this.drawDraft(),
    );
    if (keepFocus) this.svg.querySelector(`[data-id="${this.selectedId}"]`)?.focus();
  }

  drawGrid() {
    if (!this.hasGrid) return [];
    const step = this.gridSize * GRID_LINE_EVERY;
    const { width, height } = this.picture;
    const lines = [];
    for (let x = step; x < width; x += step) lines.push(`M${x} 0V${height}`);
    for (let y = step; y < height; y += step) lines.push(`M0 ${y}H${width}`);
    return [shape('path', { class: 'grid-lines', d: lines.join('') })];
  }

  // A question mark on everything the reader guessed at.
  drawChecks() {
    const { spaces, exits } = this.blueprint;
    const size = 9 * this.unit;
    return [...spaces.map((s) => ({ ...s, x: s.right - size * 1.6, y: s.top + size * 1.6 })), ...exits.map((e) => ({ ...e, x: e.x + size * 2.2, y: e.y }))]
      .filter(({ check }) => check).map(({ id, x, y }) => {
        const mark = shape('g', { class: 'guess', 'data-id': id });
        const text = shape('text', { x, y, 'font-size': size * 1.4 });
        text.textContent = '?';
        mark.append(shape('circle', { cx: x, cy: y, r: size }), text);
        return mark;
      });
  }

  itemAttributes(item, className, label) {
    return {
      'data-id': item.id, tabindex: 0, role: 'button', 'aria-label': item.check ? `${label}. Please check: ${item.check}` : label,
      class: `${className}${item.id === this.selectedId ? ' selected' : ''}${item.check ? ' unsure' : ''}`,
    };
  }

  drawSpace(space) {
    const group = shape('g', this.itemAttributes(space, isHallway(space) ? 'hallway' : 'room', space.name));
    const width = Math.abs(space.right - space.left);
    const height = Math.abs(space.bottom - space.top);
    const x = Math.min(space.left, space.right);
    const y = Math.min(space.top, space.bottom);
    group.append(shape('rect', { x, y, width, height }));
    const size = 12 * this.unit;
    const fits = (text) => text.length * size * LETTER_SHAPE < width && height > size;
    const text = [`${space.name} · ${space.students}`, space.name]
      .slice(isHallway(space) ? 1 : 0).find(fits);
    if (text) {
      const label = shape('text', { x: x + width / 2, y: y + height / 2, 'font-size': size });
      label.textContent = text;
      group.append(label);
    }
    return group;
  }

  drawPoint(item, className, label) {
    const group = shape('g', this.itemAttributes(item, className, label));
    const isExit = className === 'exit-mark';
    const size = (isExit ? 12 : 6) * this.unit;
    group.append(isExit
      ? shape('rect', { x: item.x - size, y: item.y - size, width: size * 2, height: size * 2, rx: size / 5 })
      : shape('circle', { cx: item.x, cy: item.y, r: size }));
    if (isExit) {
      const runner = shape('svg', {
        x: item.x - size, y: item.y - size, width: size * 2, height: size * 2, viewBox: '-3 -3 30 30',
      });
      runner.append(shape('use', { href: '#runner' }));
      group.append(runner);
      const text = shape('text', { x: item.x, y: item.y - size * 1.7, 'font-size': 12 * this.unit });
      text.textContent = item.name;
      group.append(text);
    }
    return group;
  }

  drawHandles() {
    const { selected } = this;
    if (selected?.list !== 'spaces') return [];
    const { item } = selected;
    return CORNERS.map(([side, end]) => shape('circle', {
      cx: item[side], cy: item[end], r: 7 * this.unit,
      class: 'handle', 'data-id': item.id, 'data-corner': `${side} ${end}`,
    }));
  }

  drawDraft() {
    if (this.drag?.mode !== 'draw') return [];
    const { start, end } = this.drag;
    return [shape('rect', {
      class: 'draft', x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y),
    })];
  }

  get buildingMeters() {
    const { spaces, metersPerPixel } = this.blueprint;
    if (spaces.length === 0) return null;
    const { left, right } = bounds(spaces);
    return (right - left) * metersPerPixel;
  }

  setBuildingMeters(meters) {
    const metersPerPixel = (this.blueprint.metersPerPixel * meters) / this.buildingMeters;
    this.commit({ ...this.blueprint, metersPerPixel });
  }
}
