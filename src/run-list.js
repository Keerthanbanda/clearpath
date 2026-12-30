// The "Your drills" list in the simulator.
import { element, formatTime } from './format.js';
import { placeName } from './school.js';

const $ = (id) => document.getElementById(id);

function describe(run, previous, school) {
  const item = document.createElement('li');
  item.append(
    element('strong', run.safe > 0 ? formatTime(run.seconds) : 'Nobody out', run.safe > 0 ? '' : 'nobody'),
    element('span', (run.usedPlan ? 'ClearPath plan, ' : 'Nearest exit, ')
      + run.title + (run.changedMidRun ? ' (changed during the drill)' : ''), 'title'),
  );
  const change = previous ? Math.round(run.seconds) - Math.round(previous.seconds) : 0;
  if (change !== 0 && run.safe > 0 && previous.safe > 0) {
    item.append(element('span', `${Math.abs(change)}s ${change > 0 ? 'slower' : 'faster'} than the drill before`,
      change > 0 ? 'slower' : 'faster'));
  }
  if (run.jam.personSeconds > 0) {
    item.append(element('span', `Longest wait: ${placeName(school, run.jam.x, run.jam.y)}`));
  }
  if (run.stranded > 0) item.append(element('span', `${run.stranded} students had no way out`, 'left-behind'));
  if (run.timedOut) item.append(element('span', 'Stopped after 20 minutes with students still inside', 'left-behind'));
  return item;
}

export function createRunList(school) {
  let runs = [];
  return {
    add(run) {
      runs = [run, ...runs];
      $('results-box').hidden = false;
      $('results').replaceChildren(...runs.map((one, i) => describe(one, runs[i + 1], school)));
    },
  };
}
