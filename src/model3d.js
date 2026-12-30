// Turns a school grid into boxes for the 3D view: walls, facade and furniture.
import { WALL } from './school.js';

const PANEL = 5; // cells per window panel
const PANEL_GAP = 1;
const LARGE_ROOM = 20; // cells; bigger rooms get tables instead of desks

const reader = ({ width, height, cells }) => {
  const isSpace = (x, y) => x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] !== WALL;
  const isWall = (x, y) => !isSpace(x, y)
    && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isSpace(x + dx, y + dy)));
  return { isSpace, isWall, isOutside: (x, y) => !isSpace(x, y) && !isWall(x, y) };
};

// Turn cells into as few long boxes as possible.
export function mergeCells(width, height, wanted) {
  const open = new Map(); // boxes that could still grow downward
  const done = [];
  for (let y = 0; y < height; y++) {
    const row = new Set();
    for (let x = 0; x < width; x++) {
      if (!wanted(x, y)) continue;
      const start = x;
      while (x + 1 < width && wanted(x + 1, y)) x++;
      const key = `${start}-${x}`;
      row.add(key);
      if (open.has(key)) open.get(key).h += 1;
      else open.set(key, { x: start, y, w: x - start + 1, h: 1 });
    }
    [...open.keys()].filter((key) => !row.has(key)).forEach((key) => {
      done.push(open.get(key));
      open.delete(key);
    });
  }
  return [...done, ...open.values()];
}

export function findWalls(school) {
  return mergeCells(school.width, school.height, reader(school).isWall);
}

// Thin strips on the outside of the building, plus the window panels on them.
export function findFacade(school) {
  const { isWall, isOutside } = reader(school);
  const { width, height } = school;
  const strips = [];
  const scan = (length, depth, wallAt, outsideAt, toRect) => {
    for (let line = 0; line < depth; line++) {
      for (let i = 0; i < length; i++) {
        const start = i;
        while (i < length && wallAt(i, line) && outsideAt(i, line)) i++;
        if (i - start > 1) strips.push({ along: length === width ? 'x' : 'y', ...toRect(start, i - start, line) });
      }
    }
  };
  const row = (i, line) => isWall(i, line);
  const column = (i, line) => isWall(line, i);
  const thin = 0.16;
  scan(width, height, row, (i, l) => isOutside(i, l - 1), (s, n, l) => ({ x: s, y: l - thin, w: n, h: thin, dx: 0, dy: -1 }));
  scan(width, height, row, (i, l) => isOutside(i, l + 1), (s, n, l) => ({ x: s, y: l + 1, w: n, h: thin, dx: 0, dy: 1 }));
  scan(height, width, column, (i, l) => isOutside(l - 1, i), (s, n, l) => ({ x: l - thin, y: s, w: thin, h: n, dx: -1, dy: 0 }));
  scan(height, width, column, (i, l) => isOutside(l + 1, i), (s, n, l) => ({ x: l + 1, y: s, w: thin, h: n, dx: 1, dy: 0 }));

  const panels = strips.flatMap((strip) => {
    const sideways = strip.dy !== 0;
    const length = sideways ? strip.w : strip.h;
    const count = Math.floor((length - PANEL_GAP) / (PANEL + PANEL_GAP));
    const from = (length - count * (PANEL + PANEL_GAP) + PANEL_GAP) / 2;
    return Array.from({ length: count }, (_, i) => {
      const at = from + i * (PANEL + PANEL_GAP);
      return sideways
        ? { x: strip.x + at, y: strip.y + strip.dy * 0.08, w: PANEL, h: strip.h }
        : { x: strip.x + strip.dx * 0.08, y: strip.y + at, w: strip.w, h: PANEL };
    });
  });
  return { strips, panels };
}

// Desks and tables. They are decoration: the simulation doesn't know about them.
export function findFurniture(school) {
  return school.rooms.flatMap((room) => {
    const large = room.w > LARGE_ROOM || room.h > LARGE_ROOM;
    const [w, h, gapX, gapY, tall] = large ? [4, 1.8, 7.5, 5.5, 1.35] : [1.8, 1.1, 3.4, 3.4, 1.25];
    const columns = Math.floor((room.w - 3) / gapX);
    const rows = Math.floor((room.h - 5) / gapY);
    if (columns < 1 || rows < 1) return [];
    const left = room.x + (room.w - columns * gapX) / 2 + (gapX - w) / 2;
    const top = room.y + (room.h - rows * gapY) / 2 + (gapY - h) / 2;
    return Array.from({ length: columns * rows }, (_, i) => ({
      x: left + (i % columns) * gapX, y: top + Math.floor(i / columns) * gapY, w, h, tall,
    }));
  });
}
