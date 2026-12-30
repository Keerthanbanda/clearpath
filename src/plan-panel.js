import { element, formatTime } from './format.js';
import { countTo } from './motion.js';

const $ = (id) => document.getElementById(id);

// The "Evacuation plan" box: starts a search, shows what it found, and
// remembers which plan the next run should use.
export class PlanPanel {
  constructor(school, { getSetup, onPlanChange, onPlanFound }) {
    this.school = school;
    this.getSetup = getSetup;
    this.onPlanChange = onPlanChange;
    this.onPlanFound = onPlanFound;
    this.worker = null;
    this.found = null;
    $('find-plan').addEventListener('click', () => this.search());
    document.querySelectorAll('input[name="plan"]').forEach((input) =>
      input.addEventListener('change', () => this.onPlanChange()));
  }

  get searching() {
    return this.worker !== null;
  }

  get usingPlan() {
    return Boolean(this.found?.helps) && $('use-clearpath').checked;
  }

  get activePlan() {
    return this.usingPlan ? this.found.plan : {};
  }

  // Rooms that should not use their usual exit.
  get changes() {
    if (!this.found?.helps) return [];
    const { plan, nearest } = this.found;
    const exitName = (id) => this.school.exits.find((exit) => exit.id === id).name;
    return Object.keys(plan)
      .filter((room) => plan[room] !== nearest[room])
      .map((room) => ({ room, to: exitName(plan[room]), from: exitName(nearest[room]) }));
  }

  setSchool(school) {
    this.school = school;
    this.clear();
  }

  // A plan only fits the setup it was made for.
  clear() {
    this.worker?.terminate();
    this.worker = null;
    this.found = null;
    $('plan-result').hidden = true;
    $('find-plan').hidden = false;
    this.setStatus('The nearest exit isn’t always the quickest. ClearPath runs hundreds of drills to see which rooms could switch.');
    $('find-plan').disabled = this.getSetup().closedExits.length === this.school.exits.length;
  }

  search() {
    this.clear();
    $('find-plan').disabled = true;
    this.setStatus('Starting…');
    this.worker = new Worker(new URL('./planner-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      if ('found' in data) this.finish(data.found);
      else this.setStatus(`Tested ${data.simulations} drills…`);
    };
    this.worker.onerror = (event) => {
      console.error('Planner failed', event.message);
      this.clear();
      this.setStatus('The planner stopped working. Please try again.');
    };
    this.worker.postMessage({ school: this.school, ...this.getSetup() });
  }

  finish(found) {
    this.worker.terminate();
    this.worker = null;
    this.found = found;
    $('find-plan').disabled = false;
    if (!found.helps) {
      this.setStatus(`Tested ${found.simulations} drills and found nothing faster than using the nearest exit.`);
      return;
    }
    this.setStatus(`Averages from ${found.testCrowds} new crowds, after testing ${found.simulations} drills.`);
    this.showResult();
    $('use-clearpath').checked = true;
    this.onPlanFound(found.plan);
  }

  showResult() {
    const { before, after } = this.found;
    countTo($('saved-time'), Math.round(before) - Math.round(after), (n) => `${Math.round(n)} seconds`);
    $('before-time').textContent = formatTime(before);
    $('after-time').textContent = formatTime(after);
    $('after-bar').style.transform = `scaleX(${after / before})`;
    $('plan-changes').replaceChildren(...this.changes.map(({ room, to, from }) => {
      const item = element('li', room);
      const note = element('small', 'goes to the ');
      note.append(element('em', to), ` instead of the ${from}`);
      item.append(note);
      return item;
    }));
    $('plan-result').hidden = false;
    $('find-plan').hidden = true;
  }

  setStatus(text) {
    $('plan-status').textContent = text;
  }
}
