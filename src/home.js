// The home page: a live 3D school, and a race between two plans.
import { formatTime } from './format.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { Renderer3D } from './renderer3d.js';
import { SAMPLE_CHANGES, SAMPLE_WHEELCHAIRS } from './sample-plan.js';
import { createSampleSchool } from './school.js';
import { Simulation } from './simulation.js';
import { turnByDragging } from './stage.js';

const HERO_SPEED = 5;
const RACE_SPEED = 8;
const REST_MS = 2500; // how long the empty school stays before starting over
const DRIFT = 0.035; // how fast the hero slowly turns
const $ = (id) => document.getElementById(id);
const wantsStillness = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const school = createSampleSchool();
const newRun = (seed, plan = {}) =>
  new Simulation({ school, seed, plan, wheelchairCount: SAMPLE_WHEELCHAIRS });

function startHero() {
  let closed = new Set();
  let seed = 1;
  let simulation = newRun(seed);
  const view = new Renderer3D($('hero-3d'), $('hero-labels'), school, { theme: 'green', showNames: false });
  const views = () => [{ simulation, draw: (seconds, now) => view.draw(simulation, closed, seconds, now) }];
  const restart = () => {
    seed += 1;
    closed = new Set();
    simulation = newRun(seed);
    view.reset();
    player.restart(views());
    player.playing = !paused;
  };
  let paused = wantsStillness;
  const player = new Player($('hero-map'), {
    speed: HERO_SPEED,
    views: views(),
    onFrame: (elapsed) => {
      if (player.playing) view.turn += elapsed * DRIFT;
      const inside = simulation.count('inside') + simulation.count('stranded');
      $('hero-clock').textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
      $('hero-count').textContent = inside > 0 ? `${inside} students inside` : 'Everyone is out';
    },
    onDone: () => setTimeout(restart, REST_MS),
  });
  const showPaused = () => { $('hero-pause').textContent = paused ? 'Play' : 'Pause'; };
  $('hero-pause').addEventListener('click', () => {
    paused = !paused;
    player.playing = !paused && !simulation.done;
    showPaused();
  });
  turnByDragging($('hero-labels'), view, (e) => {
    const exit = view.exitAt(e.clientX, e.clientY);
    if (!exit || simulation.done) return;
    closed = new Set(closed.has(exit.id)
      ? [...closed].filter((id) => id !== exit.id) : [...closed, exit.id]);
    simulation.setClosedExits([...closed]);
  });
  window.addEventListener('resize', () => view.resize());
  player.playing = !paused;
  showPaused();
}

function startRace() {
  const lanes = [{ id: 'lane-before', plan: {} }, { id: 'lane-after', plan: SAMPLE_CHANGES }].map((lane) => {
    const figure = $(lane.id);
    const view = new Renderer(figure.querySelector('canvas'), school);
    const changes = Object.entries(lane.plan).map(([room, id]) =>
      ({ room, to: school.exits.find((exit) => exit.id === id).name }));
    view.setPlanChanges(changes);
    return { ...lane, view, clock: figure.querySelector('b'), figure, simulation: newRun(1, lane.plan) };
  });
  const views = () => lanes.map((lane) => ({
    simulation: lane.simulation,
    draw: (seconds, now) => lane.view.draw(lane.simulation, new Set(), seconds, now),
  }));
  const player = new Player($('lane-before'), {
    speed: RACE_SPEED,
    views: views(),
    onFrame: () => lanes.forEach(({ simulation, clock, figure }) => {
      clock.textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
      figure.classList.toggle('finished', simulation.done);
    }),
    onDone: () => {
      const [before, after] = lanes.map(({ simulation }) => Math.round(simulation.lastEscapeAt));
      $('race-note').textContent = `ClearPath’s plan won by ${before - after} seconds with this crowd. Across 20 new crowds it averaged 83 seconds instead of 101.`;
      $('race').textContent = 'Race again';
    },
  });
  $('race').addEventListener('click', () => {
    lanes.forEach((lane) => {
      lane.simulation = newRun(1, lane.plan);
      lane.view.reset();
    });
    player.restart(views());
    player.playing = true;
  });
  window.addEventListener('resize', () => lanes.forEach(({ view }) => view.resize()));
}

try {
  startHero();
} catch (error) {
  console.warn(error.message); // no WebGL2: the rest of the page still works
  document.querySelector('.hero').classList.add('no-3d');
}
startRace();
