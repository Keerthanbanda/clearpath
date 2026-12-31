// Furniture and planting for the 3D models. It is decoration that shows scale: the
// simulation doesn't know about any of it, and it sinks away while a drill runs.
// Parts marked `fine` are left out when there's no graphics card.
import { findFacade } from './model3d.js';

const SEAT = 0.75;
const LAWN = 4.4; // cells
const CLEAR_OF_EXITS = 6; // cells, so a plant never hides a sign or a way out
const TREE_GAP = 13;
const SHRUB_GAP = 3.4;

const KINDS_OF_ROOM = [
  ['gym', /gym|sport|dance|court/i],
  ['library', /librar|stacks|reading/i],
  ['rows', /lecture|theat|auditorium/i],
  ['tables', /caf|lunch|dining|art|studio|workshop|maker|lab|meeting|commons|corner|care|music/i],
];
export const kindOfRoom = ({ name = '', w, h }) => KINDS_OF_ROOM.find(([, words]) => words.test(name))?.[0] ?? (w > 26 || h > 24 ? 'tables' : 'classroom');

const box = (x, y, w, h, up, tall, paint, more) => ({ x, y, w, h, up, tall, paint, ...more });
const FINE = { fine: true };

// `back` is the side the chair's back is on: -1 above, 1 below.
const chair = (x, y, back = 1) => [
  box(x - 0.42, y - 0.42, 0.84, 0.84, 0, SEAT, 'sage'),
  box(x - 0.42, y + (back > 0 ? 0.3 : -0.42), 0.84, 0.12, SEAT, 0.7, 'sage', FINE),
];
const table = (x, y, w, h, tall = 1.3) => [
  box(x, y, w, h, tall - 0.16, 0.16, 'wood'),
  ...[0.12, w - 0.24].map((at) => box(x + at, y + 0.12, 0.12, h - 0.24, 0, tall - 0.16, 'deepSage', FINE)),
];
const plant = (x, y, size = 1.3) => ({ x, y, size, tall: size * 1.5, up: 0.65, paint: 'leaf', leafy: true, pot: box(x - 0.42, y - 0.42, 0.84, 0.84, 0, 0.8, 'cream') });

// A grid of places that fits a room, leaving `edge` cells free along the walls.
function gridIn(room, gapX, gapY, { left = 1.5, right = 1.5, top = 1.5, bottom = 1.5 } = {}) {
  const [wide, deep] = [room.w - left - right, room.h - top - bottom];
  const [columns, rows] = [Math.floor(wide / gapX), Math.floor(deep / gapY)];
  if (columns < 1 || rows < 1) return [];
  return Array.from({ length: columns * rows }, (_, i) => ({
    x: room.x + left + (wide - columns * gapX) / 2 + ((i % columns) + 0.5) * gapX,
    y: room.y + top + (deep - rows * gapY) / 2 + (Math.floor(i / columns) + 0.5) * gapY,
    row: Math.floor(i / columns),
  }));
}

// A sage bookcase with a few books in it, standing along x.
function bookcase(x, y, length, tall = 2.7) {
  const books = ['gold', 'forest', 'cream', 'darkWood'];
  const count = Math.floor(length / 0.9);
  return [
    box(x, y, length, 0.7, 0, tall, 'sage'),
    ...[0.35, 1.2, 2.05].filter((up) => up + 0.55 < tall).flatMap((up, shelf) => Array.from({ length: count }, (_, i) =>
      box(x + 0.15 + i * 0.9, y + 0.68, 0.72, 0.1, up, 0.5 + ((i * 7 + shelf * 3) % 3) * 0.05, books[(i * 5 + shelf) % 4], FINE))),
  ];
}

const LAYOUTS = {
  classroom: (room) => [
    box(room.x + room.w * 0.24, room.y + 0.05, room.w * 0.52, 0.14, 1.2, 1.7, 'board'),
    ...table(room.x + room.w / 2 - 1.6, room.y + 1.7, 3.2, 1.2),
    ...gridIn(room, 3.3, 3.3, { top: 4.2 }).flatMap(({ x, y }) => [...table(x - 1, y - 0.9, 2, 1.1), ...chair(x, y + 0.75)]),
  ],
  tables: (room) => gridIn(room, 7.2, 5.4, { top: 2 }).flatMap(({ x, y }) => [
    ...table(x - 2.1, y - 0.9, 4.2, 1.8),
    ...[-1.3, 0, 1.3].flatMap((at) => [...chair(x + at, y - 1.5, -1), ...chair(x + at, y + 1.5)]),
  ]),
  library: (room) => {
    const shelves = gridIn({ ...room, w: room.w * 0.46 }, room.w * 0.46 - 3, 3.6, { top: 2 }).flatMap(({ x, y }) => bookcase(x - (room.w * 0.46 - 4) / 2, y - 0.35, room.w * 0.46 - 4));
    const reading = { ...room, x: room.x + room.w * 0.46, w: room.w * 0.54 };
    return [...shelves, ...LAYOUTS.tables(reading)];
  },
  rows: (room) => [
    box(room.x + room.w * 0.2, room.y + 0.6, room.w * 0.6, 3, 0, 0.45, 'wood'),
    ...gridIn(room, 6.2, 2.6, { top: 5 }).flatMap(({ x, y }) => [
      ...table(x - 2.7, y - 0.8, 5.4, 0.8), ...[-2, -0.7, 0.7, 2].flatMap((at) => chair(x + at, y + 0.6)),
    ]),
  ],
  gym: (room) => {
    const [x, y, w, h] = [room.x + 3, room.y + 3, room.w - 6, room.h - 6];
    const line = (...at) => box(...at, 0.03, 0.03, 'gold');
    return [
      box(room.x + 1.5, room.y + 1.5, room.w - 3, room.h - 3, 0, 0.05, 'wood'),
      line(x, y, w, 0.2), line(x, y + h, w, 0.2), line(x, y, 0.2, h), line(x + w, y, 0.2, h + 0.2), line(x + w / 2, y, 0.2, h),
      ...[room.y + 0.4, room.y + room.h - 1.1].map((at) => box(room.x + 2, at, room.w - 4, 0.7, 0, 0.7, 'sage')),
    ];
  },
};

// Everything here stays inside the room it belongs to.
export function findFurniture(school) {
  return school.rooms.flatMap((room) => {
    if (room.w < 6 || room.h < 6) return [];
    const kind = kindOfRoom(room);
    const extras = kind === 'gym' || room.w < 9 ? [] : [plant(room.x + room.w - 1.2, room.y + room.h - 1.2), ...(kind === 'classroom' ? bookcase(room.x + 0.8, room.y + 0.25, Math.min(room.w * 0.2, 4), 1.9) : [])];
    return [...LAYOUTS[kind](room), ...extras];
  });
}

const farFromExits = (school, x, y, space = CLEAR_OF_EXITS) => school.exits.every((exit) => Math.hypot(exit.x + exit.w / 2 - x, exit.y + exit.h / 2 - y) > space + Math.max(exit.w, exit.h) / 2);

// Lawns, hedges and trees along the outside walls, and a stone path at every exit.
export function findLandscape(school, facade = findFacade(school)) {
  const paths = school.exits.map(({ x, y, w, h, side }) => {
    const [wide, deep] = side === 'left' || side === 'right' ? [LAWN + 0.6, h + 2] : [w + 2, LAWN + 0.6];
    const at = { left: [x - wide, y - 1], right: [x + w, y - 1], top: [x - 1, y - deep], bottom: [x - 1, y + h] }[side];
    return box(...at, wide, deep, -0.04, 0.08, 'path');
  });
  const lawns = [];
  const green = [];
  facade.strips.forEach(({ x, y, w, h, dx, dy }, strip) => {
    const sideways = dy !== 0;
    const [start, length] = sideways ? [x, w] : [y, h];
    const line = sideways ? (dy < 0 ? y : y + h) : (dx < 0 ? x : x + w); // the outer face of the wall
    const out = dx + dy;
    const nearExit = (along) => !(sideways ? farFromExits(school, along, line, 1.5) : farFromExits(school, line, along, 1.5));
    const from = start + (nearExit(start) ? 1.4 : -LAWN);
    const to = start + length + (nearExit(start + length) ? -1.4 : LAWN);
    if (to - from < 2) return;
    const deep = out < 0 ? line - LAWN : line;
    lawns.push(sideways ? box(from, deep, to - from, LAWN, -0.05, 0.05, 'grass') : box(deep, from, LAWN, to - from, -0.05, 0.05, 'grass'));
    const plantAt = (along, away, more) => {
      const [px, py] = sideways ? [along, line + out * away] : [line + out * away, along];
      if (farFromExits(school, px, py)) green.push({ x: px, y: py, leafy: true, ...more });
    };
    const count = Math.floor((length - 2) / SHRUB_GAP);
    for (let i = 0; i < count; i++) {
      const size = 1.25 + ((i * 5 + strip * 3) % 4) * 0.16;
      plantAt(start + (length - (count - 1) * SHRUB_GAP) / 2 + i * SHRUB_GAP, 1.05, { size, tall: size, up: 0, paint: (i + strip) % 3 ? 'leaf' : 'lightLeaf' });
    }
    const trees = Math.max(Math.round(length / TREE_GAP), 1);
    for (let i = 0; i < trees; i++) {
      const size = 3 + ((i * 3 + strip) % 3) * 0.35;
      plantAt(start + ((i + 0.5) * length) / trees, 3, { size, tall: size * 0.95, up: 1.9, paint: (i + strip) % 2 ? 'lightLeaf' : 'leaf', trunk: true });
    }
  });
  const trunks = green.filter(({ trunk }) => trunk).map(({ x, y, up }) => box(x - 0.16, y - 0.16, 0.32, 0.32, 0, up + 0.7, 'trunk'));
  return { slabs: [...lawns, ...paths], trunks, green };
}
