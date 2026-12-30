// A printable class worksheet about the current model.
import { element } from './format.js';
import { Renderer } from './renderer.js';
import { fillModelPicker, openCurrent } from './store.js';
import { worksheetFor } from './worksheet.js';

const PRINT_SHARPNESS = 3; // extra pixels, because paper is much finer than a screen
const $ = (id) => document.getElementById(id);
const { project, school } = openCurrent();
const questions = worksheetFor(school);

function drawMap() {
  const view = new Renderer($('sheet-map'), school);
  view.forPrint = true;
  view.resize(PRINT_SHARPNESS);
  view.draw({ students: [], waiting: new Float64Array(school.cells.length), seconds: 0 }, new Set(), 0, 0);
}

$('sheet-title').textContent = project.name;
$('questions').replaceChildren(...questions.map(({ question, answer }) => {
  const item = element('li');
  item.append(element('p', question), element('p', answer, 'answer'), element('i'));
  return item;
}));
$('answers').addEventListener('change', (e) => $('sheet').classList.toggle('with-answers', e.target.checked));
$('print').addEventListener('click', () => window.print());
fillModelPicker($('model'), project);
document.fonts.ready.then(drawMap);
