// The Inclusive Design Lab: the design stations, then which exits in a whole
// building work for someone who can't use steps.
import { startDesignLab } from './design-lab.js';
import { element } from './format.js';
import { Renderer } from './renderer.js';
import { Simulation } from './simulation.js';
import { countTo } from './motion.js';
import { fillModelPicker, openCurrent } from './store.js';
import { walkBars, walkKey } from './walk-bars.js';
import { walksFrom } from './walks.js';

const LONGER = 1; // meters; less than this is the same walk
const $ = (id) => document.getElementById(id);
const { project, school } = openCurrent();
let stepFree = new Set(school.exits.filter((exit) => exit.stepFree).map((exit) => exit.id));
const view = new Renderer($('access-map'), school);
let picked = null;

const currentSchool = () => ({ ...school, exits: school.exits.map((exit) => ({ ...exit, stepFree: stepFree.has(exit.id) })) });

// The step-free way out, from the picked room.
function showRoute(now) {
  const usable = school.exits.filter((exit) => stepFree.has(exit.id));
  if (!picked || usable.length === 0) {
    view.setPlanChanges([]);
    return;
  }
  const nearest = usable.reduce((best, exit) => {
    const meters = (one) => walksFrom({ ...now, exits: [{ ...one, stepFree: true }] }).find(({ room }) => room === picked).stepFree;
    return meters(exit) < meters(best) ? exit : best;
  });
  view.setPlanChanges([{ room: picked, to: nearest.name }]);
}

function show() {
  const now = currentSchool();
  const walks = walksFrom(now);
  const longer = walks.filter(({ extra }) => extra > LONGER);
  const none = walks.some((walk) => !Number.isFinite(walk.stepFree));
  countTo($('longer'), longer.length);
  $('longer-text').textContent = `of ${walks.length} rooms have a longer walk to a step-free exit than to their nearest one.`;
  const farthest = walks.reduce((far, walk) => (walk.extra > far.extra ? walk : far));
  $('farthest').textContent = none ? 'With no step-free exit, wheelchair users can’t leave by themselves in this model.'
    : farthest.extra > LONGER ? `${farthest.room} has the biggest difference: ${Math.round(farthest.extra)} more meters.` : 'Everyone can use their nearest exit.';
  $('farthest').classList.toggle('left-behind', none);
  $('bars').replaceChildren(walkKey(), walkBars(walks, ({ room }) => {
    picked = room;
    show();
  }));
  $('bars').querySelectorAll('.walk-row').forEach((row, i) => row.setAttribute('aria-pressed', String(walks[i].room === picked)));
  $('route-note').textContent = picked ? `Showing the step-free way out from ${picked}.` : 'Pick a room to see its step-free way out.';
  showRoute(now);
  drawMap();
}

$('step-free').replaceChildren(...school.exits.map((exit) => {
  const label = element('label', '', 'check');
  const input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: exit.stepFree });
  input.addEventListener('change', () => {
    stepFree = new Set(input.checked ? [...stepFree, exit.id] : [...stepFree].filter((id) => id !== exit.id));
    show();
  });
  label.append(input, element('span', exit.name));
  return label;
}));
const empty = new Simulation({ school });
empty.students = [];
// Only drawn when something changed: this plan has nobody moving in it.
const drawMap = () => requestAnimationFrame((now) => view.draw(empty, new Set(), 0, now));
window.addEventListener('resize', () => { view.resize(); drawMap(); });
startDesignLab();
fillModelPicker($('model'), project);
show();
