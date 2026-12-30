// The seven ways to look at a building. The home page, Model Explorer, simulator
// and TwinView all use this list. A style only changes how a model is drawn: the
// camera, the crowd and the drill all carry on.
const plain = { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 };
export const STYLES = {
  studio: { name: 'Studio', about: 'Finished materials in warm light', look: plain },
  blueprint: { name: 'Blueprint', about: 'Lines on paper, like an architect’s drawing', look: { ...plain, paper: 1, lines: 1 } },
  clay: { name: 'Clay', about: 'One material, so you only see shape and light', look: { ...plain, clay: 1 } },
  clear: { name: 'Transparent', about: 'See through the walls', look: { ...plain, clear: 1, lines: 0.55 } },
  cutaway: { name: 'Cutaway', about: 'Cut open, so you can see the rooms inside', look: { ...plain, cut: 1 }, tilt: 0.62 },
  exploded: { name: 'Exploded', about: 'The layers pulled apart', look: { ...plain, explode: 1 } },
  top: { name: 'Top-down', about: 'Straight down, like a map', look: plain, tilt: 1.32 },
};
const CLOSE_ENOUGH = 0.002;

export const lookOf = (style) => ({ ...STYLES[style].look });

// Moves a look part of the way to another one, so styles blend into each other.
export function blendLook(from, to, share) {
  return Object.fromEntries(Object.entries(from).map(([name, value]) => {
    const next = value + (to[name] - value) * share;
    return [name, Math.abs(to[name] - next) < CLOSE_ENOUGH ? to[name] : next];
  }));
}

export const sameLook = (a, b) => Object.keys(a).every((name) => a[name] === b[name]);

// Fills a fieldset with one radio button per style.
export function fillStylePicker(box, name, onPick) {
  box.append(...Object.entries(STYLES).map(([id, style], i) => {
    const label = document.createElement('label');
    label.title = style.about;
    const input = Object.assign(document.createElement('input'), { type: 'radio', name, value: id, defaultChecked: i === 0 });
    const text = document.createElement('span');
    text.textContent = style.name;
    label.append(input, text);
    return label;
  }));
  box.addEventListener('change', (e) => onPick(e.target.value));
}
