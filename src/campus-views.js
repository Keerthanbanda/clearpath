// The featured school in the gallery: the same model on its stand, in four viewing styles.
// These are pictures taken ahead of time. "Look around" opens the real model in that style.
import { element } from './format.js';
import { STYLES } from './view-styles.js';

// All from the same angle, so one can fade into the next.
export const CAMPUS_VIEWS = { studio: 'studio-00', blueprint: 'paper-04', cutaway: 'cut-04', exploded: 'explode-04' };
export const pictureOf = (view) => `models/miniature/${CAMPUS_VIEWS[view]}.webp`;
export const linkTo = (view) => (view === 'studio' ? 'explore.html#miniature' : `explore.html?view=${view}#miniature`);
const FADE = 450; // milliseconds, the same as .campus .stand img in gallery.css

export function startCampusViews(card) {
  const [stand, picker, note] = ['.stand', '.campus-views', '.campus-note'].map((name) => card.querySelector(name));
  const links = card.querySelectorAll('a');
  let wanted = 'studio';
  let shown = 'studio';

  async function show(view) {
    wanted = view;
    const next = Object.assign(new Image(), { src: pictureOf(view), alt: '', width: 1280, height: 800, className: 'arriving' });
    try {
      await next.decode();
    } catch {
      if (view !== wanted) return;
      note.textContent = `The ${STYLES[view].name.toLowerCase()} picture couldn’t load. Check the internet and try again.`;
      picker.querySelector(`[value=${shown}]`).checked = true;
      wanted = shown;
      return;
    }
    if (view !== wanted) return; // another one was picked while this loaded
    const old = stand.querySelectorAll('img');
    old[old.length - 1].after(next);
    next.getBoundingClientRect(); // so the fade starts from nothing
    next.className = '';
    setTimeout(() => old.forEach((image) => image.remove()), FADE);
    shown = view;
    note.textContent = `${STYLES[view].about}.`;
    links.forEach((link) => { link.href = linkTo(view); });
  }

  picker.append(...Object.keys(CAMPUS_VIEWS).map((view) => {
    const label = element('label');
    const input = Object.assign(element('input'), { type: 'radio', name: 'campus-view', value: view, checked: view === shown });
    input.addEventListener('change', () => show(view));
    label.append(input, element('span', STYLES[view].name));
    return label;
  }));
}
