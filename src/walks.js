// How far each room is from the way out, for everyone and for people who can't use steps.
import { nearestRoute } from './routes.js';
import { CELL_METERS, cellsOf } from './school.js';

const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

// `meters` is Infinity when there is no way out.
export function walksFrom(school, exits = school.exits) {
  const everyone = nearestRoute(school, exits);
  const stepFree = nearestRoute(school, exits.filter((exit) => exit.stepFree));
  return school.rooms.map((room) => {
    const cells = cellsOf(room, school.width);
    const metersIn = (distance) => mean(cells.map((cell) => distance[cell])) * CELL_METERS;
    const [nearest, withoutSteps] = [metersIn(everyone), metersIn(stepFree)];
    return { room: room.name, nearest, stepFree: withoutSteps, extra: withoutSteps - nearest };
  });
}
