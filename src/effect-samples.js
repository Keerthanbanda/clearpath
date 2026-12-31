// The effects in Settings. Each one has a small sample, and `play` shows only that
// effect. They run the same code as the rest of the site, not a recording of it.
import { over, pretendMouse } from './fx.js';
import { shatter } from './fx-particles.js';
import { splitWords } from './fx-type.js';
import { element } from './format.js';
import { MiniatureStage } from './miniature-stage.js';

const BURST = 320; // how hard the pieces fly
const PLAN = { src: 'samples/floor-plan.svg', alt: 'A made-up floor plan', width: 1400, height: 1000 };
const plan = (more = {}) => Object.assign(element('img', '', 'sample-plan'), PLAN, more);
const wait = (seconds) => new Promise((done) => { setTimeout(done, seconds * 1000); });

const sampleButton = () => {
  const button = element('button', 'Sample button', 'button go');
  button.type = 'button';
  return button;
};

// Paths across a sample, in shares of its width and height.
const sweep = (t) => [0.08 + 0.84 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)), 0.5 + 0.22 * Math.sin(t * Math.PI * 4)];
const quick = (t) => [0.5 + 0.4 * Math.cos(t * Math.PI * 6), 0.5 + 0.34 * Math.sin(t * Math.PI * 9)];
const close = (t) => [0.5 + 0.26 * Math.cos(t * Math.PI * 4), 0.5 + 0.2 * Math.sin(t * Math.PI * 4)];
const circle = (t) => [0.5 + 0.34 * Math.cos(t * Math.PI * 4), 0.5 + 0.36 * Math.sin(t * Math.PI * 4)];

// Moves a pretend mouse over the sample, with an arrow so you can see where it is.
async function moveOver(box, path, seconds = 3.2) {
  const arrow = element('i', '', 'pretend-mouse');
  arrow.setAttribute('aria-hidden', 'true');
  document.body.append(arrow);
  await pretendMouse(seconds, (t) => {
    const at = box.getBoundingClientRect();
    const [x, y] = path(t);
    return { x: at.left + x * at.width, y: at.top + y * at.height };
  }, ({ x, y }) => { arrow.style.transform = `translate(${x}px, ${y}px)`; });
  arrow.remove();
}

// One live campus is shared by the samples that need it, and loads when it's first asked for.
let campus = null;
async function campusIn(box) {
  campus ??= (async () => {
    const holder = element('div', '', 'sample-campus');
    const canvas = element('canvas');
    holder.append(canvas);
    box.append(holder);
    const stage = await MiniatureStage.open(canvas);
    return { holder, stage };
  })();
  try {
    const { holder, stage } = await campus;
    box.append(holder);
    stage.go({ fit: [0.94, 0.86], frame: [0, 0], style: 'studio', light: 'morning' }, { now: true });
    stage.view.resize();
    return stage;
  } catch (error) {
    campus = null; // so the next try starts over
    throw error;
  }
}
const campusPicture = () => Object.assign(element('img', '', 'sample-photo'), { src: 'models/miniature/studio-00.webp', alt: 'Miniature of a made-up school', width: 1280, height: 800, loading: 'lazy' });

export const EFFECTS = [
  { group: 'mouse', id: 'cursor', name: 'Glass cursor', about: 'A drop of glass follows the mouse and bends what’s under it.', sample: () => plan(), play: (box) => moveOver(box, sweep) },
  { group: 'mouse', id: 'trail', name: 'Cursor sparks', about: 'A fast mouse leaves a few specks behind.', sample: () => element('span', '', 'sample-empty'), play: (box) => moveOver(box, quick, 3) },
  { group: 'mouse', id: 'particles', name: 'Breaking into pieces', about: 'Some pictures come apart and heal. Words and results never do.', sample: () => plan(), play: async (box) => { shatter(box.querySelector('img'), { burst: BURST }); await moveOver(box, sweep, 2.6); } },
  { group: 'mouse', id: 'magnetic', name: 'Magnetic buttons', about: 'Big buttons lean toward the mouse. Forms and drawing tools hold still.', sample: sampleButton, play: (box) => moveOver(box, close) },
  { group: 'mouse', id: 'tilt', name: 'Tilting pictures', about: 'Pictures turn a little in 3D under the mouse.', sample: () => { const card = element('div', '', 'sample-card'); card.dataset.tilt = ''; card.append(plan()); return card; }, play: (box) => moveOver(box, circle, 3.6) },
  { group: 'mouse', id: 'ripples', name: 'Ripples', about: 'A ring spreads from a click, and glass panels move like water.', touch: true, sample: () => { const glass = element('div', '', 'sample-glass'); glass.dataset.liquid = ''; glass.append(sampleButton()); return glass; }, play: async (box) => { box.querySelector('button').click(); await moveOver(box, quick, 2.4); } },
  { group: 'page', id: 'words', name: 'Arriving headings', about: 'Page titles rise into place, one word at a time.', sample: () => { const words = element('p', 'Meet at the big tree', 'sample-words arrived'); words.dataset.words = ''; splitWords(words); return words; }, play: async (box) => {
    const words = box.querySelector('.sample-words');
    words.classList.add('hold');
    box.classList.add('can-arrive');
    words.classList.remove('arrived');
    words.getBoundingClientRect(); // so the browser notices the starting place
    words.classList.remove('hold');
    words.classList.add('arrived');
    await wait(1.4);
    box.classList.remove('can-arrive');
  } },
  { group: 'page', id: 'scroll', name: 'Scrolling effects', about: 'Parts of a page open as you reach them, and close as you scroll back.', sample: () => { const picture = plan(); picture.dataset.scroll = 'open'; return picture; }, play: async (box) => {
    const picture = box.querySelector('img');
    await over(2.8, (t) => picture.style.setProperty('--seen', (0.5 + 0.5 * Math.cos(t * Math.PI * 2)).toFixed(3)));
  } },
  { group: 'page', id: 'pages', name: 'Page transitions', about: 'The next page rises like a curtain. The page is ready before it moves.', sample: () => { const pages = element('div', '', 'sample-pages'); pages.append(element('i'), element('i')); return pages; }, supported: () => 'startViewTransition' in document, play: async () => {
    const { pages } = document.documentElement.dataset;
    delete document.documentElement.dataset.pages;
    await document.startViewTransition(() => {}).finished;
    if (pages) document.documentElement.dataset.pages = pages;
  } },
  { group: 'model', id: 'assembly', name: 'Models that build themselves', about: 'A model is drawn, then stands up. Turned off, it’s simply there.', touch: true, sample: campusPicture, play: async (box) => {
    const stage = await campusIn(box);
    stage.rebuild();
    while (stage.view.build < 1 && box.isConnected) await wait(0.1);
  } },
  { group: 'model', id: 'ambient', name: 'Background motion', about: 'Leaves move, and the campus drifts a little with the mouse.', touch: true, sample: campusPicture, play: async (box) => {
    const stage = await campusIn(box);
    stage.sway = true;
    await moveOver(box, sweep, 4.4);
    stage.sway = false;
  } },
  { group: 'model', id: null, name: 'Loading', about: 'The house fills in as files arrive. It follows the real download, so it has no switch.', touch: true, sample: () => {
    const box = element('div', '', 'loader');
    box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="guides" pathLength="1" d="M1.6 0V24M22.4 0V24M0 8.6H24M0 22H24"/><path pathLength="1" d="M12 1.6 1.6 8.6V22h6.2v-8.2a4.2 4.2 0 0 1 8.4 0V22h6.2V8.6z"/><path class="solid" d="M12 1.6 1.6 8.6V22h6.2v-8.2a4.2 4.2 0 0 1 8.4 0V22h6.2V8.6z"/></svg>';
    box.style.setProperty('--loaded', 1);
    return box;
  }, play: (box) => over(2.4, (t) => box.querySelector('.loader').style.setProperty('--loaded', t.toFixed(3))) },
];
