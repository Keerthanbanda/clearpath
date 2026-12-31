// Turns a school into the list of shapes to draw for one moment: how far it has been
// built, which layers are showing, and which viewing style is on.
import { KINDS, PAINT, withKind } from './materials.js';
import { APART } from './model-layers.js';
import { SIGN_GREEN, SIGN_RED } from './signs.js';

export const GROUND_MARGIN = 5; // cells
export const BASE_BOTTOM = -3.6; // the dark green base every ClearPath model stands on
const PLINTH_LIP = 0.5;
const CUT_HEIGHT = 0.36; // of a wall, in the cutaway view
const SILL = 0.38; // how much of a hallway wall is solid. The rest is glass
const RAIL = 0.05;
const MULLION_GAP = 5; // cells between the bars that hold the glass
const PARAPET = 0.8; // cells
const ROOF_DROP = 9; // cells the roof travels when it's shown or hidden
const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const mix = (a, b, share) => a + (b - a) * share;
const blend = (from, to, share) => from.map((v, i) => mix(v, to[i], share));
export const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const part = (t, from, to) => clamp((t - from) / (to - from));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// `base` stands on the floor. `shell` is the walls, which can be see-through. `panes`
// are always see-through, `plants` are round, and `roof` comes last. Without a graphics
// card the outside goes in `skin`, with the side each piece faces, to skip hidden ones.
export function buildingItems(view, closedExits) {
  const { school, facade, look, layers, build, walker } = view;
  const groups = { base: [], shell: [], panes: [], plants: [], roof: [], skin: [], skinSides: [] };
  const apart = walker ? 0 : look.explode;
  const flat = walker ? 0 : ease(view.flat);
  const { paint: own, textures } = view.finish;
  const paint = (name) => withKind(blend(blend(own[name], PAINT.clay, look.clay), PAINT.paper, look.paper), textures[name] ?? name);
  const colors = Object.fromEntries(Object.keys(PAINT).map((name) => [name, paint(name)]));
  const add = (group, { x, y, w, h }, up, tall, color) => {
    if (tall > 0.01) groups[group].push(x + w / 2 - school.width / 2, up, y + h / 2 - school.height / 2, w, tall, h, ...color);
  };
  const riseAt = (x) => ease(part(build, 0.42 + 0.25 * (x / school.width), 0.62 + 0.25 * (x / school.width)));
  // The outside walls also slide away from the middle of the building.
  const pushed = (piece) => {
    const [dx, dy] = piece.w < piece.h ? [Math.sign(piece.x + piece.w / 2 - school.width / 2), 0] : [0, Math.sign(piece.y + piece.h / 2 - school.height / 2)];
    return { ...piece, x: piece.x + dx * apart * APART.outward, y: piece.y + dy * apart * APART.outward };
  };
  const tall = view.wallHeight;
  const blade = tall * mix(1, CUT_HEIGHT, walker ? 0 : look.cut); // the cutaway view stops walls here
  const below = (from, height) => Math.max(Math.min(height, blade - from), 0);

  addGround();
  addWalls();
  addOutside();
  const settled = ease(part(build, 0.84, 1));
  view.tables.forEach((piece) => addPiece(piece, settled * view.furniture * layers.furniture));
  addPlanting(settled * layers.landscaping * (1 - flat));
  addExits();
  if (layers.roof > 0.01 && !walker) addRoof();
  return groups;

  function addGround() {
    if (part(build, 0.38, 0.52) < 1) return;
    const m = GROUND_MARGIN;
    add('base', { x: -m, y: -m, w: school.width + m * 2, h: school.height + m * 2 }, -1.6 + apart * APART.ground, 1.55, colors.ground);
    add('base', { x: -m - PLINTH_LIP, y: -m - PLINTH_LIP, w: school.width + (m + PLINTH_LIP) * 2, h: school.height + (m + PLINTH_LIP) * 2 }, BASE_BOTTOM + apart * APART.ground, -1.6 - BASE_BOTTOM, colors.forest);
    if (apart > 0.01 && layers.floor > 0.5) add('base', { x: 0, y: 0, w: school.width, h: school.height }, -0.9, 0.85, colors.facade);
  }

  function addWalls() {
    const lift = apart * APART.walls;
    const size = layers.structure;
    view.solidWalls.forEach((wall) => add('shell', wall, lift, below(0, tall * riseAt(wall.x + wall.w / 2)) * size, colors.wall));
    // Between a room and a hallway: a low wall, glass, and a wooden rail on top.
    view.partitions.forEach((wall) => {
      const rise = tall * riseAt(wall.x + wall.w / 2) * size;
      const sill = mix(SILL, 1, flat);
      const sideways = wall.w > wall.h;
      const thin = (share) => (sideways ? { ...wall, y: wall.y + (wall.h * (1 - share)) / 2, h: wall.h * share } : { ...wall, x: wall.x + (wall.w * (1 - share)) / 2, w: wall.w * share });
      add('shell', wall, lift, below(0, rise * sill), colors.wall);
      if (flat > 0.9) return;
      const glass = rise * (1 - sill - RAIL);
      add('panes', thin(0.16), lift + rise * sill, below(rise * sill, glass), colors.glass);
      add('shell', thin(0.34), lift + rise * (1 - RAIL), below(rise * (1 - RAIL), rise * RAIL), colors.wood);
      if (view.simple) return;
      const length = sideways ? wall.w : wall.h;
      const bars = Math.max(Math.round(length / MULLION_GAP), 1);
      for (let i = 0; i <= bars; i++) {
        const at = (i / bars) * (length - 0.18);
        const bar = sideways ? { ...thin(0.3), x: wall.x + at, w: 0.18 } : { ...thin(0.3), y: wall.y + at, h: 0.18 };
        add('shell', bar, lift + rise * sill, below(rise * sill, glass), colors.deepSage);
      }
    });
  }

  function addOutside() {
    const size = layers.exterior;
    const outside = (piece, up, high, color) => {
      if (high <= 0.01) return;
      if (!view.simple) { add('shell', pushed(piece), up, high, color); return; }
      add('skin', pushed(piece), up, high, color);
      groups.skinSides.push([piece.dx, piece.dy]);
    };
    const lift = apart * APART.facade;
    facade.strips.forEach((strip) => outside(strip, lift, below(0, tall * 0.94 * riseAt(strip.x + strip.w / 2)) * size, colors.facade));
    facade.panels.forEach((panel) => {
      const rise = tall * riseAt(panel.x) * size;
      outside(panel, lift + rise * 0.2, below(rise * 0.2, rise * 0.56), colors.panel);
      if (!view.simple) add('shell', pushed(sillOf(panel)), lift + rise * 0.17, below(rise * 0.17, rise * 0.035), colors.wood);
    });
  }

  function sillOf({ x, y, w, h }) {
    return w > h ? { x, y: y - 0.12, w, h: h + 0.24 } : { x: x - 0.12, y, w: w + 0.24, h };
  }

  function addPiece(piece, size) {
    if (size < 0.01) return;
    if (!piece.leafy) { add('base', piece, piece.up * size, piece.tall * size, colors[piece.paint]); return; }
    if (piece.pot) add('base', piece.pot, 0, piece.pot.tall * size, colors[piece.pot.paint]);
    addGreen(piece, size);
  }

  function addGreen({ x, y, size: wide, tall: high, up, paint: name }, size) {
    const grown = size * (1 - look.paper);
    if (grown > 0.02) groups.plants.push(x - school.width / 2, up * size + apart * APART.ground, y - school.height / 2, wide * grown, high * grown, wide * grown, ...colors[name]);
  }

  function addPlanting(size) {
    if (size < 0.01) return;
    const { slabs, trunks, green } = view.landscape;
    slabs.forEach((slab) => add('base', slab, slab.up + apart * APART.ground, slab.tall * size, colors[slab.paint]));
    trunks.forEach((trunk) => add('base', trunk, apart * APART.ground, trunk.tall * size, colors[trunk.paint]));
    green.forEach((plant) => addGreen(plant, size));
  }

  function addExits() {
    school.exits.forEach((exit) => {
      const blocked = closedExits.has(exit.id);
      const color = rgb(blocked ? SIGN_RED : SIGN_GREEN);
      add('base', exit, 0, (blocked ? tall : 0.25) * riseAt(exit.x), color);
      if (walker) add('base', exit, tall - 1.2, 1.2, color);
    });
  }

  // The roof comes down from above, with skylights over the hallways.
  function addRoof() {
    const up = tall * riseAt(school.width) + (1 - ease(layers.roof)) * ROOF_DROP + apart * APART.roof + 0.05;
    view.roof.forEach((piece) => add('roof', piece, up, 0.45, colors.roof));
    facade.strips.forEach((strip) => add('roof', parapetOf(strip), up, 1.1, colors.wall));
    view.skylights.forEach((piece) => add('roof', piece, up + 0.45, 0.25, colors.panel));
  }
}

// A low wall around the edge of the roof.
function parapetOf({ x, y, w, h, dx, dy }) {
  if (dy !== 0) return { x, w, y: dy < 0 ? y : y + h - PARAPET, h: PARAPET };
  return { y, h, x: dx < 0 ? x : x + w - PARAPET, w: PARAPET };
}

export const isGlass = (kind) => kind === KINDS.glass;
