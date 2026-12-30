// The home page: one long scroll past two models. Each chapter has its own file.
import { buildSchool } from './blueprint.js';
import { paintForeground } from './foliage.js';
import { element } from './format.js';
import { splitWords } from './fx-type.js';
import { startAccess } from './home-access.js';
import { startCompare } from './home-compare.js';
import { startFeatures } from './home-features.js';
import { placeLayers, startQuiz } from './home-learn.js';
import { startReport } from './home-report.js';
import { HomeScene } from './home-scene.js';
import { CHAPTERS, drawingToScroll } from './home-scroll.js';
import { startDrill, startTools } from './home-tools.js';
import { allows, isStill } from './motion-setting.js';
import { registerCommands } from './palette.js';
import { TAP, play } from './sound.js';
import { TEMPLATES } from './templates.js';
import { pictureOf } from './thumbnail.js';

const PARALLAX = 0.55; // the leaves in front slide out of the corner as the page moves
const DUSK = 0.42; // when the words change from dark to light
const $ = (id) => document.getElementById(id);
const page = document.documentElement;
const sceneBox = $('scene');
let chapter = '';
let showTools = () => {};
let showDrill = () => {};

// Section positions, measured from the top of the visible area under the header.
function measure() {
  const box = sceneBox.getBoundingClientRect();
  const marks = Object.fromEntries(CHAPTERS.map((name) => {
    const section = $(name).getBoundingClientRect();
    return [name, { top: section.top + scrollY - box.top, height: section.height }];
  }));
  return { marks, tall: box.height, phone: innerWidth <= 860 };
}

function showChapter(name) {
  if (name === chapter) return;
  chapter = name;
  page.dataset.chapter = name;
  const place = CHAPTERS.indexOf(name);
  const tabs = $('chapter-tabs');
  tabs.style.setProperty('--place', place);
  tabs.querySelectorAll('a').forEach((link, i) => (i === place ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current')));
  const current = tabs.children[place];
  tabs.scrollTo({ left: current.offsetLeft - (tabs.clientWidth - current.offsetWidth) / 2, behavior: isStill() ? 'auto' : 'smooth' });
  $('previous').disabled = place === 0;
  $('next').disabled = place === CHAPTERS.length - 1;
  showTools();
}

// Runs whenever the scroll position moves, in both directions.
function onMoment(moment, y) {
  showChapter(moment.chapter);
  page.dataset.actor = moment.actor;
  page.toggleAttribute('data-flying', Boolean(moment.zone));
  const eveningByHand = moment.actor === 'miniature' && moment.hold > 0.5 && scene?.stage?.hand.light === 'evening';
  page.toggleAttribute('data-dusk', Boolean(scene?.stage) && (moment.dusk > DUSK || eveningByHand));
  if (document.activeElement !== $('build') || !$('build').matches(':active')) $('build').value = moment.drawing * 100;
  $('steps').dataset.step = moment.drawing < 0.2 ? 1 : moment.drawing < 0.6 ? 2 : 3;
  $('paper').style.opacity = moment.actor === 'school' ? 1 - moment.drawing * 0.75 : moment.zone?.to.school ? moment.zone.share : 0;
  if (allows('scroll')) $('foreground').style.transform = `translate(${-y * PARALLAX}px, ${y * PARALLAX * 0.7}px) scale(${1 + y / 2400})`;
  $('foreground').style.visibility = y < innerHeight * 0.6 ? 'visible' : 'hidden';
  if (!scene?.stage) $('layers').style.setProperty('--shown', moment.layers);
  if (moment.actor === 'school') showDrill();
}

function goTo(name) {
  $(name).scrollIntoView({ behavior: isStill() ? 'auto' : 'smooth' });
  history.replaceState(null, '', `#${name}`);
}

function listenForChapters() {
  const step = (by) => { const next = CHAPTERS[CHAPTERS.indexOf(chapter) + by]; if (next) goTo(next); };
  $('next').addEventListener('click', () => { play(TAP); step(1); });
  $('previous').addEventListener('click', () => { play(TAP); step(-1); });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea, dialog, [role=toolbar], [role=separator]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const numbered = CHAPTERS[Number(e.key) - 1];
    if (by) step(by);
    else if (numbered) goTo(numbered);
  });
  registerCommands(CHAPTERS.map((name, i) => ({ name: `Go to ${$('chapter-tabs').children[i].textContent.trim()}`, icon: 'arrow', words: 'chapter section', run: () => goTo(name) })));
}

function showSamples() {
  $('samples').replaceChildren(...TEMPLATES.map((template) => {
    const { school } = buildSchool(template.create().blueprint);
    const link = element('a');
    link.href = `simulator.html?template=${template.id}&build`;
    const image = Object.assign(new Image(240, 156), { src: pictureOf(school, { width: 480, height: 312 }), alt: '' });
    image.dataset.piecesOn = '';
    link.append(image, element('b', template.name), element('small', template.about));
    return link;
  }));
}

document.querySelectorAll('[data-rise]').forEach(splitWords);
paintForeground($('foreground'));
listenForChapters();
startFeatures();
startQuiz();
startAccess();
startCompare();
startReport();
let scene = null;
scene = await HomeScene.open({
  box: sceneBox, miniature: $('miniature'), dissolve: $('dissolve'), school: $('school'), schoolCanvas: $('school-canvas'), schoolLabels: $('school-labels'),
}, {
  measure, onMoment,
  onProgress: (share) => $('loader').style.setProperty('--loaded', share.toFixed(3)),
  onMiniature: (view) => { if (scene?.moment) placeLayers(view, scene.moment.layers, sceneBox.getBoundingClientRect()); },
});
showTools = startTools(scene);
showTools();
scene.onSchool = (school) => { showDrill = startDrill(scene, school); };
if (scene.school) scene.onSchool(scene.school);
$('build').addEventListener('input', () => scrollTo({ top: drawingToScroll($('build').value / 100, scene.marks, scene.tall), behavior: 'instant' }));
new IntersectionObserver((entries, watcher) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  watcher.disconnect();
  showSamples(); // three more models to draw, once they're nearly in view
}, { rootMargin: '100% 0px' }).observe($('samples'));
window.addEventListener('resize', () => paintForeground($('foreground')));
