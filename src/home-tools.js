// The buttons on the home page that act on the model: the floating toolbar, the
// practice drill and the viewing styles.
import { formatTime } from './format.js';
import { registerCommands } from './palette.js';
import { TAP, play } from './sound.js';
import { fillStylePicker } from './view-styles.js';

const $ = (id) => document.getElementById(id);
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
let shownBar = '';

// Both models answer the same questions, so the toolbar doesn't care which is up.
const forMiniature = (stage) => ({
  orbiting: stage.orbiting, blueprint: stage.hand.style === 'blueprint', evening: stage.hand.light === 'evening',
  orbit() { stage.orbiting = !stage.orbiting; },
  reset() { stage.letGo(); },
  flip() { stage.hand = { ...stage.hand, style: stage.hand.style === 'blueprint' ? null : 'blueprint' }; },
  zoom(times) { stage.zoomBy(times); },
  light() { stage.hand = { ...stage.hand, light: stage.hand.light === 'evening' ? null : 'evening' }; },
  replay() { stage.rebuild(); },
});
const forSchool = (school) => ({
  orbiting: school.orbiting, blueprint: school.style === 'blueprint', evening: false,
  orbit() { school.orbiting = !school.orbiting; },
  reset() { school.letGo(); setStyle(school, 'studio'); },
  flip() { setStyle(school, school.style === 'blueprint' ? 'studio' : 'blueprint'); },
  zoom(times) { school.view.zoomBy(times); },
  light() {}, replay() {},
});

function setStyle(school, style) {
  school.setStyle(style);
  $('styles').querySelector(`[value=${style}]`).checked = true;
}

export function startTools(scene) {
  const model = () => (scene.moment.actor === 'school' ? scene.school && forSchool(scene.school) : scene.stage && forMiniature(scene.stage));
  const show = () => {
    const now = model();
    if (!now) return;
    press('orbit', now.orbiting);
    press('blueprint', now.blueprint);
    press('evening', now.evening);
  };
  const act = (id, action) => $(id).addEventListener('click', () => { const now = model(); if (now) action(now); scene.stage?.wake(); scene.wake(); show(); });
  act('orbit', (m) => m.orbit());
  act('view-reset', (m) => m.reset());
  act('blueprint', (m) => m.flip());
  act('zoom-in', (m) => m.zoom(1.25));
  act('zoom-out', (m) => m.zoom(0.8));
  act('evening', (m) => m.light());
  act('rebuild', (m) => m.replay());
  $('fullscreen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  $('more').addEventListener('click', () => {
    const opening = $('more-tools').hidden;
    $('more-tools').hidden = !opening;
    $('more').setAttribute('aria-expanded', String(opening));
  });
  registerCommands([
    { name: 'Reset the camera', icon: 'reset', run: () => $('view-reset').click() },
    { name: 'Switch blueprint view', icon: 'blueprint', run: () => $('blueprint').click() },
  ]);
  return show;
}

// The small practice drill in the Explore chapter.
export function startDrill(scene, school) {
  const closed = new Set();
  const button = $('drill-play');
  const wake = () => scene.wake();
  const switchExit = (id) => {
    if (closed.has(id)) closed.delete(id); else closed.add(id);
    school.setClosed([...closed]);
    $('drill-close').checked = closed.has('main');
    wake();
  };
  button.addEventListener('click', () => { school.toggle(); play(TAP); wake(); });
  $('drill-again').addEventListener('click', () => { school.restart(); wake(); });
  $('drill-close').addEventListener('change', () => switchExit('main'));
  school.onExit = switchExit; // the signs on the model can be clicked too
  fillStylePicker($('styles'), 'style', (style) => { school.setStyle(style); wake(); });
  return () => {
    const { simulation } = school.recording;
    const name = school.playing ? 'Pause' : school.done ? 'Run it again' : school.started ? 'Resume' : 'Start the drill';
    const text = [name, formatTime(school.done ? simulation.lastEscapeAt : simulation.seconds), simulation.count('safe')].join();
    if (text === shownBar) return;
    shownBar = text;
    button.querySelector('span').textContent = name;
    button.querySelector('use').setAttribute('href', school.playing ? '#i-pause' : '#i-play');
    $('drill-clock').textContent = formatTime(school.done ? simulation.lastEscapeAt : simulation.seconds);
    $('drill-out').textContent = `${simulation.count('safe')} of ${simulation.students.length} out`;
  };
}
