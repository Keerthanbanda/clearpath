// What the home page shows at each scroll position. This is plain math: the same
// position always gives the same picture, so scrolling up plays everything back.
import { mix, portion as part, smooth } from './math.js';

export const CHAPTERS = ['school', 'reveal', 'learn', 'everyone', 'technology', 'begin'];
// The ClearPath Reveal: how far the building has been built when each step starts.
export const REVEAL_STEPS = [0, 0.09, 0.27, 0.56, 0.68, 0.9];
const FINISHED_AT = 0.86; // of the reveal chapter, so the finished school rests for a moment
const EMPTY_PAGE = 0.03;
const MORNING = { sun: 1, warmth: 0.55, sky: 1, lamps: 0.95, angle: 0, dapple: 1.15 };
const EVENING = { sun: 0.2, warmth: 0.8, sky: 0.3, lamps: 3.4, angle: -0.5, dapple: 1.1 };
const PLAIN = { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 };

const blend = (a, b, share) => a.map((value, i) => mix(value, b[i], share));

// Where the building stands in the picture. On a phone the words are below it.
const PLACES = {
  wide: { hero: { frame: [0.32, -0.02], fit: [0.64, 0.9] }, reveal: { frame: [-0.36, -0.02], fit: [0.58, 0.9] }, begin: { frame: [0.35, -0.06], fit: [0.6, 0.86] } },
  phone: { hero: { frame: [0, 0.36], fit: [0.94, 0.52] }, reveal: { frame: [0, 0.36], fit: [0.94, 0.54] }, begin: { frame: [0, 0.36], fit: [0.94, 0.52] } },
};
const HERO = { turn: -0.12, tilt: 0.21 };
const ABOVE = { turn: -0.34, tilt: 1.08 }; // looking down at the drawing

// Where the camera stands while the building goes up: over the drawing first, then in front.
export function cameraWhile(built) {
  const down = smooth(part(built, 0.12, 0.9));
  return { turn: mix(ABOVE.turn, 0.16, down), tilt: mix(ABOVE.tilt, 0.2, down), build: mix(EMPTY_PAGE, 1, built) };
}

const revealAt = (through, place) => ({ ...place.reveal, ...cameraWhile(part(through, 0, FINISHED_AT)), zoom: 1, look: PLAIN, glow: MORNING });

// On the way to the reveal the finished school is undrawn, back to an empty page.
function undrawnAt(share, place) {
  const start = revealAt(0, place);
  const eased = smooth(share);
  return { frame: blend(place.hero.frame, place.reveal.frame, eased), fit: blend(place.hero.fit, place.reveal.fit, eased), turn: mix(HERO.turn, start.turn, eased), tilt: mix(HERO.tilt, start.tilt, eased), zoom: 1, build: mix(1, EMPTY_PAGE, share), look: PLAIN, glow: MORNING };
}

// `marks` holds the top and height of each section, `tall` the visible height.
export function momentAt(y, marks, tall, { phone = false } = {}) {
  const place = PLACES[phone ? 'phone' : 'wide'];
  const { reveal, learn, begin } = marks;
  const chapter = CHAPTERS.findLast((name) => y >= marks[name].top - tall * 0.45) ?? CHAPTERS[0];
  const through = part(y, reveal.top, reveal.top + Math.max(reveal.height - tall, 1));
  const common = { chapter, covered: y >= learn.top && y + tall <= begin.top, dusk: 0, built: part(through, 0, FINISHED_AT), zone: null };
  const leaving = reveal.top - tall * 0.8;
  if (y < reveal.top) return { ...common, pose: undrawnAt(part(y, leaving, reveal.top), place), hold: 1 - part(y, leaving - tall * 0.1, leaving) };
  if (y < learn.top) return { ...common, pose: revealAt(through, place), hold: part(through, FINISHED_AT, 1) };
  // At the end the school comes together again from small pieces, in evening light.
  const [gathering, whole] = [begin.top - tall * 0.85, begin.top - tall * 0.12];
  const pose = { ...place.begin, turn: mix(0.2, -0.05, part(y, gathering, begin.top)), tilt: 0.18, zoom: 1, build: 1, look: PLAIN, glow: EVENING };
  return {
    ...common, pose, dusk: 1, hold: part(y, whole, begin.top), waiting: y <= gathering,
    zone: y > gathering && y < whole ? { id: 'gather', share: part(y, gathering, whole), to: pose } : null,
  };
}

export const stepAt = (built) => REVEAL_STEPS.findLastIndex((from) => built >= from);

// The scroll position at which the drawing has reached a certain point (0 to 1).
export const revealToScroll = (share, marks, tall) => marks.reveal.top + share * FINISHED_AT * (marks.reveal.height - tall);
