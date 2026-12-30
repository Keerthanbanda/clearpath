// The Learn chapter: names on the layers of the open miniature, and a question that
// is answered by running the drill.
import { measureDrill } from './drill.js';
import { element } from './format.js';
import { createSampleSchool } from './school.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { DONE, play } from './sound.js';

const SLOWER = 30; // seconds
const QUIZ_CROWDS = [501, 502];
// A point on each layer, in meters, with the layers pulled apart.
const LAYERS = [['layer-lessons', [8.3, 9.5, -2]], ['layer-classroom', [4.3, 5.4, -3.6]], ['layer-reports', [10.9, 1.4, 1.7]]];
const $ = (id) => document.getElementById(id);

// Keeps each name level with its layer, joined by a line, while the model turns.
export function placeLayers(view, shown, box) {
  $('layers').style.setProperty('--shown', shown.toFixed(3));
  $('layers').inert = shown < 0.5;
  if (shown === 0) return;
  LAYERS.forEach(([id, place]) => {
    const spot = view.toScreen(place);
    const node = $(id);
    const reach = node.offsetLeft - spot.x * box.width;
    node.style.setProperty('--level', `${(spot.y * box.height).toFixed(1)}px`);
    node.style.setProperty('--reach', `${Math.max(reach - 14, 0).toFixed(1)}px`);
  });
}

export function startQuiz() {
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
      play(DONE);
    });
    return button;
  });
  $('quiz-choices').replaceChildren(...buttons);
}
