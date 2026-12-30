// The hands-on part of each basics lesson. Every function fills `box` and calls
// `done()` once the visitor has finished the task.
import { buildSchool } from './blueprint.js';
import { recordDrill } from './drill.js';
import { element, formatTime } from './format.js';
import { lineChart } from './line-chart.js';
import { measure } from './measure.js';
import { PLAN_SYMBOLS } from './plan-symbols.js';
import { Renderer } from './renderer.js';
import { Simulation, USUAL_ASSUMPTIONS } from './simulation.js';
import { templateById } from './templates.js';
import { pictureOf } from './thumbnail.js';
import { walkBars, walkKey } from './walk-bars.js';
import { walksFrom } from './walks.js';

const TRIES = 3;
const NEAR_HALF = 0.04; // how close to half counts
const SAME_WALK = 1; // meters
const learningCenter = () => buildSchool(templateById('learning-center').create().blueprint).school;
const symbolNamed = (id) => PLAN_SYMBOLS.find((symbol) => symbol.id === id);

const note = () => {
  const node = element('p', '', 'activity-note');
  node.setAttribute('role', 'status');
  return node;
};

// Where each symbol sits on the little plan: x, y and size.
const PLACES = { door: [150, 96, 48], window: [250, -18, 60], stairs: [412, 60, 74], ramp: [-14, 150, 78], scale: [330, 262, 62] };

function findSymbols(box, { find }, done) {
  const holder = document.createElement('template');
  holder.innerHTML = `<svg viewBox="-24 -24 520 350" class="find-plan" role="group" aria-label="A small made-up plan">
    <path d="M20 12H250M310 12H470V60M470 136V240H20V228M20 150V12M20 132H150M198 132H330V240M330 12V80" fill="none" stroke="currentColor" stroke-width="9"/>
    ${[['Studio', 130, 76], ['Workshop', 400, 190], ['Office', 170, 194], ['Entry', 400, 44]].map(([name, x, y]) => `<text x="${x}" y="${y}">${name}</text>`).join('')}
    ${find.map((id) => { const [x, y, size] = PLACES[id]; const { looks, art } = symbolNamed(id); return `<g tabindex="0" role="button" data-id="${id}" aria-label="${looks}"><rect x="${x - 5}" y="${y - 5}" width="${size + 10}" height="${size + 10}" rx="8"/><svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${art}</svg></g>`; }).join('')}</svg>`;
  const plan = holder.content.firstElementChild;
  const ask = element('p', '', 'activity-ask');
  const said = note();
  let turn = 0;
  const next = () => { ask.textContent = turn < find.length ? `Where is the ${symbolNamed(find[turn]).name.toLowerCase()}?` : 'You found all of them.'; };
  const pick = (target) => {
    const group = target.closest('[data-id]');
    if (!group || turn >= find.length) return;
    const picked = symbolNamed(group.dataset.id);
    if (picked.id !== find[turn]) {
      said.textContent = `That one is a ${picked.name.toLowerCase()}. ${picked.means}`;
      return;
    }
    group.classList.add('found');
    said.textContent = `Yes. ${picked.means}`;
    turn += 1;
    next();
    if (turn === find.length) done();
  };
  plan.addEventListener('click', (e) => pick(e.target));
  plan.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e.target); } });
  next();
  box.append(ask, plan, said);
}

function drawingAndModel() {
  const school = buildSchool(templateById('community-center').create().blueprint).school;
  const pair = element('div', '', 'drawing-model');
  const flat = element('figure');
  const canvas = element('canvas');
  const space = element('div', '', 'flat-space');
  space.append(canvas);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The community center as a flat drawing');
  flat.append(space, element('figcaption', 'Flat drawing'));
  const solid = element('figure');
  solid.append(Object.assign(new Image(640, 420), { src: pictureOf(school), alt: 'The same community center as a 3D model' }), element('figcaption', '3D model'));
  pair.append(flat, solid);
  requestAnimationFrame(() => {
    const empty = new Simulation({ school });
    empty.students = [];
    const renderer = new Renderer(canvas, school);
    renderer.resize();
    renderer.draw(empty, new Set(), 0, 0);
  });
  return pair;
}

function sortThings(box, { groups, items, visual }, done) {
  if (visual) box.append(drawingAndModel());
  const list = element('ul', '', 'sort-list');
  const said = note();
  const answers = new Map();
  items.forEach((item, i) => {
    const row = element('li');
    const set = element('fieldset');
    const why = element('small');
    set.append(element('legend', item.text), ...groups.map((name, group) => {
      const label = element('label');
      const input = Object.assign(document.createElement('input'), { type: 'radio', name: `sort-${i}` });
      input.addEventListener('change', () => {
        const right = group === item.group;
        answers.set(i, right);
        row.className = right ? 'right' : 'wrong';
        why.textContent = `${right ? 'Yes.' : 'Think again.'} ${item.why}`;
        const correct = [...answers.values()].filter(Boolean).length;
        said.textContent = correct === items.length ? 'All sorted.' : `${correct} of ${items.length} sorted.`;
        if (correct === items.length) done();
      });
      label.append(input, element('span', name));
      return label;
    }));
    why.setAttribute('role', 'status');
    row.append(set, why);
    list.append(row);
  });
  box.append(list, said);
}

function slider(label, { min, max, step, value, text }, onChange) {
  const row = element('label', label, 'slider');
  const output = element('output', text(value));
  const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step, ariaLabel: label }); // the label itself would name the number
  input.value = value;
  input.addEventListener('input', () => { output.textContent = text(Number(input.value)); });
  input.addEventListener('change', onChange);
  row.append(output, input);
  return { row, read: () => Number(input.value) };
}

function tryAssumptions(box, _, done) {
  const school = learningCenter();
  const speed = slider('Walking speed', { min: 0.6, max: 1.6, step: 0.1, value: USUAL_ASSUMPTIONS.walkSpeed, text: (n) => `${n.toFixed(1)} m/s` }, run);
  const start = slider('Slowest room starts after', { min: 0, max: 60, step: 5, value: USUAL_ASSUMPTIONS.reactionSpread, text: (n) => `${n + 4} s` }, run);
  const list = element('ol', '', 'try-list');
  const said = note();
  const tries = new Map();
  async function run() {
    const assumptions = { walkSpeed: speed.read(), reactionSpread: start.read() };
    const name = `${assumptions.walkSpeed.toFixed(1)} m/s, last start at ${assumptions.reactionSpread + 4} s`;
    if (tries.has(name)) return;
    said.textContent = 'Running five crowds…';
    try {
      const [{ seconds }] = await measure([{ school, assumptions }]);
      tries.set(name, seconds);
    } catch (error) { said.textContent = error.message; return; }
    const longest = Math.max(...tries.values());
    list.replaceChildren(...[...tries].map(([label, time]) => {
      const row = element('li');
      const bar = element('i', '', 'bar');
      bar.style.setProperty('--share', time / longest);
      row.append(element('span', label), element('b', formatTime(time)), bar);
      return row;
    }));
    const times = [...tries.values()];
    const spread = Math.round(Math.max(...times) - Math.min(...times));
    said.textContent = tries.size === 1 ? 'That’s the usual setting. Now change something.' : `Same building, same people. The answers are ${spread} seconds apart.`;
    if (tries.size >= TRIES) done();
  }
  box.append(speed.row, start.row, list, said);
  run();
}

function tryInclusive(box, _, done) {
  const school = learningCenter();
  let open = new Set(school.exits.filter((exit) => exit.stepFree).map((exit) => exit.id));
  const bars = element('div');
  const said = note();
  const show = () => {
    const walks = walksFrom({ ...school, exits: school.exits.map((exit) => ({ ...exit, stepFree: open.has(exit.id) })) });
    bars.replaceChildren(walkKey(), walkBars(walks));
    const longer = walks.filter(({ extra }) => extra > SAME_WALK).length;
    said.textContent = open.size === 0 ? 'Now nobody using a wheelchair can leave by themselves.'
      : longer > 0 ? `${longer} of ${walks.length} rooms have a longer walk without steps.` : 'Every room now has the same walk for everyone.';
    if (longer === 0 && open.size > 0) done();
  };
  const set = element('fieldset', '', 'activity-exits');
  set.append(element('legend', 'Which exits have a ramp?'), ...school.exits.map((exit) => {
    const label = element('label', '', 'check');
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: open.has(exit.id) });
    input.addEventListener('change', () => { open = new Set(input.checked ? [...open, exit.id] : [...open].filter((id) => id !== exit.id)); show(); });
    label.append(input, element('span', exit.name));
    return label;
  }));
  box.append(set, bars, said);
  show();
}

function tryChart(box, _, done) {
  const { points, people } = recordDrill({ school: learningCenter() });
  const chart = lineChart([{ name: '', points, people }]);
  const said = note();
  const read = () => {
    const seconds = Number(chart.querySelector('input').value);
    const out = points.findLast((p) => p.seconds <= seconds)?.safe ?? 0;
    const share = out / people;
    const found = Math.abs(share - 0.5) <= NEAR_HALF;
    said.textContent = found ? `That’s it: ${out} of ${people} are out after ${formatTime(seconds)}.` : share < 0.5 ? 'Fewer than half are out. Go later.' : 'More than half are out. Go earlier.';
    if (found) done();
  };
  chart.querySelector('.plot').addEventListener('pointermove', read);
  chart.querySelector('input').addEventListener('input', read);
  chart.querySelector('input').value = 0;
  chart.querySelector('input').dispatchEvent(new Event('input'));
  box.append(chart, said);
}

export const ACTIVITY_KINDS = {
  find: findSymbols, sort: sortThings, 'try-assumptions': tryAssumptions, 'try-inclusive': tryInclusive, 'try-chart': tryChart,
};
