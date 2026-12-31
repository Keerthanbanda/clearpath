// The Accessibility chapter: a plan of the made-up school with two real routes on
// it, the nearest way out and the nearest one without steps.
import { element } from './format.js';
import { isStill } from './motion-setting.js';
import { walkingPath } from './routes.js';
import { createSampleSchool } from './school.js';
import { DONE, play } from './sound.js';
import { nearestExit, walksFrom } from './walks.js';

const SVG = 'http://www.w3.org/2000/svg';
const FIRST_ROOM = 'Room 109';
const SAME = 1; // meters; less than this is the same walk
const $ = (id) => document.getElementById(id);

const shape = (tag, attributes = {}, text = '') => {
  const node = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  node.textContent = text;
  return node;
};
const box = ({ x, y, w, h }, more) => shape('rect', { x, y, width: w, height: h, ...more });
const line = (points) => points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');

export function startAccess() {
  const school = createSampleSchool();
  // Meters from every room to every exit, worked out once.
  const meters = new Map(school.rooms.map(({ name }) => [name, new Map()]));
  school.exits.forEach((exit) => walksFrom(school, [exit]).forEach(({ room, nearest }) => meters.get(room).set(exit.id, nearest)));
  let ramps = new Set(school.exits.filter((exit) => exit.stepFree).map((exit) => exit.id));
  let room = FIRST_ROOM;

  const plan = $('access-plan');
  const [walk, rolling] = ['walk', 'rolling'].map((name) => shape('path', { class: `route ${name}`, pathLength: 1 }));
  const start = shape('circle', { r: 1.5, class: 'route-start' });
  const rooms = school.rooms.map((one) => {
    const node = box(one, { class: 'room', rx: 0.4 });
    node.addEventListener('click', () => pick(one.name));
    return { one, node };
  });
  const exits = school.exits.map((exit) => {
    const sideways = exit.w > exit.h;
    const [x, y] = [exit.x + exit.w / 2, exit.y + exit.h / 2];
    const [dx, dy] = { top: [0, -4], bottom: [0, 5], left: [-3, 0], right: [3, 0] }[exit.side];
    const mark = shape('g', { class: 'plan-exit' });
    mark.append(box({ x: x - (sideways ? 3 : 0.8), y: y - (sideways ? 0.8 : 3), w: sideways ? 6 : 1.6, h: sideways ? 1.6 : 6 }, {}));
    mark.append(shape('text', { x: x + dx, y: y + dy + 0.8, 'text-anchor': { left: 'end', right: 'start' }[exit.side] ?? 'middle' }, exit.name));
    return { exit, mark };
  });
  plan.append(box({ x: 0, y: 0, w: school.width, h: school.height }, { class: 'walls' }), ...school.hallways.map((hall) => box(hall, { class: 'hall' })),
    ...rooms.map(({ node }) => node), ...school.rooms.flatMap(({ doors }) => doors.map((door) => box(door, { class: 'hall' }))), ...exits.map(({ mark }) => mark), walk, rolling, start);

  $('access-room').append(...school.rooms.map(({ name }) => new Option(name, name, name === room, name === room)));
  $('access-room').addEventListener('change', (e) => pick(e.target.value));
  $('access-exits').append(...school.exits.map((exit) => {
    const label = element('label', '', 'ramp');
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: ramps.has(exit.id) });
    const kind = element('i', ramps.has(exit.id) ? 'Step-free' : 'Steps');
    input.addEventListener('change', () => {
      ramps = new Set(input.checked ? [...ramps, exit.id] : [...ramps].filter((id) => id !== exit.id));
      kind.textContent = input.checked ? 'Step-free' : 'Steps';
      show();
      play(DONE);
    });
    label.append(input, element('span', exit.name), kind);
    return label;
  }));

  function pick(name) {
    room = name;
    $('access-room').value = name;
    show();
  }

  function show() {
    const distances = meters.get(room);
    const near = nearestExit(distances, school.exits);
    const flat = nearestExit(distances, school.exits.filter((exit) => ramps.has(exit.id)));
    rooms.forEach(({ one, node }) => node.classList.toggle('picked', one.name === room));
    exits.forEach(({ exit, mark }) => mark.classList.toggle('steps', !ramps.has(exit.id)));
    const path = walkingPath(school, room, near.id);
    walk.setAttribute('d', line(path));
    rolling.setAttribute('d', flat ? line(walkingPath(school, room, flat.id)) : '');
    start.setAttribute('cx', path[0].x);
    start.setAttribute('cy', path[0].y);
    if (!isStill()) [walk, rolling].forEach((route) => route.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.16, 1, .3, 1)' }));
    $('near-exit').textContent = `${near.name}, ${Math.round(distances.get(near.id))} m`;
    $('flat-exit').textContent = flat ? `${flat.name}, ${Math.round(distances.get(flat.id))} m` : 'No way out alone';
    const extra = flat ? distances.get(flat.id) - distances.get(near.id) : Infinity;
    $('access-result').textContent = !flat ? 'With steps at every exit, someone who uses a wheelchair can’t leave by themselves in this model.'
      : extra > SAME ? `From ${room}, avoiding steps means going ${Math.round(extra)} meters farther.` : `With no steps at the ${near.name.toLowerCase()}, everyone in ${room} can use it.`;
  }
  show();
}
