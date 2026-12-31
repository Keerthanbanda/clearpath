// The home page: one scroll past one model. Each chapter has its own file.
import { paintForeground } from './foliage.js';
import { splitWords } from './fx-type.js';
import { startAccess } from './home-access.js';
import { startCompare } from './home-compare.js';
import { HomeScene } from './home-scene.js';
import { CHAPTERS, revealToScroll, stepAt } from './home-scroll.js';
import { startTechnology } from './home-technology.js';
import { startTools } from './home-tools.js';
import { allows } from './motion-setting.js';

const PARALLAX = 0.55; // the leaves in front slide out of the corner as the page moves
const PHONE = 860; // pixels
const $ = (id) => document.getElementById(id);
const page = document.documentElement;
const sceneBox = $('scene');

// Section positions, measured from the top of the visible area under the header.
function measure() {
  const box = sceneBox.getBoundingClientRect();
  const marks = Object.fromEntries(CHAPTERS.map((name) => {
    const section = $(name).getBoundingClientRect();
    return [name, { top: section.top + scrollY - box.top, height: section.height }];
  }));
  return { marks, tall: box.height, phone: innerWidth <= PHONE };
}

// Runs whenever the scroll position moves, in both directions.
function onMoment(moment, y) {
  page.dataset.chapter = moment.chapter;
  const eveningByHand = moment.hold > 0.5 && scene?.stage?.hand.light === 'evening';
  page.toggleAttribute('data-dusk', Boolean(scene?.stage) && (moment.dusk === 1 || eveningByHand));
  const slider = $('build');
  if (!slider.matches(':active')) slider.value = moment.built * 100;
  $('steps').dataset.step = stepAt(moment.built) + 1;
  if (allows('scroll')) $('foreground').style.transform = `translate(${-y * PARALLAX}px, ${y * PARALLAX * 0.7}px) scale(${1 + y / 2400})`;
  $('foreground').style.visibility = y < innerHeight * 0.6 ? 'visible' : 'hidden';
}

document.querySelectorAll('[data-rise]').forEach(splitWords);
paintForeground($('foreground'));
startAccess();
startCompare();
startTechnology();
let scene = null;
scene = await HomeScene.open({ box: sceneBox, miniature: $('miniature'), dissolve: $('dissolve'), dust: $('dust'), status: $('view-status') }, {
  measure, onMoment, onProgress: (share) => $('loader').style.setProperty('--loaded', share.toFixed(3)),
});
startTools(scene);
$('build').addEventListener('input', () => scrollTo({ top: revealToScroll($('build').value / 100, scene.marks, scene.tall), behavior: 'instant' }));
window.addEventListener('resize', () => paintForeground($('foreground')));
