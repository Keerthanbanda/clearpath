// One building, four forms. Scrolling moves it from a drawing to a report.
import { buildSchool } from './blueprint.js';
import { curvePath } from './curve.js';
import { recordDrill } from './drill.js';
import { formatTime } from './format.js';
import { isStill } from './motion-setting.js';
import { Renderer3D } from './renderer3d.js';
import { Simulation } from './simulation.js';
import { templateById } from './templates.js';

const STEPS = 4;
const DRAWN = 0.38; // the part of the assembly where only the blueprint shows
const $ = (id) => document.getElementById(id);
// How far `now` is between two points, from 0 to 1, easing at both ends.
const between = (now, from, to) => {
  const t = Math.min(Math.max((now - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

export function startBecoming() {
  const section = $('becoming');
  const { school } = buildSchool(templateById('learning-center').create().blueprint);
  const view = new Renderer3D($('becoming-3d'), $('becoming-labels'), school, { turn: -0.55, tilt: 0.8, frame: [-0.94, 0.94, -0.9, 0.9] });
  const simulation = new Simulation({ school, wheelchairCount: 2 });
  const { students } = simulation;
  const drill = recordDrill({ school, wheelchairCount: 2, seed: 1 });
  const longest = drill.points.at(-1).seconds;
  $('becoming-line').setAttribute('d', curvePath(drill.points, longest, drill.people));
  const steps = [...section.querySelectorAll('.becoming-steps li')];
  let visible = false;

  const draw = (now) => {
    if (!visible) return;
    const box = section.getBoundingClientRect();
    let share = Math.min(Math.max(-box.top / (box.height - window.innerHeight), 0), 1);
    if (isStill()) share = (Math.min(Math.floor(share * STEPS), STEPS - 1) + 0.6) / STEPS; // whole steps only
    view.build = DRAWN + (1 - DRAWN) * between(share, 0.16, 0.36);
    view.flat = 1 - between(share, 0.44, 0.62);
    section.style.setProperty('--paper', 1 - between(share, 0.42, 0.52)); // the sheet it was drawn on
    view.turn = -0.55 + share * 0.3;
    simulation.students = share > 0.55 ? students : [];
    view.draw(simulation, new Set(), 0, now);
    const report = between(share, 0.74, 0.94);
    $('becoming-report').style.setProperty('--report', report);
    section.classList.toggle('reporting', report > 0);
    $('becoming-time').textContent = formatTime(drill.seconds * report);
    const current = Math.min(Math.floor(share * STEPS), STEPS - 1);
    steps.forEach((step, i) => step.classList.toggle('now', i === current));
    requestAnimationFrame(draw);
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestAnimationFrame(draw);
  }).observe(section);
  window.addEventListener('resize', () => view.resize());
}
