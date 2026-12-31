// Presentation mode: 90 seconds that run by themselves, or one part at a time at the
// presenter's own pace.
import { element, formatTime } from './format.js';
import { isStill } from './motion-setting.js';
import { Scenes } from './present-scenes.js';
import { LENGTH, PARTS, advance, partAt, startOf, stepFrom } from './present-timeline.js';
import { startTooltips } from './tooltips.js';

const $ = (id) => document.getElementById(id);
const sections = [...document.querySelectorAll('.part')];
const scenes = new Scenes();
let seconds = 0;
let byHand = isStill() || new URLSearchParams(location.search).has('manual'); // with reduced motion, nothing goes on by itself
let playing = !isStill();
let last = performance.now();
let shown = -1;
const failed = new Set();

const marks = PARTS.map(({ name, seconds: length }, i) => {
  const item = element('li');
  const button = element('button');
  button.type = 'button';
  button.setAttribute('aria-label', `Part ${i + 1}: ${name}`);
  button.append(element('i'), element('span', name));
  button.addEventListener('click', () => goTo(startOf(i)));
  item.style.flexGrow = length;
  item.append(button);
  return item;
});
$('parts').append(...marks);

function showPart(index) {
  if (index === shown) return;
  shown = index;
  $('show').dataset.part = index + 1;
  sections.forEach((section, i) => { section.classList.toggle('on', i === index); section.inert = i !== index; });
  $('drill').classList.toggle('on', index === 0 || index === 3);
  marks.forEach((mark, i) => mark.firstChild.setAttribute('aria-current', i === index ? 'step' : 'false'));
  $('part-name').textContent = `Part ${index + 1} of ${PARTS.length}: ${PARTS[index].name}`;
}

// If one scene fails, the words and the clock still go on.
function showScene(index, into) {
  try {
    scenes.show(index, into, playing);
  } catch (error) {
    if (failed.has(index)) return;
    failed.add(index);
    console.warn(`Part ${index + 1}: ${error.message}`);
  }
}

function draw() {
  const { index, into, share } = partAt(seconds);
  showPart(index);
  showScene(index, into);
  marks.forEach((mark, i) => mark.style.setProperty('--done', i < index ? 1 : i > index ? 0 : share));
  $('clock').textContent = byHand ? `Part ${index + 1} of ${PARTS.length}` : `${formatTime(Math.floor(seconds))} of ${formatTime(LENGTH)}`;
  $('back').disabled = index === 0 && into < 2;
  $('next').disabled = index === PARTS.length - 1;
}

function showPlaying() {
  const text = playing ? 'Pause' : seconds >= LENGTH ? 'Play again' : 'Play';
  $('show-play').querySelector('span').textContent = text;
  $('show-play').querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
}

function setPlaying(on) {
  if (on && seconds >= LENGTH) seconds = 0;
  playing = on;
  last = performance.now();
  showPlaying();
  draw();
  if (on) requestAnimationFrame(tick);
}

function setByHand(on) {
  byHand = on;
  document.querySelector('.controls').classList.toggle('by-hand', on);
  $('pace').setAttribute('aria-pressed', String(on));
  draw();
}

function goTo(moment) {
  seconds = moment;
  if (byHand && !playing) setPlaying(!isStill()); // a new part plays its own short scene
  showPlaying();
  draw();
}

// The clock follows real time, so a slow computer still finishes in 90 seconds.
function tick(now) {
  if (!playing) return;
  seconds = advance(seconds, (now - last) / 1000, byHand);
  last = now;
  if (seconds >= LENGTH) return setPlaying(false);
  draw();
  requestAnimationFrame(tick);
}

function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch((error) => console.warn(error.message));
}

const KEYS = {
  ' ': () => (byHand ? goTo(stepFrom(seconds, 1)) : setPlaying(!playing)), p: () => setPlaying(!playing), ArrowRight: () => goTo(stepFrom(seconds, 1)), ArrowLeft: () => goTo(stepFrom(seconds, -1)),
  r: () => { seconds = 0; setPlaying(true); }, f: toggleFullScreen, m: () => setByHand(!byHand), Escape: () => { location.href = 'index.html'; },
};
document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest('select, input')) return;
  if (event.key === ' ' && event.target.closest('button, a')) return; // it presses that button
  const act = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
});
$('show-play').addEventListener('click', KEYS.p);
// Focus moves to Next, so the space bar goes on to the next part straight away.
$('pace').addEventListener('click', () => { KEYS.m(); if (byHand) $('next').focus(); });
$('next').addEventListener('click', KEYS.ArrowRight);
$('back').addEventListener('click', KEYS.ArrowLeft);
$('restart').addEventListener('click', KEYS.r);
$('full').addEventListener('click', toggleFullScreen);
$('full').hidden = !document.fullscreenEnabled;
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && playing) setPlaying(false); });

setByHand(byHand);
setPlaying(playing);
scenes.load().then(draw);
startTooltips();
