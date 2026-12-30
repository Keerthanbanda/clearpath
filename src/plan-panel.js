import { element, formatTime } from './format.js';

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
    this.setStatus('Tests hundreds of evacuations to find which rooms should switch exits.');
    $('find-plan').disabled = this.getSetup().closedExits.length === this.school.exits.length;
  }

  search() {
    this.clear();
    $('find-plan').disabled = true;
    this.setStatus('Starting…');
    this.worker = new Worker(new URL('./planner-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      if ('found' in data) this.finish(data.found);
      else this.setStatus(`Tested ${data.simulations} evacuations…`);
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
      this.setStatus(`Tested ${found.simulations} evacuations and found nothing faster than using the nearest exit.`);
      return;
    }
    this.setStatus(`Tested ${found.simulations} evacuations. Times are the average of ${found.testCrowds} new crowds.`);
    this.showResult();
    $('use-clearpath').checked = true;
    this.onPlanFound();
  }

  showResult() {
    const { before, after } = this.found;
    $('before-time').textContent = formatTime(before);
    $('after-time').textContent = formatTime(after);
    $('after-bar').style.width = `${(after / before) * 100}%`;
    $('plan-changes').replaceChildren(...this.changes.map(({ room, to, from }) => {
      const item = element('li', `${room}: ${to}`);
      item.append(element('small', `Usually ${from}`));
      return item;
    }));
    $('plan-result').hidden = false;
  }

  setStatus(text) {
    $('plan-status').textContent = text;
  }
}
