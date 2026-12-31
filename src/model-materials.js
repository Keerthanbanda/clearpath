// The Material Studio: the same made-up building in other materials. These are studies of
// how a building looks. They say nothing about how strong, safe or fireproof anything is.
import { PAINT } from './materials.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const CLOSE_ENOUGH = 0.004;

// `outside` and `inside` are wall colors. Of the patterns, `boards` and `panels` replace the
// stone blocks. `clear` makes walls see-through. `school` names the texture the practice
// buildings use, from materials.js.
const plain = { boards: 0, panels: 0, clear: 0, tint: 0, inside: '#e6dac9', school: {} };
export const MATERIALS = [
  { ...plain, id: 'limestone', name: 'Limestone', outside: '#e6dac9', about: 'Pale stone, cut into blocks. Its soft clouds and tiny holes come from the sand and shells it formed from.',
    look: 'The joints between blocks give a big wall a size you can compare with a person.' },
  { ...plain, id: 'timber', name: 'Natural timber', outside: '#b8926a', boards: 1, about: 'Boards set on end. Each has its own grain, so no two are the same.',
    look: 'The lines run upward, which makes low walls look taller.', school: { wall: '#d6b48c', facade: '#b8926a', textures: { wall: 'wood', facade: 'wood' } } },
  { ...plain, id: 'concrete', name: 'Warm concrete', outside: '#bfa892', panels: 1, about: 'Smooth panels colored with warm sand. The seams and small round marks show how it was poured.',
    look: 'With so little pattern, you notice shape and shadow first.', school: { wall: '#d3c1ae', facade: '#bfa892', textures: { wall: 'path', facade: 'path' } } },
  { ...plain, id: 'glass', name: 'Glass', outside: '#cfdccf', panels: 1, clear: 0.72, about: 'Walls you can see through, tinted a quiet green.',
    look: 'Rooms and gardens become part of the same view. Privacy gets harder.', school: { wall: '#c3d6c8', facade: '#a9c7b4', textures: {} } },
  { ...plain, id: 'sage', name: 'Sage interior', outside: '#e6dac9', tint: 1, inside: '#8fa78a', about: 'The outside stays limestone. Inside, the walls turn a soft gray green.',
    look: 'Try Cutaway to see the rooms. One calm color can tie many rooms together.', school: { wall: '#a3b89c', textures: {} } },
];
export const ORIGINAL = MATERIALS[0];
export const materialById = (id) => MATERIALS.find((one) => one.id === id) ?? ORIGINAL;

// What the campus needs to draw a material, as numbers that can blend into each other.
export const campusFinish = ({ outside, inside, tint, boards, panels, clear }) => ({ outside: rgb(outside), inside: rgb(inside), tint, boards, panels, clear });

// The same for the practice buildings: a color for each paint in materials.js.
export function schoolFinish({ school: { wall, facade, textures = {} }, clear }) {
  return { paint: { ...PAINT, ...(wall && { wall: rgb(wall) }), ...(facade && { facade: rgb(facade) }) }, textures, clear };
}

function blend(from, to, share) {
  if (typeof to === 'number') return Math.abs(to - from) < CLOSE_ENOUGH ? to : from + (to - from) * share;
  if (Array.isArray(to)) return to.map((value, i) => blend(from[i], value, share));
  return Object.fromEntries(Object.entries(to).map(([name, value]) => [name, typeof value === 'string' ? value : blend(from[name] ?? value, value, share)]));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Moves one finish part of the way to another. It ends on `to` itself, so `===` tells when it's done.
export function blendFinish(from, to, share) {
  if (from === to) return to;
  const next = share >= 1 ? to : blend(from, to, share);
  return same(next, to) ? to : next;
}
