// The Model Explorer: every building in one full-screen viewer.
import { buildSchool } from './blueprint.js';
import { element } from './format.js';
import { start } from './fx.js';
import { listenForInspector } from './inspector.js';
import { listenToTabs, openLayerPanel } from './layer-panel.js';
import { CAMPUS_LEVELS, drawLevels, schoolLevels } from './level-lines.js';
import { openMaterialPanel } from './material-panel.js';
import { usualLayers } from './model-layers.js';
import { PICTURE, captioned, savePicture, smallCopy } from './model-picture.js';
import { MINIATURE_FEATURES, featuresOf, oneOfEach } from './model-features.js';
import { isStill } from './motion-setting.js';
import { registerCommands } from './palette.js';
import { LIGHTS, MiniatureStage } from './miniature-stage.js';
import { keepPicture } from './picture-store.js';
import { noteModel } from './recent-models.js';
import { Simulation } from './simulation.js';
import { Stage } from './stage.js';
import { projects } from './store.js';
import { TEMPLATES, templatePicture } from './templates.js';
import { laterImage } from './thumbnail.js';
import { showViewStatus } from './view-status.js';
import { STYLES, fillStylePicker, rememberStyle, rememberedStyle } from './view-styles.js';

const AWAKE_MILLISECONDS = 1200;
const DOT_LIFT = 34; // pixels
const LABEL_HEIGHT = 34;
const CUT_AT = 2.8; // meters
const isPhone = window.matchMedia('(max-width: 860px)').matches; // the panels sit below the model there
const PANELS = 740; // pixels of width the panels on both sides cover
const VIEW = { turn: 0.16, tilt: 0.24, zoom: 1, frame: isPhone ? [-0.12, 0] : [0, -0.02], fit: isPhone ? [0.84, 0.8] : [Math.max(1 - PANELS / innerWidth, 0.4), 0.8], build: 1 };
// Educational has a note at the top, so the model stands lower.
const LOWER = isPhone ? {} : { frame: [0, -0.24], fit: [VIEW.fit[0], 0.62] };
const SCHOOL_FRAME = isPhone ? [-0.94, 0.7, -0.8, 0.8] : [-0.46, 0.4, -0.66, 0.74];
const MINIATURE = {
  id: 'miniature', kind: 'sample', name: 'ClearPath campus', facts: 'A school in miniature', people: 0, rooms: 0,
  about: 'A made-up school, built like a model you’d see in a museum. It’s here to explore, not to run drills in: the drill model only covers one floor.',
};
const $ = (id) => document.getElementById(id);

const describe = ({ id, kind, name, blueprint, about, href }) => {
  const { school } = buildSchool(blueprint);
  if (!school) return null; // an unfinished map has no model yet
  const people = school.rooms.reduce((sum, room) => sum + room.students, 0);
  return { id, kind, name, school, about, href, people, rooms: school.rooms.length, facts: `${people} students, ${school.rooms.length} rooms` };
};
const models = [
  MINIATURE,
  ...TEMPLATES.map((t) => describe({ id: t.id, kind: 'sample', name: t.name, about: `${t.about}. Made up for practice.`, blueprint: t.create().blueprint, href: `template=${t.id}` })),
  ...projects.all.filter((p) => !p.template).map((p) => describe({ id: p.id, kind: 'mine', name: p.name, about: 'Your own practice model, saved in this browser.', blueprint: p.blueprint, href: `project=${p.id}` })),
].filter(Boolean);

let current = null;
let features = [];
let chosen = null;
let light = 'morning';
let miniature = null;
let stage = null;
let drill = null;
let awakeUntil = 0;
let turning = false;
let layerPanel = null;
let materialPanel = null;
let openTab = () => {};

const onMiniature = () => current?.id === MINIATURE.id;
const styleNow = () => $('styles').querySelector(':checked').value;
const learning = () => styleNow() === 'learn';
const wake = () => { awakeUntil = performance.now() + AWAKE_MILLISECONDS; start(frameSchool); };

function frameSchool(elapsed, now) {
  if (!stage || onMiniature()) return false;
  if (turning && !isStill() && stage.solid) stage.solid.turn += elapsed * 0.3;
  stage.draw(drill, new Set(), 0, now);
  placeSpots();
  return turning || stage.moving || now < awakeUntil;
}

// Dots on the model. They follow it as it turns.
function placeSpots() {
  const box = $('viewport').getBoundingClientRect();
  const labels = [];
  [...$('spots').children].forEach((dot, i) => {
    const { at, layer } = features[i];
    let spot;
    if (onMiniature()) {
      const p = miniature.view.toScreen(at);
      spot = { x: p.x * box.width, y: p.y * box.height };
    } else if (stage.solid?.camera) {
      const p = stage.solid.toScreen(at.x, at.y, 3);
      spot = { x: p.x / stage.solid.ratio, y: p.y / stage.solid.ratio };
    } else return;
    // Notes hide when their part is switched off or cut away.
    const outOfSight = onMiniature() && ((miniature.view.look.cut > 0.5 && at[1] > CUT_AT) || miniature.layers[layer] === 0);
    // On a phone, dots would cover a small building's exit signs, so only the chosen one shows.
    dot.hidden = outOfSight || (isPhone && !onMiniature() && i !== chosen);
    const lift = onMiniature() ? 0 : DOT_LIFT; // clear of the room names and exit signs
    dot.style.transform = `translate(${spot.x}px, ${spot.y - lift}px) translate(-50%, -50%)`;
    if (learning() && i === chosen) drawPointer(spot, box);
    if (onMiniature() && !dot.hidden) labels.push({ i, ...spot, name: dot.lastElementChild });
  });
  clearLabels(labels);
  placeLevels(box);
}

function placeLevels(box) {
  if (onMiniature()) {
    const { view } = miniature;
    const onPage = (at) => { const p = view.toScreen(at); return { x: p.x * box.width, y: p.y * box.height }; };
    drawLevels($('levels'), CAMPUS_LEVELS, onPage, miniature.canTilt ? view.look.explode : 0);
    return;
  }
  const { solid } = stage;
  const onPage = ([x, y, up]) => { const p = solid.toScreen(x, y, up); return { x: p.x / solid.ratio, y: p.y / solid.ratio }; };
  drawLevels($('levels'), schoolLevels(current.school, { roof: layerPanel.layers.roof }), onPage, solid?.camera ? solid.look.explode : 0);
}

// Where names would cover each other, only the first one shows. The chosen one always does.
function clearLabels(labels) {
  const placed = [];
  labels.sort((a, b) => (b.i === chosen) - (a.i === chosen) || a.i - b.i).forEach(({ x, y, name }) => {
    name.dataset.width ??= name.offsetWidth;
    const half = Number(name.dataset.width) / 2 + 4;
    const free = placed.every((other) => Math.abs(other.x - x) > other.half + half || Math.abs(other.y - y) > LABEL_HEIGHT);
    name.classList.toggle('covered', !free);
    if (free) placed.push({ x, y, half });
  });
}

// The line from the note to the part it's about.
function drawPointer({ x, y }, box) {
  const note = $('idea').getBoundingClientRect();
  const [fromX, fromY] = [note.left - box.left + note.width / 2, note.bottom - box.top];
  const line = $('idea-line');
  line.hidden = y < fromY;
  line.style.transform = `translate(${fromX}px, ${fromY}px) rotate(${Math.atan2(y - fromY, x - fromX)}rad) scaleX(${Math.hypot(x - fromX, y - fromY)})`;
}

function choose(i) {
  chosen = chosen === i && !learning() ? null : i; // Educational always has a note open
  const feature = features[chosen];
  $('feature-title').textContent = feature?.name ?? 'Look closer';
  $('feature-text').textContent = feature?.text ?? 'Pick a dot on the model, or a name below.';
  document.querySelectorAll('#spots button, #features button').forEach((node) => node.setAttribute('aria-pressed', String(Number(node.dataset.i) === chosen)));
  showIdea(feature);
}

function showIdea(feature) {
  const shown = learning() && Boolean(feature?.idea);
  $('content').classList.toggle('learning', shown);
  $('idea').hidden = !shown;
  if (!shown) { $('idea-line').hidden = true; return; }
  $('idea-count').textContent = `Idea ${chosen + 1} of ${features.length}`;
  $('idea-term').textContent = feature.idea.term;
  $('idea-meaning').textContent = feature.idea.meaning;
  $('idea-example').textContent = `Here: ${feature.name}. ${feature.text}`;
  wake();
}

function stepIdea(by) {
  choose((chosen + by + features.length) % features.length);
}

function showFeatures() {
  const make = (text, i) => {
    const node = element('button', text);
    Object.assign(node, { type: 'button', onclick: () => choose(i) });
    node.dataset.i = i;
    return node;
  };
  $('spots').replaceChildren(...features.map(({ name }, i) => {
    const dot = make('', i);
    dot.append(element('b', i + 1), element('span', name, onMiniature() ? '' : 'visually-hidden')); // the other models already have names on them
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
  choose(learning() ? 0 : -1);
}

async function openMiniature() {
  if (miniature) return;
  $('loader').hidden = false;
  try {
    miniature = await MiniatureStage.open($('miniature-view'), {
      onProgress: (share) => $('loader').style.setProperty('--loaded', share.toFixed(3)),
      onFrame: () => { if (onMiniature()) placeSpots(); },
    });
    miniature.go(VIEW, { now: true });
    $('loader').hidden = true;
  } catch (error) {
    console.warn(error.message);
    $('loader').hidden = true;
    $('viewport').classList.add('poster');
  }
  showViewStatus($('view-status'), miniature);
}

// Which layers this model starts with, and whether it can be taken apart at all.
function beginLayers() {
  const usual = usualLayers(onMiniature() ? { roof: 1 } : {});
  layerPanel.begin(usual);
  applyLayers(usual);
  const works = onMiniature() ? Boolean(miniature?.canTilt) : Boolean(stage.solid);
  $('layer-list').hidden = !works;
  $('layers-reset').hidden = !works;
  $('layers-elsewhere').hidden = works;
  $('layers-note').textContent = works ? 'Take the model apart. Layers only change the picture, never a drill.'
    : 'The campus is showing as pictures here, and pictures can’t be taken apart. The practice buildings can.';
}

// Pictures of the campus can't change material, but every practice building can.
function beginMaterials() {
  const works = onMiniature() ? Boolean(miniature?.canTilt) : Boolean(stage.solid);
  $('materials-work').hidden = !works;
  $('materials-elsewhere').hidden = works;
  $('materials-note').textContent = works ? 'Try this building in another material. It’s a study of how things look, not of strength or safety.'
    : 'The campus is showing as pictures here, and a picture can’t change material. The practice buildings can.';
  materialPanel.stop();
  if (works) showMaterial(materialPanel.chosen);
}

function showMaterial(material) {
  if (onMiniature()) miniature?.setMaterial(material);
  else stage.solid?.setMaterial(material);
  wake();
}

// The model in a material, exactly as it stands on the page now.
function pictureIn(material) {
  const canvases = onMiniature() ? [miniature.canvas] : [$('map3d'), $('labels3d')];
  const view = onMiniature() ? miniature.view : stage.solid;
  const { finish, look } = view;
  if (onMiniature()) {
    const { finish: goal } = miniature;
    miniature.setMaterial(material, { now: true });
    view.look = miniature.wanted().look;
    view.draw(performance.now());
    miniature.finish = goal;
  } else {
    const goal = view.finishGoal;
    view.setMaterial(material, { now: true });
    stage.draw(drill, new Set(), 0, performance.now());
    view.finishGoal = goal;
  }
  const copy = Object.assign(document.createElement('canvas'), { width: canvases[0].width, height: canvases[0].height });
  const page = copy.getContext('2d');
  page.fillStyle = getComputedStyle($('content')).backgroundColor;
  page.fillRect(0, 0, copy.width, copy.height);
  canvases.forEach((canvas) => page.drawImage(canvas, 0, 0));
  Object.assign(view, { finish, look });
  wake();
  return copy;
}

function applyLayers(layers) {
  materialPanel.stop();
  if (onMiniature()) miniature?.setLayers(layers);
  else stage.solid?.setLayers(layers);
  wake();
}

// Draws the model by itself at a good size, whatever size the window is.
function drawPicture() {
  const { width, height, ratio } = PICTURE;
  const looks = STYLES[styleNow()].name;
  let layers;
  if (onMiniature()) {
    if (!miniature) throw new Error('The model isn’t ready yet.');
    layers = [miniature.pictureAt({ frame: [0, 0], fit: [0.9, 0.84], zoom: 1 }, PICTURE)];
  } else {
    const { view, solid } = stage;
    const frame = solid?.frame;
    if (solid) Object.assign(solid, { frame: [-0.9, 0.9, -0.88, 0.88] });
    view.setSize?.(width, height, ratio);
    stage.draw(drill, new Set(), 0, performance.now());
    layers = [$('map3d'), $('labels3d')].map((canvas) => { const copy = new OffscreenCanvas(canvas.width, canvas.height); copy.getContext('2d').drawImage(canvas, 0, 0); return copy; });
    if (solid) solid.frame = frame;
    view.resize();
  }
  wake();
  const words = [current.people ? current.facts : 'A school in miniature', `${looks} view`].join('. ');
  return captioned(layers, { name: current.name, facts: words, dark: onMiniature() && light === 'evening' });
}

const saveThisPicture = async () => savePicture(drawPicture(), `${current.name} ${STYLES[styleNow()].name}`);

// Keeps this view with the project in the workspace. A sample building becomes a project first.
async function keepThisView() {
  const looks = `${STYLES[styleNow()].name} view`;
  const canvas = drawPicture();
  const project = current.kind === 'mine' ? projects.get(current.id) : projects.openTemplate(current.id);
  if (!project) throw new Error('This project was deleted.');
  await keepPicture({ project: project.id, picture: await smallCopy(canvas), words: looks });
  const link = Object.assign(element('a', `See it with ${project.name}`), { href: `workspace.html#${project.id}` });
  $('kept-note').replaceChildren('Kept. ', link);
}

function openSchool(school) {
  drill = new Simulation({ school });
  drill.students = [];
  if (!stage) stage = new Stage(school, () => {}, { frame: SCHOOL_FRAME });
  else stage.setSchool(school);
  stage.setNames($('labels').getAttribute('aria-pressed') === 'true');
  stage.resize();
}

async function open(id, { build = true } = {}) {
  current = models.find((model) => model.id === id) ?? MINIATURE;
  history.replaceState(null, '', `#${current.id}`);
  $('name').textContent = current.name;
  $('open').hidden = onMiniature();
  $('keep-view').hidden = onMiniature();
  $('kept-note').replaceChildren();
  $('open').href = `simulator.html?${current.href}&build`;
  $('models').querySelectorAll('button').forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.id === current.id)));
  $('miniature-view').hidden = !onMiniature();
  $('school-space').hidden = onMiniature();
  $('view-status').hidden = !onMiniature();
  $('loader').hidden = true;
  if (onMiniature()) await openMiniature();
  else openSchool(current.school);
  $('about').textContent = current.about;
  noteModel(current.id);
  refreshFeatures();
  beginLayers();
  beginMaterials();
  applyStyle();
  if (build) rebuild();
  wake();
}

function refreshFeatures() {
  const all = onMiniature() ? (miniature ? MINIATURE_FEATURES : []) : featuresOf(current.school);
  features = learning() ? oneOfEach(all) : all;
  showFeatures();
}

function setLabels(on) {
  $('labels').setAttribute('aria-pressed', String(on));
  $('spots').hidden = !on;
  stage?.setNames(on);
  wake();
}

function pickStyle() {
  if (!learning()) rememberStyle(styleNow());
  if (learning()) setLabels(true);
  refreshFeatures();
  applyStyle();
}

function applyStyle() {
  const style = styleNow();
  materialPanel.stop();
  $('style-note').textContent = STYLES[style].tells;
  if (onMiniature()) miniature?.go({ style, light, frame: VIEW.frame, fit: VIEW.fit, ...(learning() ? LOWER : {}) });
  else {
    if (stage.solid && !isPhone) stage.solid.frame = learning() ? [-0.46, 0.4, -0.72, 0.3] : SCHOOL_FRAME;
    stage.setStyle(style);
    stage.solid?.setLight(light);
  }
  wake();
}

function rebuild() {
  if (onMiniature()) miniature?.rebuild();
  else stage.assemble();
  wake();
}

function reset() {
  setTurning(false);
  if (onMiniature()) {
    miniature.view.pan = [0, 0];
    miniature.go({ ...VIEW, ...(learning() ? LOWER : {}) });
  } else stage.faceForward();
  wake();
}

function setTurning(on) {
  turning = on;
  $('orbit').setAttribute('aria-pressed', String(on));
  if (miniature) miniature.orbiting = on && onMiniature();
  miniature?.wake();
  wake();
}

// The name is right beside the picture, so a screen reader can skip the picture.
function smallImage({ id, kind, name, school }) {
  const image = school ? laterImage(school, name, kind === 'sample' ? templatePicture(id, { small: true }) : null) : Object.assign(new Image(), { src: 'models/miniature/studio-02.webp' });
  Object.assign(image, { alt: '', width: 88, height: 58 });
  image.dataset.piecesOn = '';
  return image;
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
    model.image ??= smallImage(model);
    const words = element('span', model.name);
    words.append(element('small', model.facts));
    button.append(model.image, words);
    button.addEventListener('click', () => open(model.id));
    row.append(button);
    return row;
  }));
}

function listen() {
  fillStylePicker($('styles'), 'view', pickStyle, Object.entries(STYLES));
  $('idea-back').addEventListener('click', () => stepIdea(-1));
  $('idea-next').addEventListener('click', () => stepIdea(1));
  $('search').addEventListener('input', showModels);
  $('filter').addEventListener('change', showModels);
  $('sort').addEventListener('change', showModels);
  $('labels').addEventListener('click', () => setLabels($('labels').getAttribute('aria-pressed') !== 'true'));
  $('orbit').addEventListener('click', () => setTurning(!turning));
  $('light').addEventListener('click', () => {
    const names = onMiniature() && miniature ? miniature.lights : Object.keys(LIGHTS);
    light = names[(names.indexOf(light) + 1) % names.length];
    $('light').querySelector('span').textContent = `Light: ${LIGHTS[light].name.toLowerCase()}`;
    applyStyle();
  });
  $('replay').addEventListener('click', rebuild);
  layerPanel = openLayerPanel({ list: $('layer-list'), reset: $('layers-reset'), onChange: applyLayers });
  materialPanel = openMaterialPanel({
    list: $('material-list'), about: $('material-about'), compare: $('material-compare'), reset: $('material-reset'), viewport: $('viewport'), onPick: showMaterial, takePicture: pictureIn,
  });
  const tabs = [$('about-tab'), $('layers-tab'), $('materials-tab')];
  openTab = listenToTabs(tabs, (tab) => $('layers').setAttribute('aria-expanded', String(tab === tabs[1])));
  $('layers').addEventListener('click', () => {
    if ($('content').classList.contains('wide')) $('inspector-toggle').click();
    openTab(tabs[$('layers').getAttribute('aria-expanded') === 'true' ? 0 : 1]);
    if (isPhone) $('inspector').scrollIntoView({ block: 'start' });
  });
  ['layers', 'materials'].forEach((name) => $(`${name}-elsewhere`).addEventListener('click', () => open('school')));
  $('keep-view').addEventListener('click', () => keepThisView().catch((error) => { $('kept-note').textContent = `It couldn’t be kept. ${error.message}`; }));
  $('save').addEventListener('click', () => saveThisPicture().catch((error) => { console.warn(error.message); $('feature-text').textContent = 'The picture couldn’t be saved in this browser.'; }));
  $('zoom-in').addEventListener('click', () => { if (onMiniature()) miniature.zoomBy(1.25); else stage.zoom(1); wake(); });
  $('zoom-out').addEventListener('click', () => { if (onMiniature()) miniature.zoomBy(0.8); else stage.zoom(-1); wake(); });
  $('reset').addEventListener('click', reset);
  $('fullscreen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('content').requestFullscreen()));
  ['pointermove', 'click', 'keydown', 'wheel', 'clearpath-settings'].forEach((type) => window.addEventListener(type, wake, { passive: true }));
  new ResizeObserver(() => { materialPanel.stop(); stage?.resize(); wake(); }).observe($('viewport'));
  window.addEventListener('hashchange', () => { if (location.hash.slice(1) !== current.id) open(location.hash.slice(1)); });
  listenForInspector();
  registerCommands([
    { name: 'Reset the camera', icon: 'reset', run: reset },
    { name: 'Build this model again', icon: 'layers', run: rebuild },
    { name: 'Take this model apart', icon: 'layers', words: 'layers roof walls furniture wireframe', run: () => openTab($('layers-tab')) },
    { name: 'Material Studio', icon: 'cube', words: 'materials timber limestone glass concrete sage walls compare', run: () => openTab($('materials-tab')) },
    { name: 'Save a picture of this model', icon: 'save', words: 'export download image png', run: () => $('save').click() },
    { name: 'Educational view', icon: 'info', words: 'learn architecture ideas notes', run: startLearning },
    ...models.map((m) => ({ name: `Explore ${m.name}`, icon: 'cube', words: 'open model', run: () => open(m.id) })),
  ]);
}

function startLearning() {
  $('styles').querySelector('[value=learn]').checked = true;
  pickStyle();
}

listen();
const asked = new URLSearchParams(location.search);
const style = asked.get('view') ?? rememberedStyle(); // a link can open a style
if (Object.hasOwn(STYLES, style ?? '')) $('styles').querySelector(`[value=${style}]`).checked = true;
const first = open(location.hash.slice(1), { build: false });
showModels();
await first;
if (asked.get('panel') === 'materials') openTab($('materials-tab'));
