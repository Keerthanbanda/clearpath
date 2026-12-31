// The stations of the Inclusive Design Lab. Each one is a drawing you can change.
import { HIGHEST_RUN, NARROWEST_DOOR, PEOPLE, SCREEN_CONTRAST, TOPICS, CHAIR_WIDTH, contrast, rampFeet, reached, spareEachSide } from './design-topics.js';
import { element, symbol } from './format.js';
import { finishLesson, finishedLessons } from './progress.js';
import { DONE, play } from './sound.js';

const SVG = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const STEP = { rise: 7, depth: 11 }; // inches
const PLENTY = 7; // contrast that reads well for nearly everyone

const draw = (tag, attributes) => {
  const node = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  return node;
};

// To scale: the ramp needs `rampFeet` of ground, the steps only a little.
function showRamp() {
  const [scale, ground, wall] = [1.75, 236, 700]; // pixels an inch, then pixels
  const rise = Number($('rise').value);
  const feet = rampFeet(rise);
  const top = ground - rise * scale;
  const count = Math.ceil(rise / STEP.rise);
  const steps = Array.from({ length: count }, (_, i) => {
    const x = wall - (count - i) * STEP.depth * scale;
    return `L${x} ${ground - (i / count) * rise * scale}L${x} ${ground - ((i + 1) / count) * rise * scale}`;
  }).join('');
  $('ramp-drawing').replaceChildren(
    draw('path', { class: 'ground', d: `M0 ${ground}H760` }),
    draw('path', { class: 'ramp-shape', d: `M${wall - feet * 12 * scale} ${ground}L${wall} ${top}V${ground}Z` }),
    draw('path', { class: 'step-shape', d: `M${wall - count * STEP.depth * scale} ${ground}${steps}L${wall} ${top}V${ground}Z` }),
    draw('path', { class: 'house', d: `M${wall} ${ground}V20H760V${ground}Z` }),
    draw('path', { class: 'door-shape', d: `M${wall + 12} ${top}V${top - 80 * scale}H${wall + 48}V${top}Z` }),
  );
  $('rise-text').textContent = `${rise} inches`;
  $('ramp-text').textContent = `${Math.round(feet * 10) / 10} feet of ramp, or ${count} ${count === 1 ? 'step' : 'steps'}.`;
  $('ramp-drawing').setAttribute('aria-label', `Side view: ${count} steps beside a ramp ${Math.round(feet)} feet long, drawn to the same scale`);
}

function showSign() {
  const [ink, back] = ['ink', 'back'].map((name) => document.querySelector(`input[name="${name}"]:checked`).value);
  const ratio = contrast(ink, back);
  document.querySelectorAll('.sign').forEach((sign) => { Object.assign(sign.style, { color: ink, background: back }); });
  const verdict = ratio >= PLENTY ? 'Easy to read.' : ratio >= SCREEN_CONTRAST ? 'Readable for most people.' : 'Hard to read, and gone when it’s out of focus.';
  $('sign-text').textContent = `Contrast ${ratio.toFixed(1)} to 1. ${verdict}`;
}

function showAlarm() {
  const signals = ['sound', 'light'].filter((name) => $(`alarm-${name}`).checked);
  $('alarm-drawing').dataset.signals = signals.join(' ');
  $('alarm-people').replaceChildren(...PEOPLE.map((person) => {
    const got = reached(person, signals);
    const item = element('li', '', got ? 'got' : 'missed');
    item.append(symbol(got ? 'check' : 'cross'), element('span', person.name), element('b', got ? 'Reached' : 'Missed'));
    return item;
  }));
  const missed = PEOPLE.filter((person) => !reached(person, signals)).length;
  $('alarm-text').textContent = missed === 0 ? 'Together they reach all four.' : `${missed} of these 4 people would miss it.`;
}

// Looking straight down at a doorway.
function showDoor() {
  const [scale, middle] = [7, 260];
  const width = Number($('door-width').value);
  const half = (width / 2) * scale;
  const chair = CHAIR_WIDTH * scale;
  const spare = spareEachSide(width);
  const fits = spare >= 0;
  $('door-drawing').replaceChildren(
    draw('rect', { class: 'wall-shape', x: 0, y: 92, width: middle - half, height: 26 }),
    draw('rect', { class: 'wall-shape', x: middle + half, y: 92, width: 520 - middle - half, height: 26 }),
    draw('path', { class: 'limit', d: [-1, 1].map((side) => `M${middle + side * (NARROWEST_DOOR / 2) * scale} 70V140`).join('') }),
    ...[-1, 1].map((side) => draw('rect', { class: 'wheel', x: middle + side * (chair / 2) - (side > 0 ? 14 : 0), y: 128, width: 14, height: 92, rx: 7 })),
    draw('rect', { class: 'seat', x: middle - chair / 2 + 20, y: 138, width: chair - 40, height: 78, rx: 14 }),
    draw('circle', { class: 'head', cx: middle, cy: 180, r: 22 }),
  );
  $('door-drawing').classList.toggle('stuck', !fits);
  $('door-text').textContent = !fits ? `Too narrow for this ${CHAIR_WIDTH} inch chair.`
    : `${spare} ${spare === 1 ? 'inch' : 'inches'} to spare on each side. ${width < NARROWEST_DOOR ? 'That’s under the minimum.' : width === NARROWEST_DOOR ? 'That’s the minimum.' : 'That’s more comfortable than the minimum.'}`;
  $('door-size').textContent = `${width} inches`;
}

function questionFor({ id, question, choices }) {
  const form = element('fieldset', '', 'station-check');
  const why = element('p', finishedLessons().has(id) ? 'You answered this one before.' : '', 'why');
  why.setAttribute('role', 'status');
  form.append(element('legend', question), ...choices.map((choice) => {
    const label = element('label');
    const input = Object.assign(element('input'), { type: 'radio', name: id });
    input.addEventListener('change', () => {
      form.querySelectorAll('label').forEach((node) => { node.className = ''; });
      label.className = choice.right ? 'right' : 'wrong';
      why.textContent = `${choice.right ? 'Yes.' : 'Not quite.'} ${choice.why}`;
      if (!choice.right) return;
      finishLesson(id);
      play(DONE);
      showProgress();
    });
    label.append(input, element('span', choice.text));
    return label;
  }), why);
  return form;
}

function showProgress() {
  const finished = finishedLessons();
  const count = TOPICS.filter(({ id }) => finished.has(id)).length;
  $('design-done').textContent = `${count} of ${TOPICS.length} questions answered`;
  $('design-bar').value = count;
}

export function startDesignLab() {
  const stations = [['rise', 'input', showRamp], ['sign-colors', 'change', showSign], ['alarm-signals', 'change', showAlarm], ['door-width', 'input', showDoor]];
  stations.forEach(([id, event, show]) => { $(id).addEventListener(event, show); show(); });
  $('rise').max = HIGHEST_RUN;
  $('gray').addEventListener('change', () => $('screens').classList.toggle('gray', $('gray').checked));
  TOPICS.forEach((topic) => $(topic.id).querySelector('.station-words').append(questionFor(topic)));
  $('design-bar').max = TOPICS.length;
  showProgress();
}
