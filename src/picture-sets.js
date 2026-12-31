// Which pictures of the campus exist, where the camera stood for each one, and how they
// mix. The pictures stand in for live 3D. This part is plain math, so it can be tested.
import { cameraWhile } from './home-scroll.js';
import { portion } from './math.js';

export const PICTURE = { width: 1280, height: 800, tilt: 0.22, fit: [0.9, 0.84] };
export const BUILD_STEPS = 40;
export const SHARP = { name: 'studio-sharp', of: 'studio-00', scale: 2 }; // the first view, at twice the size
const TURNS = 80; // pictures in a full turn
const FROM_ABOVE = 1.32;
const BUILD_FIT = [0.76, 0.7]; // smaller, because a sheet seen from above needs more room
export const CENTER = -0.12; // the turn the page opens with
export const range = (count, at) => Array.from({ length: count }, (_, i) => at(i));
const wholeTurn = Math.PI * 2;
const arc = range(9, (i) => CENTER + (i - 4) * 0.13);
const MIDDLE_OF_ARC = 4;
// Which turns each set was photographed from. More where the page moves the most.
export const SETS = { studio: range(TURNS, (i) => CENTER + (i * wholeTurn) / TURNS), evening: arc, paper: arc, clay: arc, clear: arc, cut: arc, explode: arc, above: arc };
export const nameOf = (set, i) => `${set}-${String(i).padStart(2, '0')}`;
export const OPENING = nameOf('studio', 0);
// One of each kind, so every viewing style still works without a connection.
export const OFFLINE_PICTURES = ['room-morning', 'room-evening', ...Object.keys(SETS).map((set) => nameOf(set, set === 'studio' ? 0 : MIDDLE_OF_ARC))];
export const between = (a, b) => Math.abs(((((a - b + Math.PI) % wholeTurn) + wholeTurn) % wholeTurn) - Math.PI);

// Where the camera stood for a picture.
export function poseOf(set, i) {
  if (set === 'build') return { ...cameraWhile(i / (BUILD_STEPS - 1)), fit: BUILD_FIT };
  return { turn: SETS[set][i], tilt: set === 'above' ? FROM_ABOVE : PICTURE.tilt, build: 1, fit: PICTURE.fit };
}

// How much of each set belongs in the picture. The shares always add up to 1.
export function sharesOf(look, light, tilt = PICTURE.tilt) {
  const evening = portion(1 - light.sky, 0, 0.7);
  const styled = ['paper', 'clay', 'clear', 'cut', 'explode'].map((name) => [name, look[name]]).concat([['above', portion(tilt, 0.6, 1.2)]]).filter(([, share]) => share > 0.01);
  const total = Math.max(styled.reduce((sum, [, share]) => sum + share, 0), 1);
  const plain = 1 - styled.reduce((sum, [, share]) => sum + share / total, 0);
  return [['studio', plain * (1 - evening)], ['evening', plain * evening], ...styled.map(([name, share]) => [name, share / total])].filter(([, share]) => share > 0.01);
}

export function nearest(set, turn, ready = () => true) {
  return SETS[set].map((at, i) => ({ i, at, far: between(at, turn) })).filter(({ i }) => ready(nameOf(set, i))).sort((a, b) => a.far - b.far)[0];
}

// The two building steps on either side of `build`, so one melts into the next.
export function stepsAround(build, ready = () => true) {
  const at = portion(build, poseOf('build', 0).build, 1) * (BUILD_STEPS - 1);
  const have = range(BUILD_STEPS, (i) => i).filter((i) => ready(nameOf('build', i)));
  const before = have.findLast((i) => i <= at) ?? have[0];
  const after = have.find((i) => i > at) ?? before;
  if (before === undefined) return [];
  const share = after === before ? 0 : portion(at, before, after);
  return [{ i: before, share: 1 - share }, { i: after, share }].filter((step) => step.share > 0.01);
}

// Halfway from one mix of pictures to another.
export function fadeBetween(before, now, share) {
  if (share >= 1) return now;
  return [...before.map((layer) => ({ ...layer, share: layer.share * (1 - share) })), ...now.map((layer) => ({ ...layer, share: layer.share * share }))];
}
