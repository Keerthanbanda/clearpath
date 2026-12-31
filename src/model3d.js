// Turns a school grid into boxes for the 3D view: walls, glass, facade and roof.
import { WALL } from './school.js';

const PANEL = 5; // cells per window panel
const PANEL_GAP = 1;
const SHORTEST_GLASS = 2; // cells
const SKYLIGHT_GAP = 9; // cells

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
        ? { x: strip.x + at, y: strip.y + strip.dy * 0.08, w: PANEL, h: strip.h, dx: strip.dx, dy: strip.dy }
        : { x: strip.x + strip.dx * 0.08, y: strip.y + at, w: strip.w, h: PANEL, dx: strip.dx, dy: strip.dy };
    });
  });
  return { strips, panels };
}

// The walls between a room and a hallway, which are drawn with glass in them. Corners
// and the ends beside a door stay solid.
export function findPartitions(school) {
  const { isWall, isSpace } = reader(school);
  const inRoom = new Set(school.rooms.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)));
  const between = (x, y, dx, dy) => isSpace(x - dx, y - dy) && isSpace(x + dx, y + dy) && inRoom.has(`${x - dx},${y - dy}`) !== inRoom.has(`${x + dx},${y + dy}`);
  const across = (dx, dy) => (x, y) => isWall(x, y) && between(x, y, dx, dy) && isWall(x + dy, y + dx) && isWall(x - dy, y - dx);
  const [upDown, leftRight] = [across(0, 1), across(1, 0)];
  const all = [...mergeCells(school.width, school.height, upDown).filter((wall) => wall.w > wall.h), ...mergeCells(school.width, school.height, (x, y) => leftRight(x, y) && !upDown(x, y)).filter((wall) => wall.h > wall.w)];
  return all.filter((wall) => Math.min(wall.w, wall.h) === 1 && Math.max(wall.w, wall.h) >= SHORTEST_GLASS);
}

// Every other wall.
export function findSolidWalls(school, partitions) {
  const { isWall } = reader(school);
  const glass = new Set(partitions.flatMap(({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`)));
  return mergeCells(school.width, school.height, (x, y) => isWall(x, y) && !glass.has(`${x},${y}`));
}

// A flat roof over the whole building, and skylights along the hallways.
export function findRoof(school) {
  const { isOutside } = reader(school);
  const roof = mergeCells(school.width, school.height, (x, y) => !isOutside(x, y));
  const skylights = school.hallways.flatMap(({ x, y, w, h }) => {
    const sideways = w > h;
    const [length, wide] = sideways ? [w, h] : [h, w];
    const count = Math.floor(length / SKYLIGHT_GAP);
    const deep = Math.min(wide * 0.5, 4);
    return Array.from({ length: count }, (_, i) => {
      const along = ((i + 0.5) * length) / count - SKYLIGHT_GAP * 0.3;
      return sideways ? { x: x + along, y: y + (h - deep) / 2, w: SKYLIGHT_GAP * 0.6, h: deep } : { x: x + (w - deep) / 2, y: y + along, w: deep, h: SKYLIGHT_GAP * 0.6 };
    });
  });
  return { roof, skylights };
}
