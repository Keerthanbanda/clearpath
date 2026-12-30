// The previews in the feature section. All of them use the real models and math.
import { buildSchool } from './blueprint.js';
import { measureDrill, recordDrill } from './drill.js';
import { element } from './format.js';
import { lineChart } from './line-chart.js';
import { createSampleSchool } from './school.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { TEMPLATES } from './templates.js';
import { pictureOf } from './thumbnail.js';
import { walkBars, walkKey } from './walk-bars.js';
import { walksFrom } from './walks.js';
import { worksheetFor } from './worksheet.js';

const SLOWER = 30; // seconds, for the prediction question
const QUIZ_CROWDS = [501, 502];
const $ = (id) => document.getElementById(id);

function showModels() {
  $('feature-models').replaceChildren(...TEMPLATES.map((template) => {
    const { school } = buildSchool(template.create().blueprint);
    const link = element('a');
    link.href = `simulator.html?template=${template.id}&build`;
    link.dataset.tilt = '';
    link.append(Object.assign(new Image(640, 420), { src: pictureOf(school), alt: '' }), element('span', template.name));
    return link;
  }));
}

function showQuiz(school) {
  const choices = [['Less than 30 seconds', (n) => n < SLOWER - 3], ['About 30 seconds', (n) => Math.abs(n - SLOWER) <= 3],
    ['More than 30 seconds', (n) => n > SLOWER + 3]];
  const buttons = choices.map(([text, fits]) => {
    const button = element('button', text);
    button.type = 'button';
    button.addEventListener('click', () => {
      const slow = { ...USUAL_ASSUMPTIONS, reactionSpread: USUAL_ASSUMPTIONS.reactionSpread + SLOWER };
      const change = measureDrill({ school, assumptions: slow }, QUIZ_CROWDS).seconds - measureDrill({ school }, QUIZ_CROWDS).seconds;
      buttons.forEach((other, i) => { other.className = choices[i][1](change) ? 'right' : other === button ? 'wrong' : ''; });
      $('quiz-answer').textContent = `${fits(change) ? 'Yes.' : 'Not this time.'} ClearPath just ran it: ${Math.round(change)} seconds later. When people start at different times, the lines at the doors are shorter.`;
    });
    return button;
  });
  $('quiz-choices').replaceChildren(...buttons);
}

export function showPreviews() {
  const school = createSampleSchool();
  showModels();
  showQuiz(school);
  const walks = walksFrom(school).sort((a, b) => b.extra - a.extra).slice(0, 4);
  $('access-preview').replaceChildren(walkKey(), walkBars(walks));
  const { points, people } = recordDrill({ school, wheelchairCount: 4 });
  $('result-preview').replaceChildren(lineChart([{ name: '', points, people }]));
  $('sheet-preview').replaceChildren(...worksheetFor(school).slice(0, 2).map(({ question }) => element('li', question)));
  const { school: last } = buildSchool(TEMPLATES[0].create().blueprint);
  $('last-picture').src = pictureOf(last, { width: 1400, height: 700, people: true });
}
