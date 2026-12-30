// Runs the guided demo: a small card that stays while the demo moves between pages.
// Where it is up to is kept for this tab only.
import { DEMO_STEPS, addressOf } from './demo-steps.js';
import { element, symbol } from './format.js';
import { isStill } from './motion-setting.js';

const KEY = 'clearpath-demo';
const PRESS = 650; // milliseconds a button is pointed at before it's pressed
const EDGE = 8; // pixels
const LOOK = 100; // how often to check whether something has happened
const STOPPED = Symbol('stopped');
const pageName = () => location.pathname.split('/').at(-1) || 'index.html';

export function readDemo(storage = sessionStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return saved && DEMO_STEPS[saved.step] ? { step: saved.step, playing: Boolean(saved.playing) } : null;
  } catch {
    return null;
  }
}
const save = (state) => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* the demo ends with this page */ } };

export function startDemo() {
  save({ step: 0, playing: !isStill() });
  location.href = addressOf(DEMO_STEPS[0]);
}

let state;
let card;
let run = 0; // goes up whenever the step changes, which stops the old one
let pointed = null;

const button = (name, icon, onClick) => {
  const node = element('button');
  node.type = 'button';
  if (icon) node.append(symbol(`i-${icon}`));
  node.append(element('span', name));
  node.addEventListener('click', onClick);
  return node;
};

function pointAt(target) {
  pointed?.classList.remove('demo-target');
  pointed = target;
  target?.classList.add('demo-target');
}

// The tools a step uses. Each one waits while the demo is paused, and stops for
// good when the visitor goes to another step.
function toolsFor(mine) {
  const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const check = () => { if (mine !== run) throw STOPPED; };
  const wait = async (ms) => {
    for (let passed = 0; passed < ms || !state.playing; passed += state.playing ? LOOK : 0) { await pause(LOOK); check(); }
  };
  const until = async (isTrue, longest = 20000) => {
    for (let passed = 0; !isTrue(); passed += LOOK) {
      if (passed > longest) throw new Error('This step is taking too long. You can go on to the next one.');
      await pause(LOOK);
      check();
    }
  };
  const say = (text) => { card.said.textContent = text; };
  const show = (selector, block = 'nearest') => {
    const target = document.querySelector(selector);
    if (!target) throw new Error('Part of this page didn’t load. You can go on to the next step.');
    const seen = target.closest('label') ?? target;
    const { top, bottom } = seen.getBoundingClientRect();
    const inView = top >= 0 && bottom <= innerHeight - EDGE;
    if (!inView || block === 'start') seen.scrollIntoView({ block, behavior: isStill() ? 'auto' : 'smooth' });
    pointAt(seen);
    return target;
  };
  const click = async (selector) => {
    const target = show(selector, 'center');
    await wait(PRESS);
    target.click();
  };
  const scrollThrough = async (selector, share, ms) => {
    const place = document.querySelector(selector);
    const from = scrollY;
    const to = place.getBoundingClientRect().top + scrollY + share * (place.offsetHeight - innerHeight);
    for (let passed = 0; passed < ms;) {
      const before = performance.now();
      await new Promise(requestAnimationFrame);
      check();
      if (state.playing) passed += performance.now() - before;
      const done = Math.min(passed / ms, 1);
      if (state.playing) scrollTo({ top: from + (to - from) * done * done * (3 - 2 * done), behavior: 'instant' });
    }
    scrollTo({ top: to, behavior: 'instant' });
  };
  return { wait, until, say, click, scrollThrough, point: (selector) => show(selector, 'start') };
}

function setPlaying(playing) {
  state = { ...state, playing };
  save(state);
  card.play.querySelector('span').textContent = playing ? 'Pause' : 'Continue';
  card.play.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
  card.box.toggleAttribute('data-paused', !playing);
}

function exit() {
  run += 1;
  pointAt(null);
  sessionStorage.removeItem(KEY);
  card.box.remove();
}

function goTo(step) {
  if (step >= DEMO_STEPS.length) { exit(); location.href = 'workspace.html'; return; }
  const old = DEMO_STEPS[state.step];
  const next = DEMO_STEPS[step];
  const forward = step === state.step + 1;
  run += 1;
  state = { ...state, step };
  save(state);
  if (next.page === pageName()) { play(); return; }
  if (forward && old.page === pageName() && old.leave?.()) return;
  location.href = addressOf(next);
}

async function play() {
  run += 1;
  const mine = run;
  const step = DEMO_STEPS[state.step];
  const isHere = step.page === pageName();
  pointAt(null);
  card.box.dataset.side = step.side;
  card.count.textContent = `Step ${state.step + 1} of ${DEMO_STEPS.length}`;
  card.title.textContent = step.title;
  card.text.textContent = isHere ? step.text : 'You’ve gone to a different page. Look around, then come back to the demo when you’re ready.';
  card.said.textContent = '';
  card.back.disabled = state.step === 0;
  card.next.querySelector('span').textContent = !isHere ? 'Back to the demo' : state.step === DEMO_STEPS.length - 1 ? 'Finish' : 'Next';
  card.box.style.setProperty('--done', (state.step + 1) / DEMO_STEPS.length);
  if (!isHere) return;
  const tools = toolsFor(mine);
  try {
    await step.act(tools);
    await tools.wait(step.read * 1000);
    if (state.step < DEMO_STEPS.length - 1) goTo(state.step + 1);
  } catch (error) {
    if (error === STOPPED) return;
    tools.say(error.message);
    setPlaying(false);
  }
}

function build() {
  const box = element('section', '', 'demo-card');
  box.setAttribute('aria-label', 'Guided demo');
  const top = element('div', '', 'demo-top');
  const count = element('p', '', 'label');
  const close = button('Exit the demo', 'close', exit);
  close.className = 'demo-exit';
  top.append(count, close);
  const title = element('h2', '', 'demo-title');
  const text = element('p');
  const said = element('p', '', 'demo-said');
  said.setAttribute('role', 'status');
  const back = button('Back', 'back', () => goTo(state.step - 1));
  const playButton = button('Pause', 'pause', () => setPlaying(!state.playing));
  const next = button('Next', '', () => (DEMO_STEPS[state.step].page === pageName() ? goTo(state.step + 1) : (location.href = addressOf(DEMO_STEPS[state.step]))));
  next.className = 'primary';
  const row = element('div', '', 'demo-buttons');
  row.append(back, playButton, next);
  box.append(top, title, text, said, row);
  document.body.append(box);
  return { box, count, title, text, said, back, play: playButton, next };
}

// Using the page yourself pauses the demo, so it never fights over the controls.
function takeOver(event) {
  if (!event.isTrusted || !card.box.isConnected || card.box.contains(event.target) || !state.playing) return;
  setPlaying(false);
  card.said.textContent = 'Paused, because you took over. Press Continue when you’re done.';
}

export function openDemo() {
  state = readDemo();
  if (!state) return;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'guide.css' }));
  card = build();
  setPlaying(state.playing);
  ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, takeOver, true));
  play();
}
