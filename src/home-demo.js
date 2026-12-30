// A small working simulator on the home page.
import { buildSchool } from './blueprint.js';
import { formatTime } from './format.js';
import { isStill } from './motion-setting.js';
import { Player } from './player.js';
import { Renderer3D } from './renderer3d.js';
import { Simulation } from './simulation.js';
import { turnByDragging } from './stage.js';
import { templateById } from './templates.js';

const SPEED = 5;
const SWITCH_SECONDS = 0.9;
const $ = (id) => document.getElementById(id);

export function startDemo() {
  const { school } = buildSchool(templateById('community-center').create().blueprint);
  const view = new Renderer3D($('demo-3d'), $('demo-labels'), school, { frame: [-0.94, 0.94, -0.82, 0.86] });
  let closed = new Set();
  let wantsFlat = false;
  let simulation;
  const player = new Player($('demo-3d').parentElement, {
    speed: SPEED,
    views: [],
    onFrame: (elapsed) => {
      const step = isStill() ? 1 : elapsed / SWITCH_SECONDS;
      view.flat = Math.min(Math.max(wantsFlat ? 1 : 0, view.flat - step), view.flat + step);
      if (player.playing) show();
    },
    onDone: () => show(),
  });

  function show() {
    const people = simulation.students.length;
    const out = simulation.count('safe');
    $('demo-clock').textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
    $('demo-out').textContent = `${out} of ${people} people out`;
    $('demo-progress').value = out / people;
    $('demo-play').querySelector('span').textContent = player.playing ? 'Pause'
      : simulation.done ? 'Run it again' : simulation.seconds > 0 ? 'Resume' : 'Start the drill';
  }

  function reset() {
    simulation = new Simulation({ school, wheelchairCount: 3, closedExits: [...closed] });
    view.reset();
    player.restart([{ simulation, draw: (seconds, now) => view.draw(simulation, closed, seconds, now) }]);
    player.playing = false;
    show();
  }

  $('demo-play').addEventListener('click', () => {
    if (simulation.done) {
      reset();
      player.playing = true;
    } else player.playing = !player.playing;
    show();
  });
  $('demo-reset').addEventListener('click', () => {
    closed = new Set();
    reset();
  });
  document.querySelectorAll('[name="demo-view"]').forEach((input) =>
    input.addEventListener('change', () => { wantsFlat = input.value === 'flat'; }));
  turnByDragging($('demo-labels'), view, (e) => {
    const exit = view.exitAt(e.clientX, e.clientY);
    if (!exit || simulation.done) return;
    closed = new Set(closed.has(exit.id) ? [...closed].filter((id) => id !== exit.id) : [...closed, exit.id]);
    simulation.setClosedExits([...closed]);
    show();
  });
  window.addEventListener('resize', () => view.resize());
  reset();
}
