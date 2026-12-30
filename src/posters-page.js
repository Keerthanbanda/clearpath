// One printable evacuation map for each room.
import { directionsFor } from './directions.js';
import { element, symbol } from './format.js';
import { Renderer } from './renderer.js';
import { SAMPLE_CHANGES } from './sample-plan.js';
import { loadPlan, loadSchool } from './saved-school.js';
import { nearestExitPlan } from './planner.js';

const PRINT_SHARPNESS = 3; // extra pixels, because paper is much finer than a screen
const $ = (id) => document.getElementById(id);
const { school, isSample, name } = loadSchool();
const plan = loadPlan(school)
  ?? (isSample ? { ...nearestExitPlan(school, school.exits), ...SAMPLE_CHANGES } : null);
const directions = directionsFor(school, plan);
const emptyRun = { students: [], waiting: new Float64Array(school.cells.length), seconds: 0 };

function drawMap(canvas, { room, exit }) {
  const view = new Renderer(canvas, school);
  view.stillPictures = true;
  view.resize(PRINT_SHARPNESS);
  view.setPlanChanges([{ room: room.name, to: exit.name }]);
  view.draw(emptyRun, new Set(), 0, 0);
  view.drawYouAreHere(room);
}

function poster(entry) {
  const { room, exit, backup, stepFreeExit } = entry;
  const page = element('article', '', 'poster');
  const top = element('div', '', 'poster-top');
  const sign = symbol('runner');
  const words = element('div');
  words.append(element('p', room.name, 'poster-room'), element('h2', `Go to the ${exit.name}`));
  top.append(sign, words);

  const space = element('div', '', 'poster-map');
  const canvas = element('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Map from ${room.name} to the ${exit.name}`);
  space.append(canvas);

  const notes = element('dl', '', 'poster-notes');
  const note = (label, text) => {
    const box = element('div');
    box.append(element('dt', label), element('dd', text));
    notes.append(box);
  };
  note(`If the ${exit.name} is blocked`, backup ? `Go to the ${backup.name}` : 'There is no other exit');
  note('Step-free way out', stepFreeExit ? `Go to the ${stepFreeExit.name}` : 'None. Ask staff for the help plan');
  page.append(top, space, notes, element('p', `${name}. Made with ClearPath. Have your school check this before posting it.`, 'poster-foot'));
  return { page, draw: () => drawMap(canvas, entry) };
}

function show() {
  const chosen = $('which-room').value;
  const posters = directions.filter(({ room }) => !chosen || room.name === chosen).map(poster);
  $('posters').replaceChildren(...posters.map(({ page }) => page));
  posters.forEach(({ draw }) => draw());
  $('print').textContent = posters.length === 1 ? 'Print this poster' : `Print ${posters.length} posters`;
}

$('posters-note').textContent = `${name}. One page for each room, `
  + (plan ? 'using the faster plan ClearPath found.' : 'using each room’s nearest exit. Run the safety report first to use a faster plan.');
$('which-room').append(new Option('Every room', ''), ...directions.map(({ room }) => new Option(room.name)));
$('which-room').addEventListener('change', show);
$('print').addEventListener('click', () => window.print());
document.fonts.ready.then(show);
