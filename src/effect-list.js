// The list of effects in Settings: a sample, a switch and a Play button for each.
import { EFFECTS } from './effect-samples.js';
import { element } from './format.js';
import { changeSettings, isStill, roomForCursor, settings, tryOnly } from './motion-setting.js';

const root = document.documentElement;

function row(effect, onPlay) {
  const item = element('li', '', 'effect');
  const box = element('div', '', 'effect-sample');
  box.append(effect.sample());
  const play = element('button', 'Play', 'effect-play');
  play.type = 'button';
  play.setAttribute('aria-label', `Play ${effect.name}`);
  const words = element('label', '', 'effect-words');
  const name = element('b', effect.name);
  const about = element('small', effect.about);
  about.id = `effect-${effect.id ?? 'loading'}`;
  words.append(name, about);
  item.append(box, words, play);
  let input = null;
  if (effect.id) {
    input = Object.assign(element('input', '', 'toggle'), { type: 'checkbox', id: `switch-${effect.id}` });
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-describedby', about.id);
    words.htmlFor = input.id;
    input.addEventListener('change', () => {
      changeSettings({ [effect.id]: input.checked });
      if (effect.id !== 'pages') return;
      if (input.checked) delete root.dataset.pages;
      else root.dataset.pages = 'plain';
    });
    item.append(input);
  }
  const parts = { effect, box, play, input };
  play.addEventListener('click', () => onPlay(parts));
  return { item, ...parts };
}

// Why an effect can't be shown here, or an empty string when it can.
const problemWith = ({ touch, group, supported }) => {
  if (isStill()) return 'Reduce motion is on.';
  if (group === 'mouse' && !touch && !roomForCursor()) return 'This one needs a mouse.';
  return supported && !supported() ? 'This browser can’t show it.' : '';
};

export function showEffects(lists, note) {
  const rows = EFFECTS.map((effect) => row(effect, async ({ box, play }) => {
    rows.forEach((each) => { each.play.disabled = true; });
    play.textContent = 'Playing…';
    note.textContent = '';
    tryOnly(effect.id);
    try {
      await effect.play(box);
    } catch (error) {
      console.warn(error.message);
      note.textContent = `${effect.name} couldn’t be shown in this browser.`;
    }
    tryOnly(null);
    play.textContent = 'Play';
    update();
  }));
  rows.forEach(({ item, effect }) => lists[effect.group].append(item));
  const still = element('p', 'Reduce motion is on, so these are all off and can’t be played.', 'hint');
  note.before(still);

  function update() {
    const now = settings();
    still.hidden = !isStill();
    rows.forEach(({ item, effect, play, input }) => {
      const problem = problemWith(effect);
      play.disabled = Boolean(problem);
      play.title = problem;
      // On a phone, effects that follow a mouse shrink to just their name and switch.
      item.classList.toggle('no-sample', effect.group === 'mouse' && !effect.touch && !roomForCursor());
      if (!input) return;
      input.checked = now[effect.id];
      input.disabled = isStill();
    });
  }
  update();
  return update;
}
