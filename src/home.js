// The home page: four chapters that share one 3D building.
import { buildSchool } from './blueprint.js';
import { measureDrill } from './drill.js';
import { paintForeground } from './foliage.js';
import { element, symbol } from './format.js';
import { Dissolve } from './fx-dissolve.js';
import { closeDialog, openDialog } from './fx-dialog.js';
import { countTo, splitWords } from './fx-type.js';
import { allows, isStill } from './motion-setting.js';
import { registerCommands } from './palette.js';
import { PavilionStage } from './pavilion-stage.js';
import { createSampleSchool } from './school.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { DONE, TAP, play as playSound } from './sound.js';
import { TEMPLATES } from './templates.js';
import { pictureOf } from './thumbnail.js';
import { fillStylePicker } from './view-styles.js';

const VISITED = 'clearpath-visited';
const SLOWER = 30; // seconds, for the question in the last chapter
const QUIZ_CROWDS = [501, 502];
const SWIPE = 60; // pixels
const NAMES = ['discover', 'create', 'explore', 'learn'];
// Where the camera goes for each chapter. On a phone the model has its own space.
const VIEWS = {
  discover: { style: 'studio', light: 'morning', turn: -0.12, tilt: 0.115, zoom: 1, frame: [0.3, -0.04], fit: [0.76, 0.9], build: 1 },
  create: { style: 'blueprint', light: 'morning', turn: 0.5, tilt: 0.42, zoom: 1, frame: [-0.36, 0.02], fit: [0.58, 0.8], build: 1 },
  explore: { style: 'exploded', light: 'noon', turn: -0.5, tilt: 0.24, zoom: 1, frame: [0.06, -0.02], fit: [0.5, 0.88], build: 1 },
  learn: { style: 'studio', light: 'evening', turn: 0.36, tilt: 0.16, zoom: 1, frame: [0.44, -0.05], fit: [0.6, 0.84], build: 1 },
};
const $ = (id) => document.getElementById(id);
const main = $('content');
const isPhone = () => innerWidth <= 860;
const viewOf = (name) => ({ ...VIEWS[name], ...(isPhone() ? { frame: [0, -0.02], fit: [0.96, 0.86] } : {}) });

let stage = null;
let dissolve = null;
let chapter = 'discover';
let changing = false;
let waiting = null;

function showWords(name) {
  NAMES.forEach((other) => { $(`chapter-${other}`).hidden = other !== name; });
  const title = $(`title-${name}`);
  splitWords(title);
  title.classList.remove('arrived');
  title.getBoundingClientRect(); // so the words start from below their masks
  title.classList.add('arrived');
  if (!isStill()) {
    $(`chapter-${name}`).querySelectorAll(':scope > :not(h1, h2)').forEach((item, i) => item.animate(
      [{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], { duration: 700, delay: 260 + i * 90, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
  }
}

function showPlace(name) {
  const place = NAMES.indexOf(name);
  main.dataset.chapter = name;
  $('chapter-tabs').style.setProperty('--place', place);
  $('chapter-tabs').querySelectorAll('a').forEach((link, i) => (i === place ? link.setAttribute('aria-current', 'step') : link.removeAttribute('aria-current')));
  $('previous').disabled = place === 0;
  $('next').disabled = place === NAMES.length - 1;
  $('foreground').style.opacity = name === 'discover' ? 1 : 0;
}

async function open(name, { quick = false } = {}) {
  if (name === chapter && !quick) return;
  if (changing) { waiting = name; return; } // finish this change first, then go there
  changing = true;
  const direction = NAMES.indexOf(name) >= NAMES.indexOf(chapter) ? 1 : -1;
  chapter = name;
  showPlace(name);
  try {
    if (stage && dissolve && !quick && allows('pages')) {
      // Take a picture before and after, then let the pieces travel between them.
      const before = stage.picture();
      stage.orbiting = false;
      stage.go(viewOf(name), { now: true });
      const after = stage.picture();
      stage.view.hidden = true;
      stage.wake();
      showWords(name);
      await dissolve.play(before, after, direction);
    } else {
      stage?.go(viewOf(name), { now: quick || isStill() });
      showWords(name);
    }
  } finally {
    if (stage) stage.view.hidden = false;
    stage?.wake();
    changing = false;
  }
  showTools();
  if (name === 'learn') countTo($('fact'), 71, (n) => `${Math.round(n)}%`);
  if (waiting && waiting !== chapter) { const next = waiting; waiting = null; open(next); }
  waiting = null;
}

// Every chapter has its own address, so Back works and links can point to one.
const chapterInAddress = () => (NAMES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'discover');
function step(by) {
  const next = NAMES[NAMES.indexOf(chapter) + by];
  if (next) location.hash = next;
}

function listenForChapters() {
  window.addEventListener('hashchange', () => open(chapterInAddress()));
  $('next').addEventListener('click', () => { playSound(TAP); step(1); });
  $('previous').addEventListener('click', () => { playSound(TAP); step(-1); });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea, dialog, [role=toolbar]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (by) step(by);
  });
  let from = null;
  main.addEventListener('touchstart', (e) => { from = e.target.closest('#pavilion, input') || e.touches.length > 1 ? null : e.touches[0]; }, { passive: true });
  main.addEventListener('touchend', (e) => {
    if (!from) return;
    const [dx, dy] = [e.changedTouches[0].clientX - from.clientX, e.changedTouches[0].clientY - from.clientY];
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.8) step(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function showTools() {
  if (!stage) return;
  $('orbit').setAttribute('aria-pressed', String(stage.orbiting));
  $('blueprint').setAttribute('aria-pressed', String(stage.goal.style === 'blueprint'));
  $('evening').setAttribute('aria-pressed', String(stage.goal.light === 'evening'));
  const style = $('styles').querySelector(`[value=${stage.goal.style}]`);
  if (style) style.checked = true;
}

function listenForTools() {
  const tool = (id, action) => $(id).addEventListener('click', () => { action(); showTools(); });
  tool('orbit', () => { stage.orbiting = !stage.orbiting; stage.wake(); });
  tool('reset', () => { stage.orbiting = false; stage.view.pan = [0, 0]; stage.go(viewOf(chapter)); });
  tool('blueprint', () => stage.go({ style: stage.goal.style === 'blueprint' ? 'studio' : 'blueprint' }));
  tool('zoom-in', () => stage.zoomBy(1.25));
  tool('zoom-out', () => stage.zoomBy(0.8));
  tool('replay', () => { stage.go({ style: 'studio' }); stage.rebuild(); });
  tool('evening', () => stage.go({ light: stage.goal.light === 'evening' ? 'morning' : 'evening' }));
  tool('fullscreen', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  tool('more', () => {
    const opening = $('more-tools').hidden;
    $('more-tools').hidden = !opening;
    $('more').setAttribute('aria-expanded', String(opening));
  });
  $('build').addEventListener('input', () => stage.go({ build: Math.max($('build').value / 100, 0.02), style: 'studio' }));
  fillStylePicker($('styles'), 'style', (style) => { stage.go({ style }); showTools(); });
  registerCommands([
    { name: 'Reset the camera', icon: 'reset', run: () => $('reset').click() },
    { name: 'Switch blueprint view', icon: 'blueprint', run: () => $('blueprint').click() },
    { name: 'Watch it being built', icon: 'layers', run: () => $('replay').click() },
  ]);
}

// The opening plays once per visitor: lines, walls, light, then the words.
function isFirstVisit() {
  try {
    const first = !localStorage.getItem(VISITED);
    localStorage.setItem(VISITED, 'yes');
    return first;
  } catch {
    return false;
  }
}

async function playOpening() {
  main.classList.add('opening');
  $('skip').hidden = false;
  stage.view.build = 0;
  stage.go({ build: 1 });
  await new Promise((done) => {
    const check = setInterval(() => { if (stage.view.build >= 0.72) { clearInterval(check); done(); } }, 80);
    $('skip').addEventListener('click', () => { clearInterval(check); stage.go({ build: 1 }, { now: true }); done(); }, { once: true });
  });
  $('skip').hidden = true;
  main.classList.remove('opening');
}

function showBuildings() {
  $('buildings').replaceChildren(...TEMPLATES.map((template) => {
    const { school } = buildSchool(template.create().blueprint);
    const link = element('a');
    link.href = `simulator.html?template=${template.id}&build`;
    const words = element('span', template.name);
    words.append(element('small', template.about));
    const image = Object.assign(new Image(92, 60), { src: pictureOf(school, { width: 184, height: 120 }), alt: '' });
    image.dataset.piecesOn = '';
    link.append(image, words);
    return link;
  }));
}

function showQuiz() {
  const school = createSampleSchool();
  const choices = [['Less than 30 seconds', (n) => n < SLOWER - 3], ['About 30 seconds', (n) => Math.abs(n - SLOWER) <= 3], ['More than 30', (n) => n > SLOWER + 3]];
  const buttons = choices.map(([text, fits]) => {
    const button = element('button', text);
    button.type = 'button';
    button.addEventListener('click', () => {
      const slow = { ...USUAL_ASSUMPTIONS, reactionSpread: USUAL_ASSUMPTIONS.reactionSpread + SLOWER };
      const change = measureDrill({ school, assumptions: slow }, QUIZ_CROWDS).seconds - measureDrill({ school }, QUIZ_CROWDS).seconds;
      buttons.forEach((other, i) => { other.className = choices[i][1](change) ? 'right' : other === button ? 'wrong' : ''; });
      $('quiz-answer').textContent = `${fits(change) ? 'Yes.' : 'Not this time.'} ClearPath just ran it: ${Math.round(change)} seconds later. When people start at different times, the lines at the doors are shorter.`;
      playSound(DONE);
    });
    return button;
  });
  $('quiz-choices').replaceChildren(...buttons);
}

const FEATURES = [
  ['workspace.html', 'grid', 'Workspace', 'Your saved models and reports'], ['studio.html', 'pencil', 'Blueprint Studio', 'Draw a plan or read a picture'],
  ['explore.html', 'cube', 'Model Explorer', 'Look inside, in six styles'], ['simulator.html', 'play', 'Simulator', 'Run a drill and close an exit'],
  ['compare.html', 'twin', 'TwinView', 'Two drills at the same time'], ['learn.html', 'cap', 'Knowledge Academy', 'Predict, run, find out'],
  ['access.html', 'person', 'Accessibility Lab', 'Who can use which exit?'], ['classroom.html', 'book', 'Classroom Hub', 'Lesson plans and questions'],
  ['report.html', 'report', 'Report Center', 'Results to print or export'], ['how-it-works.html', 'layers', 'Technology Lab', 'How the model works'],
  ['help.html', 'help', 'Help Center', 'Shortcuts and fixes'], ['settings.html', 'settings', 'Settings', 'Motion, text and contrast'],
];
function listenForFeatures() {
  $('feature-list').append(...FEATURES.map(([href, icon, name, about]) => {
    const link = element('a');
    link.href = href;
    link.append(symbol(`i-${icon}`), element('b', name), element('small', about));
    return link;
  }));
  const menu = $('feature-menu');
  $('features').addEventListener('click', () => { openDialog(menu, $('features')); $('features').setAttribute('aria-expanded', 'true'); });
  $('feature-close').addEventListener('click', () => closeDialog(menu));
  menu.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(menu); });
  menu.addEventListener('close', () => $('features').setAttribute('aria-expanded', 'false'));
  menu.addEventListener('click', (e) => { if (e.target === menu) closeDialog(menu); });
}

async function openModel() {
  try {
    stage = await PavilionStage.open($('pavilion'), { onProgress: (share) => $('loader').style.setProperty('--loaded', share.toFixed(3)) });
    stage.go(viewOf(chapter), { now: true });
    dissolve = new Dissolve($('dissolve'));
    listenForTools();
    showTools();
    $('scene').classList.add('ready');
  } catch (error) {
    console.warn(error.message); // no WebGL2: every chapter still works without the model
    $('scene').classList.add('no-3d');
    $('loader-text').textContent = 'This browser can’t show the 3D model. Everything else works.';
    $('view-pill').hidden = true;
  }
}

chapter = chapterInAddress();
showPlace(chapter);
paintForeground($('foreground'));
listenForChapters();
listenForFeatures();
showQuiz();
const opening = isFirstVisit() && !isStill() && chapter === 'discover';
if (opening) main.classList.add('opening');
await openModel();
if (opening && stage) await playOpening();
main.classList.remove('opening');
await open(chapter, { quick: true });
setTimeout(showBuildings, 400); // three more models to draw, once the first is up
window.addEventListener('resize', () => { paintForeground($('foreground')); stage?.go(viewOf(chapter)); });
