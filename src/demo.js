// Runs the guided tours: a small card that stays while the tour moves between pages.
// Where it is up to is kept for this tab only.
import { NARROW, placeCard } from './demo-place.js';
import { TOURS, addressOf } from './demo-steps.js';
import { element, symbol } from './format.js';
import { isStill } from './motion-setting.js';

const KEY = 'clearpath-demo';
const PRESS = 650; // milliseconds a button is pointed at before it's pressed
const LOOK = 100; // how often to check whether something has happened
const LEAVE = 2000; // how long a page's own button gets to open the next page
const FIND = 6000; // how long to wait for the part of the page a step is about
const STOPPED = Symbol('stopped');
const QUIET_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta']);
const pageName = () => location.pathname.split('/').at(-1) || 'index.html';
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

export function readDemo(storage = sessionStorage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    const tour = Object.hasOwn(TOURS, saved?.tour) ? saved.tour : 'full';
    return TOURS[tour][saved?.step] ? { tour, step: saved.step, playing: Boolean(saved.playing), focus: Boolean(saved.focus) } : null;
  } catch {
    return null;
  }
}
const save = (state) => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* the tour ends with this page */ } };

// Starting again always begins at the first step, whatever was going on before.
export function startDemo(tour = 'full') {
  save({ tour, step: 0, playing: !isStill(), focus: true });
  location.href = addressOf(TOURS[tour][0]);
}

let state;
let card;
let run = 0; // goes up whenever the step changes, which stops the old one
let pointed = null;
const steps = () => TOURS[state.tour];
const isLast = () => state.step === steps().length - 1;

const button = (name, icon, onClick) => {
  const node = element('button');
  node.type = 'button';
  if (icon) node.append(symbol(`i-${icon}`));
  node.append(element('span', name));
  node.addEventListener('click', onClick);
  return node;
};

const place = () => placeCard(card.box, pointed, steps()[state.step].side);

function pointAt(target) {
  pointed?.classList.remove('demo-target');
  pointed = target;
  target?.classList.add('demo-target');
}

const firstVisible = (selector) => [...document.querySelectorAll(selector)].find((node) => node.checkVisibility() && node.getBoundingClientRect().width > 0);

// The page may still be scrolling, so the card waits for the target to stand still.
async function settle(target) {
  let last = NaN;
  for (let looks = 0; looks < 12 && pointed === target; looks += 1) {
    const { top } = target.getBoundingClientRect();
    if (top === last) break;
    last = top;
    await pause(LOOK);
  }
  if (pointed === target && card.box.isConnected) place();
}

function show(target, block = 'center') {
  const seen = target.closest('label') ?? target;
  pointAt(seen); // first, so its margins count when scrolling
  const { top, bottom, height } = seen.getBoundingClientRect();
  const header = document.querySelector('header')?.offsetHeight ?? 0;
  const free = innerHeight - (innerWidth <= NARROW ? card.box.offsetHeight : 0); // the card fills the width of a phone
  const isTall = height > free - header;
  if (top < header || bottom > free || block === 'start') seen.scrollIntoView({ block: isTall ? 'start' : block, behavior: isStill() ? 'auto' : 'smooth' });
  settle(seen);
  return target;
}

// The tools a step uses. Each one waits while the tour is paused, and stops for
// good when the visitor goes to another step.
function toolsFor(mine) {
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
  const find = (selector) => {
    const target = firstVisible(selector) ?? document.querySelector(selector);
    if (!target) throw new Error('Part of this page didn’t load. You can go on to the next step.');
    return target;
  };
  const click = async (selector) => {
    const target = show(find(selector));
    await wait(PRESS);
    target.click();
  };
  // Scrolling by hand pauses the tour. Afterwards it goes on from wherever the page is.
  const scrollThrough = async (selector, share, ms) => {
    const { top, height } = document.querySelector(selector).getBoundingClientRect();
    const to = top + scrollY + share * (height - innerHeight);
    let [from, left, passed] = [scrollY, ms, 0];
    while (passed < left) {
      const before = performance.now();
      await new Promise(requestAnimationFrame);
      check();
      if (!state.playing) { [from, left, passed] = [scrollY, left - passed, 0]; await wait(0); from = scrollY; continue; }
      passed += performance.now() - before;
      const done = Math.min(passed / left, 1);
      scrollTo({ top: from + (to - from) * done * done * (3 - 2 * done), behavior: 'instant' });
    }
    scrollTo({ top: to, behavior: 'instant' });
  };
  return { wait, until, click, scrollThrough, say: (text) => { card.said.textContent = text; place(); }, point: (selector) => show(find(selector), 'start') };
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
  const hadFocus = card.box.contains(document.activeElement);
  card.box.remove();
  if (!hadFocus) return;
  const main = document.querySelector('main');
  main.tabIndex = -1;
  main.focus({ preventScroll: true });
}

// `focus` keeps the keyboard on the card after someone pressed one of its buttons.
function goTo(step, { focus = false } = {}) {
  if (step >= steps().length) { exit(); location.href = 'workspace.html'; return; }
  const old = steps()[state.step];
  const next = steps()[step];
  const forward = step === state.step + 1;
  run += 1;
  state = { ...state, step, focus };
  save(state);
  if (next.page === pageName()) { play(); return; }
  const isLeaving = forward && old.page === pageName() && old.leave?.();
  if (!isLeaving) { location.href = addressOf(next); return; }
  const mine = run;
  setTimeout(() => { if (mine === run) location.href = addressOf(next); }, LEAVE);
}

function showStep(isHere) {
  const step = steps()[state.step];
  card.count.textContent = `${state.tour === 'short' ? 'Short tour' : 'Tour'}, step ${state.step + 1} of ${steps().length}`;
  card.title.textContent = step.title;
  card.text.textContent = isHere ? step.text : 'You’ve gone to a different page. Look around, then come back to the tour when you’re ready.';
  if (step.more && isHere) card.text.append(' ', Object.assign(element('a', step.more[0]), { href: step.more[1] }));
  card.said.textContent = '';
  card.back.disabled = state.step === 0;
  card.play.hidden = isLast();
  card.again.hidden = !isLast();
  card.next.querySelector('span').textContent = !isHere ? 'Back to the tour' : isLast() ? 'Finish' : 'Next';
  card.box.style.setProperty('--done', (state.step + 1) / steps().length);
}

async function play() {
  run += 1;
  const mine = run;
  const step = steps()[state.step];
  const isHere = step.page === pageName();
  pointAt(null);
  showStep(isHere);
  place();
  if (state.focus) card.next.focus({ preventScroll: true });
  if (!isHere) return;
  const tools = toolsFor(mine);
  try {
    await tools.until(() => firstVisible(step.target), FIND);
    show(firstVisible(step.target));
    await step.act?.(tools);
    await tools.wait(step.read * 1000);
    if (!isLast()) goTo(state.step + 1);
  } catch (error) {
    if (error === STOPPED) return;
    tools.say(error.message);
    setPlaying(false);
  }
}

function build() {
  const box = element('section', '', 'demo-card');
  box.setAttribute('aria-label', 'Guided tour');
  const top = element('div', '', 'demo-top');
  const count = element('p', '', 'label');
  const close = button('Leave the tour', 'close', exit);
  close.className = 'demo-exit';
  top.append(count, close);
  const title = element('h2', '', 'demo-title');
  const text = element('p');
  const said = element('p', '', 'demo-said');
  said.setAttribute('role', 'status');
  const byHand = { focus: true };
  const back = button('Back', 'back', () => goTo(state.step - 1, byHand));
  const playButton = button('Pause', 'pause', () => setPlaying(!state.playing));
  const again = button('Start over', 'reset', () => startDemo(state.tour));
  const next = button('Next', '', () => (steps()[state.step].page === pageName() ? goTo(state.step + 1, byHand) : (location.href = addressOf(steps()[state.step]))));
  next.className = 'primary';
  const row = element('div', '', 'demo-buttons');
  row.append(back, playButton, again, next);
  box.append(top, title, text, said, row);
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') exit(); });
  document.body.append(box);
  return { box, count, title, text, said, back, play: playButton, again, next };
}

// Using the page yourself pauses the tour, so it never fights over the controls.
function takeOver(event) {
  if (!event.isTrusted || !card.box.isConnected || card.box.contains(event.target) || !state.playing || QUIET_KEYS.has(event.key)) return;
  setPlaying(false);
  card.said.textContent = isLast() ? '' : 'Paused, because you took over. Press Continue when you’re done.';
}

export async function openDemo() {
  state = readDemo();
  if (!state) return;
  const styles = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'guide.css' });
  await new Promise((done) => { Object.assign(styles, { onload: done, onerror: done }); document.head.append(styles); });
  card = build();
  setPlaying(state.playing);
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((type) => document.addEventListener(type, takeOver, { capture: true, passive: true }));
  window.addEventListener('resize', place);
  play();
}
