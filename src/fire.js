// A fire blocks part of a hallway. The simulation gets a copy of the school
// where those cells are walls, so everyone has to find another way around.
import { FLOOR, WALL } from './school.js';

const SMALLEST_RADIUS = 4; // cells, so 2 meters

const inside = (rect, x, y) =>
  x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;

export function addFire(school, hallwayName) {
  const hallway = school.hallways.find((h) => h.name === hallwayName);
  if (!hallway) return { school, cells: [] };

  const middle = { x: hallway.x + (hallway.w - 1) / 2, y: hallway.y + (hallway.h - 1) / 2 };
  const radius = Math.max(SMALLEST_RADIUS, Math.min(hallway.w, hallway.h) / 2 + 1);
  const cells = [...school.cells.keys()].filter((cell) => {
    const x = cell % school.width;
    const y = Math.floor(cell / school.width);
    return school.cells[cell] === FLOOR && Math.hypot(x - middle.x, y - middle.y) <= radius
      && !school.rooms.some((room) => inside(room, x, y));
  });
  const burning = new Set(cells);
  return {
    school: { ...school, cells: school.cells.map((type, cell) => (burning.has(cell) ? WALL : type)) },
    cells,
  };
}
