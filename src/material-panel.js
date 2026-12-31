// The Materials tab of the Model Explorer: pick a material, read about it, and compare it
// with the original by sliding between two pictures of the same view.
import { element } from './format.js';
import { materialSample } from './material-sample.js';
import { MATERIALS, ORIGINAL, materialById } from './model-materials.js';

const START = 50; // percent of the picture that shows the original

// `onPick` shows a material on the model. `takePicture` gives back a canvas of the model in
// a material, from exactly where the visitor is looking.
export function openMaterialPanel({ list, about, compare, reset, viewport, onPick, takePicture }) {
  let chosen = ORIGINAL;
  let slider = null;

  const inputs = MATERIALS.map(({ id, name }) => {
    const label = element('label', '', 'material');
    const input = Object.assign(element('input'), { type: 'radio', name: 'material', value: id, checked: id === ORIGINAL.id });
    input.addEventListener('change', () => pick(materialById(id)));
    label.append(input, materialSample(id), element('span', name));
    list.append(label);
    return input;
  });

  function show() {
    inputs.forEach((input) => { input.checked = input.value === chosen.id; });
    about.replaceChildren(element('p', chosen.about), element('p', chosen.look, 'material-look'));
    reset.disabled = chosen === ORIGINAL;
    compare.disabled = chosen === ORIGINAL;
    compare.setAttribute('aria-pressed', String(Boolean(slider)));
    compare.textContent = slider ? 'Stop comparing' : 'Compare';
  }

  function pick(material) {
    const comparing = Boolean(slider);
    stopComparing();
    chosen = material;
    onPick(material);
    if (comparing && material !== ORIGINAL) startComparing();
    show();
  }

  function startComparing() {
    const [before, after] = [ORIGINAL, chosen].map(takePicture);
    slider = element('div', '', 'compare-materials');
    const range = Object.assign(element('input'), { type: 'range', min: 0, max: 100, value: START });
    range.setAttribute('aria-label', `How much of the picture shows ${ORIGINAL.name.toLowerCase()} instead of ${chosen.name.toLowerCase()}`);
    const slide = () => slider.style.setProperty('--at', `${range.value}%`);
    range.addEventListener('input', slide);
    before.className = 'before';
    slider.append(after, before, element('i'), element('b', ORIGINAL.name), element('b', chosen.name), range);
    slide();
    viewport.append(slider);
    range.focus({ preventScroll: true });
  }

  function stopComparing() {
    slider?.remove();
    slider = null;
  }

  compare.addEventListener('click', () => {
    if (slider) stopComparing();
    else startComparing();
    show();
  });
  reset.addEventListener('click', () => { pick(ORIGINAL); inputs[0].focus({ preventScroll: true }); });
  show();
  return {
    get chosen() { return chosen; },
    // The pictures only fit the view they were taken from.
    stop() { if (slider) { stopComparing(); show(); } },
  };
}
