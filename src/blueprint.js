// A blueprint is an editable list of rooms, hallways, doors and exits, measured
// in picture pixels. buildSchool() turns it into the grid the simulation uses.
import { CELL_METERS, DOOR, EXIT, FLOOR, WALL } from './school.js';
import { distanceToExits, buildNeighbors } from './routes.js';

export const SMALLEST_BUILDING_METERS = 10;
export const LARGEST_BUILDING_METERS = 250;
const SNAP_METERS = 1; // edges closer than this are treated as the same wall
const SINGLE_METERS = 1;
const DOUBLE_METERS = 2;
const EXIT_METERS = 2;
const WALL_SEARCH_CELLS = 5; // how far a door may be from the wall it belongs to
const THICKEST_WALL_CELLS = 3;
const SQUARE_METERS_PER_STUDENT = 3;
const MOST_STUDENTS = { classroom: 28, shared: 80, small: 2 };

export const emptyBlueprint = (metersPerPixel) =>
  ({ metersPerPixel, spaces: [], doors: [], exits: [] });

export const isHallway = (space) => space.kind === 'hallway';

export function defaultStudents(kind, box, metersPerPixel) {
  if (kind === 'hallway') return 0;
  const area = (box.right - box.left) * (box.bottom - box.top) * metersPerPixel ** 2;
  return Math.min(MOST_STUDENTS[kind], Math.max(1, Math.floor(area / SQUARE_METERS_PER_STUDENT)));
}

export function bounds(spaces) {
  return {
    left: Math.min(...spaces.map((s) => s.left)),
    top: Math.min(...spaces.map((s) => s.top)),
    right: Math.max(...spaces.map((s) => s.right)),
    bottom: Math.max(...spaces.map((s) => s.bottom)),
  };
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// Neighboring rooms are often read a few pixels apart. Line their walls up.
function snapEdges(spaces, low, high, tolerance) {
  const edges = spaces.flatMap((s) => [s[low], s[high]]).sort((a, b) => a - b);
  const groups = edges.reduce((all, edge) => {
    const last = all.at(-1);
    return last && edge - last[0] <= tolerance
      ? [...all.slice(0, -1), [...last, edge]] : [...all, [edge]];
  }, []);
  const snapped = new Map(groups.flatMap((group) => {
    const middle = group.reduce((sum, edge) => sum + edge, 0) / group.length;
    return group.map((edge) => [edge, middle]);
  }));
  return spaces.map((s) => ({ ...s, [low]: snapped.get(s[low]), [high]: snapped.get(s[high]) }));
}

// If two rooms still overlap by a sliver, let them meet in the middle.
function trimSlivers(spaces, tolerance) {
  const result = spaces.map((s) => ({ ...s }));
  const meet = (first, second, low, high) => {
    const middle = (first[high] + second[low]) / 2;
    first[high] = middle;
    second[low] = middle;
  };
  const rooms = result.filter((s) => !isHallway(s));
  rooms.forEach((a, i) => rooms.slice(i + 1).forEach((b) => {
    const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (across <= 0 || down <= 0 || Math.min(across, down) > tolerance) return;
    if (across < down) meet(...(a.left < b.left ? [a, b] : [b, a]), 'left', 'right');
    else meet(...(a.top < b.top ? [a, b] : [b, a]), 'top', 'bottom');
  }));
  return result;
}

function uniqueNames(items) {
  const used = new Set();
  return items.map((item) => {
    const base = item.name.trim() || 'Unnamed';
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base} (${n})`;
    used.add(name);
    return { ...item, name };
  });
}

// Turn what the AI reported into a blueprint. Never trust it blindly: clean up
// boxes that are backwards, outside the picture, or too small to be a room.
// Something the reader guessed at. The studio marks it until a person has looked.
const needsCheck = ({ check }) => (check ? { check } : {});

export function blueprintFromReading(reading, image) {
  const boxes = reading.spaces.map((space) => ({
    name: space.name,
    kind: space.kind,
    ...needsCheck(space),
    left: clamp(Math.min(space.left, space.right), 0, image.width),
    right: clamp(Math.max(space.left, space.right), 0, image.width),
    top: clamp(Math.min(space.top, space.bottom), 0, image.height),
    bottom: clamp(Math.max(space.top, space.bottom), 0, image.height),
  })).filter((s) => s.right - s.left > 2 && s.bottom - s.top > 2);
  if (boxes.length === 0) return emptyBlueprint(1);

  const { left, right } = bounds(boxes);
  const buildingMeters = clamp(
    reading.building_width_meters, SMALLEST_BUILDING_METERS, LARGEST_BUILDING_METERS);
  const metersPerPixel = buildingMeters / (right - left);
  const tolerance = SNAP_METERS / metersPerPixel;
  const spaces = trimSlivers(snapEdges(
    snapEdges(boxes, 'left', 'right', tolerance), 'top', 'bottom', tolerance), tolerance);

  const place = ({ x, y }) => ({ x: clamp(x, 0, image.width), y: clamp(y, 0, image.height) });
  return {
    metersPerPixel,
    spaces: uniqueNames(spaces).map((space, i) => ({
      ...space, id: `space-${i}`, students: defaultStudents(space.kind, space, metersPerPixel),
    })),
    doors: reading.doors.map((door, i) =>
      ({ id: `door-${i}`, ...place(door), meters: door.double ? DOUBLE_METERS : SINGLE_METERS })),
    exits: uniqueNames(reading.exits).map((exit, i) => ({
      id: `exit-${i}`, name: exit.name, ...place(exit), meters: EXIT_METERS,
      // If the picture doesn't say, assume there are steps until someone checks.
      stepFree: exit.step_free === 'yes',
      ...needsCheck(exit),
    })),
  };
}

const SIDES = [
  { side: 'left', dx: -1, dy: 0 }, { side: 'right', dx: 1, dy: 0 },
  { side: 'top', dx: 0, dy: -1 }, { side: 'bottom', dx: 0, dy: 1 },
];

class Grid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(width * height);
  }

  get(x, y) {
    const inside = x >= 0 && y >= 0 && x < this.width && y < this.height;
    return inside ? this.cells[y * this.width + x] : WALL;
  }

  set(x, y, type) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
      this.cells[y * this.width + x] = type;
    }
  }

  fill(x0, y0, x1, y1, type) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, type);
  }

  // Wall cells near a point, closest first.
  wallsNear(px, py) {
    const reach = Array.from({ length: WALL_SEARCH_CELLS * 2 + 1 }, (_, i) => i - WALL_SEARCH_CELLS);
    const cx = Math.round(px);
    const cy = Math.round(py);
    return reach.flatMap((dy) => reach.map((dx) => ({ x: cx + dx, y: cy + dy })))
      .filter(({ x, y }) => x >= 0 && y >= 0 && x < this.width && y < this.height
        && this.get(x, y) === WALL)
      .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
  }

  // The wall cells to remove so you can walk straight through at this spot.
  passage(x, y, dx, dy) {
    const through = [{ x, y }];
    for (const direction of [-1, 1]) {
      let step = 1;
      while (this.get(x + dx * step * direction, y + dy * step * direction) === WALL) {
        through.push({ x: x + dx * step * direction, y: y + dy * step * direction });
        step += 1;
        if (through.length > THICKEST_WALL_CELLS) return null;
      }
    }
    return through;
  }
}

// Spread out from the middle: 0, 1, -1, 2, -2 ...
const spread = (count) => Array.from({ length: count * 2 - 1 }, (_, i) =>
  (i % 2 ? (i + 1) / 2 : -i / 2));

function carveDoor(grid, door) {
  for (const { x, y } of grid.wallsNear(door.x, door.y)) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!grid.passage(x, y, dx, dy)) continue;
      const passages = spread(door.size)
        .map((offset) => grid.passage(x + dy * offset, y + dx * offset, dx, dy))
        .filter((passage, i, all) => passage
          && grid.get(passage[0].x, passage[0].y) === WALL
          && all.slice(0, i).every(Boolean));
      passages.slice(0, door.size).flat().forEach((cell) => grid.set(cell.x, cell.y, DOOR));
      return true;
    }
  }
  return false;
}

function carveExit(grid, exit) {
  const leadsOutside = (x, y, { dx, dy }) =>
    grid.get(x, y) === WALL && grid.get(x - dx, y - dy) === FLOOR
    && Array.from({ length: THICKEST_WALL_CELLS + 1 }, (_, i) => i + 1)
      .every((step) => grid.get(x + dx * step, y + dy * step) === WALL);

  for (const { x, y } of grid.wallsNear(exit.x, exit.y)) {
    const facing = SIDES.find((side) => leadsOutside(x, y, side));
    if (!facing) continue;
    const along = facing.dx === 0 ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const cells = [{ x, y }];
    for (const direction of [1, -1]) {
      for (let step = 1; cells.length < exit.size; step++) {
        if (direction === 1 && step > Math.floor(exit.size / 2)) break;
        const cell = { x: x + along.x * step * direction, y: y + along.y * step * direction };
        if (!leadsOutside(cell.x, cell.y, facing)) break;
        cells.push(cell);
      }
    }
    cells.forEach((cell) => grid.set(cell.x, cell.y, EXIT));
    const left = Math.min(...cells.map((c) => c.x));
    const top = Math.min(...cells.map((c) => c.y));
    return {
      id: exit.id, name: exit.name, stepFree: exit.stepFree, side: facing.side,
      x: left, y: top,
      w: Math.max(...cells.map((c) => c.x)) - left + 1,
      h: Math.max(...cells.map((c) => c.y)) - top + 1,
    };
  }
  return null;
}

function drawHallways(grid, hallways) {
  hallways.forEach((h) => grid.fill(h.x0 + 1, h.y0 + 1, h.x1 - 1, h.y1 - 1, FLOOR));
  // Hallway pieces that touch are one hallway, so remove the line between them.
  const joins = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const joined = (grid.get(x - 1, y) === FLOOR && grid.get(x + 1, y) === FLOOR)
        || (grid.get(x, y - 1) === FLOOR && grid.get(x, y + 1) === FLOOR);
      if (grid.get(x, y) === WALL && joined) joins.push([x, y]);
    }
  }
  joins.forEach(([x, y]) => grid.set(x, y, FLOOR));
}

const overlaps = (a, b) =>
  a.x0 + 1 < b.x1 && b.x0 + 1 < a.x1 && a.y0 + 1 < b.y1 && b.y0 + 1 < a.y1;

// Returns the school, plus problems to show. Errors must be fixed first.
export function buildSchool(blueprint) {
  const problems = [];
  const error = (text, id) => problems.push({ level: 'error', text, id });
  const warn = (text, id) => problems.push({ level: 'warning', text, id });
  const { spaces, metersPerPixel } = blueprint;

  if (!spaces.some((s) => !isHallway(s))) error('Add at least one room.');
  if (blueprint.exits.length === 0) error('Add at least one exit.');
  if (problems.length > 0) return { school: null, problems };

  const { left, top, right, bottom } = bounds(spaces);
  const cellsPerPixel = metersPerPixel / CELL_METERS;
  const longestMeters = Math.max(right - left, bottom - top) * metersPerPixel;
  if (longestMeters > LARGEST_BUILDING_METERS) {
    error(`The building is ${Math.round(longestMeters)} m long. Make the building width smaller.`);
    return { school: null, problems };
  }

  const cellX = (x) => (x - left) * cellsPerPixel + 1;
  const cellY = (y) => (y - top) * cellsPerPixel + 1;
  const placed = uniqueNames(spaces).map((space) => ({
    ...space,
    x0: Math.round(cellX(space.left)), x1: Math.round(cellX(space.right)),
    y0: Math.round(cellY(space.top)), y1: Math.round(cellY(space.bottom)),
  }));
  placed.filter((s) => s.x1 - s.x0 < 3 || s.y1 - s.y0 < 3)
    .forEach((s) => error(`${s.name} is too small.`, s.id));
  const rooms = placed.filter((s) => !isHallway(s));
  rooms.forEach((a, i) => rooms.slice(i + 1).filter((b) => overlaps(a, b))
    .forEach((b) => error(`${a.name} and ${b.name} overlap.`, b.id)));
  if (problems.length > 0) return { school: null, problems };

  const grid = new Grid(Math.round(cellX(right)) + 2, Math.round(cellY(bottom)) + 2);
  drawHallways(grid, placed.filter(isHallway));
  rooms.forEach((r) => {
    grid.fill(r.x0, r.y0, r.x1, r.y1, WALL);
  });
  rooms.forEach((r) => grid.fill(r.x0 + 1, r.y0 + 1, r.x1 - 1, r.y1 - 1, FLOOR));

  const inCells = (item) => ({
    ...item, x: cellX(item.x), y: cellY(item.y), size: Math.round(item.meters / CELL_METERS),
  });
  blueprint.doors.map(inCells).filter((door) => !carveDoor(grid, door))
    .forEach((door) => warn('A door isn’t on a wall between two spaces, so it was skipped.', door.id));
  const exits = uniqueNames(blueprint.exits).map(inCells).map((exit) => {
    const carved = carveExit(grid, exit);
    if (!carved) warn(`${exit.name} isn’t on an outside wall, so it was skipped.`, exit.id);
    return carved;
  }).filter(Boolean);
  if (exits.length === 0) {
    error('Move at least one exit onto an outside wall.');
    return { school: null, problems };
  }

  const toRect = (s) => ({
    name: s.name, x: s.x0 + 1, y: s.y0 + 1, w: s.x1 - s.x0 - 1, h: s.y1 - s.y0 - 1,
  });
  const school = {
    width: grid.width,
    height: grid.height,
    cells: grid.cells,
    rooms: rooms.map((room) => {
      const rect = toRect(room);
      return { ...rect, students: Math.min(room.students, Math.floor((rect.w * rect.h) / 2)) };
    }),
    hallways: placed.filter(isHallway).map(toRect),
    exits,
  };
  if (school.rooms.every((room) => room.students === 0)) {
    error('Put students in at least one room.');
    return { school: null, problems };
  }

  const route = distanceToExits(school, buildNeighbors(school), exits);
  school.rooms.forEach((room, i) => {
    if (!Number.isFinite(route[room.y * school.width + room.x])) {
      warn(`${room.name} has no way to an exit. It may be missing a door.`, rooms[i].id);
    }
  });
  if (!exits.some((exit) => exit.stepFree)) {
    warn('No exit is marked step-free, so wheelchair users can’t get out.');
  }
  return { school, problems };
}
