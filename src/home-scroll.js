// What the home page shows at each scroll position. This is plain math: the same
// position always gives the same picture, so scrolling up plays everything back.
import { clamp, mix, smooth } from './math.js';

export const CHAPTERS = ['discover', 'create', 'explore', 'access', 'compare', 'learn', 'begin'];
export const LINES_READY = 0.38; // the practice school's build value when its drawing is finished
const MORNING = { sun: 1, warmth: 0.55, sky: 1, lamps: 0.95, angle: 0, dapple: 1.15 };
const NOON = { sun: 1.12, warmth: 0.2, sky: 1.08, lamps: 0.6, angle: 0.5, dapple: 0.7 };
const EVENING = { sun: 0.2, warmth: 0.8, sky: 0.3, lamps: 3.4, angle: -0.5, dapple: 1.1 };
const PLAIN = { paper: 0, clay: 0, clear: 0, explode: 0, lines: 0 };

const part = (value, from, to) => clamp((value - from) / (to - from));
const blend = (a, b, share) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], share))
  : Object.fromEntries(Object.entries(a).map(([name, v]) => [name, mix(v, b[name], share)])));

// Where things stand in the picture. On a phone the words are below the model.
const PLACES = {
  wide: {
    hero: { frame: [0.36, -0.04], fit: [0.72, 0.9] }, layers: { frame: [-0.34, -0.08], fit: [0.58, 0.84] }, quiz: { frame: [0.45, -0.05], fit: [0.52, 0.86] },
    begin: { frame: [0.3, -0.06], fit: [0.72, 0.86] }, drawing: [-0.92, 0.12, -0.76, 0.74], drill: [-0.26, 0.95, -0.74, 0.74],
  },
  phone: {
    hero: { frame: [0, 0.3], fit: [0.96, 0.52] }, layers: { frame: [0, 0.42], fit: [0.96, 0.52] }, quiz: { frame: [0, 0.5], fit: [0.96, 0.44] },
    begin: { frame: [0, 0.42], fit: [0.96, 0.52] }, drawing: [-0.92, 0.92, 0.1, 0.8], drill: [-0.92, 0.92, 0.1, 0.76],
  },
};

const heroAt = (share, place) => ({ ...place.hero, turn: mix(0.2, -0.16, share), tilt: mix(0.2, 0.27, share), zoom: 1 + share * 0.05, build: 1, look: PLAIN, glow: MORNING });

function learnAt(through, ending, place) {
  const closing = smooth(part(through, 0.34, 0.6)); // the layers come back together
  const dusk = smooth(ending);
  const spot = (name) => blend(blend(place.layers[name], place.quiz[name], closing), place.begin[name], dusk);
  return {
    frame: spot('frame'), fit: spot('fit'), turn: mix(mix(0.42, -0.3, smooth(through)), 0, dusk), tilt: mix(0.2, 0.18, closing), zoom: mix(1, 1.04, dusk), build: 1,
    look: { ...PLAIN, explode: 1 - closing }, glow: blend(NOON, EVENING, dusk),
  };
}

function schoolAt(drawing, moving, drill, place) {
  const standing = smooth(part(drawing, 0.12, 0.62));
  return {
    build: mix(LINES_READY, 1, part(drawing, 0.2, 0.9)), flat: 1 - standing, frame: blend(place.drawing, place.drill, smooth(moving)),
    turn: mix(mix(-0.16, -0.46, standing), mix(-0.46, 0.34, smooth(drill)), smooth(moving)), tilt: mix(0.88, 0.72, smooth(moving)), zoom: 1,
  };
}

// `marks` holds the top and height of each section, `tall` the visible height.
export function momentAt(y, marks, tall, { phone = false } = {}) {
  const place = PLACES[phone ? 'phone' : 'wide'];
  const through = (name) => part(y, marks[name].top, marks[name].top + Math.max(marks[name].height - tall, 1));
  const arriving = (name) => part(y, marks[name].top - tall, marks[name].top);
  const [create, access, learn, begin] = ['create', 'access', 'learn', 'begin'].map((name) => marks[name].top);
  const chapter = CHAPTERS.findLast((name) => y >= marks[name].top - tall * 0.45) ?? CHAPTERS[0];
  const common = { chapter, covered: y >= access && y + tall <= learn, dusk: 0, layers: 0, drawing: through('create'), zone: null, hold: 1 };

  const [leaving, landed] = [create - tall * 0.72, create - tall * 0.03];
  if (y < landed) {
    const hero = heroAt(part(y, 0, leaving), place);
    const zone = y > leaving ? { id: 'to-drawing', share: part(y, leaving, landed), from: { miniature: heroAt(1, place) }, to: { school: schoolAt(0, 0, 0, place) } } : null;
    return { ...common, actor: 'miniature', miniature: hero, zone, hold: 1 - part(y, leaving - tall * 0.2, leaving) };
  }
  if (y < access) {
    const drill = through('explore');
    return { ...common, actor: 'school', school: schoolAt(common.drawing, arriving('explore'), drill, place), hold: part(y, landed, landed + tall * 0.15) };
  }
  const [gathering, whole] = [learn - tall * 0.8, learn - tall * 0.02];
  const ending = part(y, begin - tall * 0.9, begin - tall * 0.15);
  const zone = y > gathering && y < whole ? { id: 'to-layers', share: part(y, gathering, whole), from: null, to: { miniature: learnAt(0, 0, place) } } : null;
  return {
    ...common, actor: 'miniature', miniature: learnAt(through('learn'), ending, place), zone, waiting: y <= gathering,
    dusk: ending, layers: part(y, whole - tall * 0.12, whole) * (1 - part(through('learn'), 0.26, 0.38)), hold: part(y, whole, whole + tall * 0.15),
  };
}

// The scroll position at which the drawing has reached a certain point (0 to 1).
export const drawingToScroll = (share, marks, tall) => marks.create.top + share * (marks.create.height - tall);
