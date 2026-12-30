// The big model at the top: a made-up school that keeps running quiet drills.
import { isStill } from './motion-setting.js';
import { Player } from './player.js';
import { Renderer3D } from './renderer3d.js';
import { createSampleSchool } from './school.js';
import { Simulation } from './simulation.js';
import { turnByDragging } from './stage.js';

const SPEED = 4;
const REST_MS = 2500;
const DRIFT = 0.03; // how fast it slowly turns
const BUILD_SECONDS = 2.6;
const VISITED = 'clearpath-visited';
const $ = (id) => document.getElementById(id);

// The opening plays once per visitor, not on every trip to the home page.
function isFirstVisit() {
  try {
    const first = !localStorage.getItem(VISITED);
    localStorage.setItem(VISITED, 'yes');
    return first;
  } catch {
    return false;
  }
}

export function startHero() {
  const opening = isFirstVisit() && !isStill();
  $('hero').classList.toggle('opening', opening);
  const school = createSampleSchool();
  let seed = 1;
  let paused = isStill();
  const newRun = () => new Simulation({ school, seed, wheelchairCount: 4 });
  let simulation = newRun();
  const view = new Renderer3D($('hero-3d'), $('hero-labels'), school,
    { showNames: false, turn: -0.62, tilt: 0.72, frame: [-0.97, 0.97, -0.92, 0.9] });
  if (opening) view.build = 0;
  const views = () => [{ simulation, draw: (seconds, now) => view.draw(simulation, new Set(), seconds, now) }];
  const player = new Player($('hero-model'), {
    speed: SPEED,
    views: views(),
    onFrame: (elapsed) => {
      if (player.playing && view.build >= 1) view.turn += elapsed * DRIFT;
      view.build = Math.min(view.build + elapsed / BUILD_SECONDS, 1);
    },
    onDone: () => setTimeout(() => {
      seed += 1;
      simulation = newRun();
      view.reset();
      player.restart(views());
      player.playing = !paused;
    }, REST_MS),
  });
  const show = () => { $('hero-pause').textContent = paused ? 'Play' : 'Pause'; };
  $('hero-pause').addEventListener('click', () => {
    paused = !paused;
    player.playing = !paused && !simulation.done;
    show();
  });
  turnByDragging($('hero-labels'), view);
  window.addEventListener('resize', () => view.resize());
  player.playing = !paused;
  show();
}
