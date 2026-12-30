// The parts of the studio's side panel that change with each step.
import { isHallway } from './blueprint.js';
import { element } from './format.js';
import { STUDIO_STEPS, canVisit, guessesIn, neighbor, placeOf } from './studio-steps.js';

const MOST_STUDENTS = 500;
const $ = (id) => document.getElementById(id);

export function showSteps(now, { hasGuesses, onPick }) {
  const current = STUDIO_STEPS[placeOf(now)];
  $('steps').replaceChildren(...STUDIO_STEPS.map(({ id, name }, i) => {
    const item = element('li', '', i < placeOf(now) ? 'done' : id === now ? 'now' : '');
    const isOpen = canVisit(id, now) && (id !== 'check' || hasGuesses);
    const label = element(isOpen ? 'button' : 'span');
    label.append(element('b', i + 1), name);
    if (isOpen) { label.type = 'button'; label.addEventListener('click', () => onPick(id)); }
    if (id === now) label.setAttribute('aria-current', 'step');
    item.append(label);
    return item;
  }));
  // On a phone the list scrolls sideways, so bring the current step into view.
  const place = $('steps').children[placeOf(now)];
  $('steps').scrollLeft = place.offsetLeft - ($('steps').clientWidth - place.offsetWidth) / 2;
  $('step-count').textContent = `Step ${placeOf(now) + 1} of ${STUDIO_STEPS.length}`;
  $('studio-title').textContent = current.title ?? '';
  $('step-help').textContent = current.help ?? '';
  document.querySelectorAll('[data-on]').forEach((part) => { part.hidden = !part.dataset.on.split(' ').includes(now); });
  const [back, next] = [-1, 1].map((by) => (canVisit(now, now) ? neighbor(now, by, hasGuesses) : null));
  $('step-buttons').hidden = !back && !next;
  $('step-back').hidden = !back;
  $('step-next').hidden = !next;
  $('step-next').textContent = next ? `Next: ${next.name.toLowerCase()}` : '';
}

export function showChecks(editor) {
  const guesses = guessesIn(editor.blueprint);
  $('unsure-left').textContent = guesses.length === 0 ? 'Nothing left to check. You can still change anything.' : `${guesses.length} left to check`;
  $('unsure').replaceChildren(...guesses.map(({ id, name, check }) => {
    const item = element('li');
    const button = element('button');
    button.type = 'button';
    button.append(element('b', name), element('small', check));
    button.addEventListener('click', () => { editor.select(id); $('item-form').scrollIntoView({ block: 'nearest' }); });
    item.append(button);
    return item;
  }));
}

export function showPeople(editor) {
  const rooms = editor.blueprint.spaces.filter((space) => !isHallway(space));
  if ($('people').contains(document.activeElement) && $('people').childElementCount === rooms.length) return; // don't take the box away while they type
  $('people').replaceChildren(...rooms.map((room) => {
    const item = element('li');
    const label = element('label', room.name);
    const input = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: MOST_STUDENTS, value: room.students });
    input.addEventListener('change', () => {
      const students = Math.min(Math.max(Math.round(Number(input.value)) || 0, 0), MOST_STUDENTS);
      input.value = students;
      const now = editor.blueprint.spaces.find(({ id }) => id === room.id);
      editor.commit(editor.withItem('spaces', { ...now, students }));
    });
    label.append(input);
    item.append(label);
    return item;
  }));
}
