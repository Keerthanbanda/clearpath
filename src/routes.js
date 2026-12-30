import { WALL, EXIT, cellsOf } from './school.js';

const DIAGONAL = Math.SQRT2;
const DIRECTIONS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
];

// For every cell, list the cells you can step to. Nobody can cut a wall corner.
export function buildNeighbors(school) {
  const { width, height, cells } = school;
  const open = (x, y) =>
    x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] !== WALL;

  return Array.from(cells, (type, cell) => {
    if (type === WALL) return [];
    const x = cell % width;
    const y = Math.floor(cell / width);
    return DIRECTIONS
      .filter(([dx, dy]) => open(x + dx, y + dy) && open(x + dx, y) && open(x, y + dy))
      .map(([dx, dy, cost]) => ({ cell: (y + dy) * width + x + dx, cost }));
  });
}

// Walking distance (in cells) from everywhere to the nearest usable exit.
// We search outward from the exits, so one search serves every student.
export function distanceToExits(school, neighbors, usableExits) {
  const distance = new Float64Array(school.cells.length).fill(Infinity);
  const queue = usableExits.flatMap((exit) => cellsOf(exit, school.width));
  queue.forEach((cell) => { distance[cell] = 0; });

  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    for (const next of neighbors[cell]) {
      if (school.cells[next.cell] === EXIT) continue;
      const candidate = distance[cell] + next.cost;
      if (candidate < distance[next.cell] - 1e-9) {
        distance[next.cell] = candidate;
        queue.push(next.cell);
      }
    }
  }
  return distance;
}

const routesBySchool = new WeakMap();

// Routes only depend on the building, so work them out once per school.
export function getRoutes(school) {
  if (!routesBySchool.has(school)) {
    const neighbors = buildNeighbors(school);
    const toExit = new Map(school.exits.map((exit) =>
      [exit.id, distanceToExits(school, neighbors, [exit])]));
    routesBySchool.set(school, { neighbors, toExit });
  }
  return routesBySchool.get(school);
}

// Distance to whichever of these exits is closest, for every cell.
export function nearestRoute(school, exits) {
  const { toExit } = getRoutes(school);
  const routes = exits.map((exit) => toExit.get(exit.id));
  return Float64Array.from(school.cells, (_, cell) =>
    Math.min(Infinity, ...routes.map((route) => route[cell])));
}

// The way from the middle of a room to an exit, as a list of points.
export function walkingPath(school, roomName, exitId) {
  const { neighbors, toExit } = getRoutes(school);
  const room = school.rooms.find((r) => r.name === roomName);
  const distance = toExit.get(exitId);
  let cell = Math.floor(room.y + room.h / 2) * school.width + Math.floor(room.x + room.w / 2);
  if (!Number.isFinite(distance[cell])) return [];

  const points = [];
  while (distance[cell] > 0) {
    points.push({ x: (cell % school.width) + 0.5, y: Math.floor(cell / school.width) + 0.5 });
    cell = neighbors[cell].reduce((best, next) =>
      (distance[next.cell] < distance[best] ? next.cell : best), cell);
  }
  return [...points, { x: (cell % school.width) + 0.5, y: Math.floor(cell / school.width) + 0.5 }];
}
