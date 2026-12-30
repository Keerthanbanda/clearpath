// The Model Explorer: every building in one full-screen viewer.
import { buildSchool } from './blueprint.js';
import { element } from './format.js';
import { start } from './fx.js';
import { listenForInspector } from './inspector.js';
import { PAVILION_FEATURES, featuresOf } from './model-features.js';
import { isStill } from './motion-setting.js';
import { registerCommands } from './palette.js';
import { LIGHTS, PavilionStage } from './pavilion-stage.js';
import { Simulation } from './simulation.js';
import { Stage } from './stage.js';
import { projects } from './store.js';
import { TEMPLATES } from './templates.js';
import { pictureOf } from './thumbnail.js';
import { fillStylePicker } from './view-styles.js';

const AWAKE_MILLISECONDS = 1200;
const DOT_LIFT = 34; // pixels
const isPhone = window.matchMedia('(max-width: 860px)').matches; // the panels sit below the model there
const VIEW = { turn: -0.2, tilt: 0.2, zoom: 1, frame: isPhone ? [-0.12, 0] : [0, -0.02], fit: isPhone ? [0.84, 0.8] : [0.56, 0.76], build: 1 };
const PAVILION = {
  id: 'pavilion', kind: 'sample', name: 'Learning pavilion', facts: 'Two floors around a tree', people: 0, rooms: 0,
  about: 'A made-up building with no straight walls. It’s here to explore, not to run drills in: the drill model only covers one floor.',
};
const $ = (id) => document.getElementById(id);

const describe = ({ id, kind, name, blueprint, about, href }) => {
  const { school } = buildSchool(blueprint);
  if (!school) return null; // an unfinished map has no model yet
  const people = school.rooms.reduce((sum, room) => sum + room.students, 0);
  return { id, kind, name, school, about, href, people, rooms: school.rooms.length, facts: `${people} students, ${school.rooms.length} rooms` };
};
const models = [
  PAVILION,
  ...TEMPLATES.map((t) => describe({ id: t.id, kind: 'sample', name: t.name, about: `${t.about}. Made up for practice.`, blueprint: t.create().blueprint, href: `template=${t.id}` })),
  ...projects.all.filter((p) => !p.template).map((p) => describe({ id: p.id, kind: 'mine', name: p.name, about: 'Your own practice model, saved in this browser.', blueprint: p.blueprint, href: `project=${p.id}` })),
].filter(Boolean);

let current = null;
let features = [];
let chosen = null;
let light = 'morning';
let pavilion = null;
let stage = null;
let drill = null;
let awakeUntil = 0;
let turning = false;

const onPavilion = () => current?.id === PAVILION.id;
const wake = () => { awakeUntil = performance.now() + AWAKE_MILLISECONDS; start(frameSchool); };

function frameSchool(elapsed, now) {
  if (!stage || onPavilion()) return false;
  if (turning && !isStill() && stage.solid) stage.solid.turn += elapsed * 0.3;
  stage.draw(drill, new Set(), 0, now);
  placeSpots();
  return turning || stage.moving || now < awakeUntil;
}

// Dots on the model. They follow it as it turns.
function placeSpots() {
  const box = $('viewport').getBoundingClientRect();
  [...$('spots').children].forEach((dot, i) => {
    const { at } = features[i];
    let spot;
    if (onPavilion()) {
      const p = pavilion.view.toScreen(at);
      spot = { x: p.x * box.width, y: p.y * box.height };
    } else if (stage.solid?.camera) {
      const p = stage.solid.toScreen(at.x, at.y, 3);
      spot = { x: p.x / stage.solid.ratio, y: p.y / stage.solid.ratio };
    } else return;
    const lift = onPavilion() ? 0 : DOT_LIFT; // clear of the room names and exit signs
    dot.style.transform = `translate(${spot.x}px, ${spot.y - lift}px) translate(-50%, -50%)`;
  });
}

function choose(i) {
  chosen = chosen === i ? null : i;
  const feature = features[chosen];
  $('feature-title').textContent = feature?.name ?? 'Look closer';
  $('feature-text').textContent = feature?.text ?? 'Pick a dot on the model, or a name below.';
  document.querySelectorAll('#spots button, #features button').forEach((node) => node.setAttribute('aria-pressed', String(Number(node.dataset.i) === chosen)));
}

function showFeatures() {
  const make = (text, i) => {
    const node = element('button', text);
    Object.assign(node, { type: 'button', onclick: () => choose(i) });
    node.dataset.i = i;
    return node;
  };
  $('spots').replaceChildren(...features.map(({ name }, i) => {
    const dot = make(String(i + 1), i);
    dot.setAttribute('aria-label', name);
    dot.title = name;
    return dot;
  }));
  $('features').replaceChildren(...features.map(({ name }, i) => {
    const row = element('li');
    const button = make(name, i);
    button.prepend(element('b', i + 1));
    row.append(button);
    return row;
  }));
  chosen = -1;
  choose(-1);
}

async function openPavilion() {
  if (pavilion) return;
  $('loader').hidden = false;
  try {
    pavilion = await PavilionStage.open($('pavilion-view'), {
      onProgress: (share) => $('loader').style.setProperty('--loaded', share.toFixed(3)),
      onFrame: () => { if (onPavilion()) placeSpots(); },
    });
    pavilion.go(VIEW, { now: true });
    $('loader').hidden = true;
    if (pavilion.view.isPictures) PAVILION.about += ' This browser can’t draw it live, so you’re turning pictures of the model taken ahead of time.';
  } catch (error) {
    console.warn(error.message);
    $('loader').hidden = true;
    $('viewport').classList.add('poster');
    PAVILION.about += ' This is a still picture: the model couldn’t be loaded.';
  }
}

function openSchool(school) {
  drill = new Simulation({ school });
  drill.students = [];
  if (!stage) stage = new Stage(school, () => {}, { frame: isPhone ? [-0.94, 0.7, -0.8, 0.8] : [-0.46, 0.4, -0.66, 0.74] });
  else stage.setSchool(school);
  stage.setNames($('labels').getAttribute('aria-pressed') === 'true');
  stage.resize();
}

async function open(id, { build = true } = {}) {
  current = models.find((model) => model.id === id) ?? PAVILION;
  history.replaceState(null, '', `#${current.id}`);
  $('name').textContent = current.name;
  $('open').hidden = onPavilion();
  $('open').href = `simulator.html?${current.href}&build`;
  $('models').querySelectorAll('button').forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.id === current.id)));
  $('pavilion-view').hidden = !onPavilion();
  $('school-space').hidden = onPavilion();
  $('loader').hidden = true;
  if (onPavilion()) await openPavilion();
  else openSchool(current.school);
  $('about').textContent = current.about;
  features = onPavilion() ? (pavilion ? PAVILION_FEATURES : []) : featuresOf(current.school);
  showFeatures();
  applyStyle();
  if (build) rebuild();
  wake();
}

function applyStyle() {
  const style = $('styles').querySelector(':checked').value;
  if (onPavilion()) pavilion?.go({ style, light });
  else {
    stage.setStyle(style);
    stage.solid?.setLight(light);
  }
  wake();
}

function rebuild() {
  if (onPavilion()) pavilion?.rebuild();
  else stage.assemble();
  wake();
}

function reset() {
  setTurning(false);
  if (onPavilion()) {
    pavilion.view.pan = [0, 0];
    pavilion.go(VIEW);
  } else stage.faceForward();
  wake();
}

function setTurning(on) {
  turning = on;
  $('orbit').setAttribute('aria-pressed', String(on));
  if (pavilion) pavilion.orbiting = on && onPavilion();
  pavilion?.wake();
  wake();
}

function showModels() {
  const text = $('search').value.trim().toLowerCase();
  const kind = document.querySelector('[name=filter]:checked').value;
  const order = { name: (a, b) => a.name.localeCompare(b.name), people: (a, b) => b.people - a.people, rooms: (a, b) => b.rooms - a.rooms }[$('sort').value];
  const shown = models.filter((m) => (kind === 'all' || m.kind === kind) && m.name.toLowerCase().includes(text)).sort(order);
  $('no-models').hidden = shown.length > 0;
  $('no-models').textContent = kind === 'mine' && !text ? 'You haven’t made a model yet. Blueprint Studio is the place to start.' : 'No building has that name.';
  $('models').replaceChildren(...shown.map((model) => {
    const row = element('li');
    const button = element('button');
    button.type = 'button';
    button.dataset.id = model.id;
    button.setAttribute('aria-pressed', String(model.id === current?.id));
    model.picture ??= model.school ? pictureOf(model.school, { width: 176, height: 116 }) : 'samples/icon.svg';
    const image = Object.assign(new Image(88, 58), { src: model.picture, alt: '' });
    image.dataset.piecesOn = '';
    const words = element('span', model.name);
    words.append(element('small', model.facts));
    button.append(image, words);
    button.addEventListener('click', () => open(model.id));
    row.append(button);
    return row;
  }));
}

function listen() {
  fillStylePicker($('styles'), 'view', applyStyle);
  $('search').addEventListener('input', showModels);
  $('filter').addEventListener('change', showModels);
  $('sort').addEventListener('change', showModels);
  $('labels').addEventListener('click', () => {
    const on = $('labels').getAttribute('aria-pressed') !== 'true';
    $('labels').setAttribute('aria-pressed', String(on));
    $('spots').hidden = !on;
    stage?.setNames(on);
    wake();
  });
  $('orbit').addEventListener('click', () => setTurning(!turning));
  $('light').addEventListener('click', () => {
    const names = Object.keys(LIGHTS);
    light = names[(names.indexOf(light) + 1) % names.length];
    $('light').querySelector('span').textContent = `Light: ${LIGHTS[light].name.toLowerCase()}`;
    applyStyle();
  });
  $('replay').addEventListener('click', rebuild);
  $('zoom-in').addEventListener('click', () => { if (onPavilion()) pavilion.zoomBy(1.25); else stage.zoom(1); wake(); });
  $('zoom-out').addEventListener('click', () => { if (onPavilion()) pavilion.zoomBy(0.8); else stage.zoom(-1); wake(); });
  $('reset').addEventListener('click', reset);
  $('fullscreen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('content').requestFullscreen()));
  ['pointermove', 'click', 'keydown', 'wheel', 'clearpath-settings'].forEach((type) => window.addEventListener(type, wake, { passive: true }));
  new ResizeObserver(() => { stage?.resize(); wake(); }).observe($('viewport'));
  window.addEventListener('hashchange', () => { if (location.hash.slice(1) !== current.id) open(location.hash.slice(1)); });
  listenForInspector();
  registerCommands([
    { name: 'Reset the camera', icon: 'reset', run: reset },
    { name: 'Build this model again', icon: 'layers', run: rebuild },
    ...models.map((m) => ({ name: `Explore ${m.name}`, icon: 'cube', words: 'open model', run: () => open(m.id) })),
  ]);
}

listen();
const first = open(location.hash.slice(1), { build: false });
showModels();
await first;
