import { cellsOf } from './school.js';
import { getRoutes } from './routes.js';
import { MAX_SECONDS, Simulation } from './simulation.js';

// How the planner works:
//   1. Start with every room using its nearest exit.
//   2. Find the exit that finishes last, and try moving each of its rooms to
//      another exit. Every try is a full simulated evacuation.
//   3. Keep the best move and repeat, even if it is briefly worse, so the
//      search doesn't get stuck on the first decent plan.
//   4. Compare the best plans on several practice crowds.
//   5. Score the winner on new crowds it has never seen.
const SEARCH_SEEDS = [101];
const PRACTICE_SEEDS = [101, 102, 103, 104, 105, 106];
const TEST_SEEDS = Array.from({ length: 20 }, (_, i) => 201 + i);
const ROUNDS = 10;
const ROUNDS_BEFORE_MOVING_AGAIN = 3;
const FINALISTS = 8;
const AVERAGE_WEIGHT = 0.2; // the last person out matters most, then the average
const WORTH_CHANGING_SECONDS = 1; // don't change a plan for less than this

const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
const byScore = (a, b) => a.score - b.score;

export function nearestExitPlan(school, exits) {
  const { toExit } = getRoutes(school);
  return Object.fromEntries(school.rooms.map((room) => {
    const cells = cellsOf(room, school.width);
    const distance = (exit) => mean(cells.map((cell) => toExit.get(exit.id)[cell]));
    return [room.name, exits.reduce((best, exit) =>
      (distance(exit) < distance(best) ? exit : best)).id];
  }));
}

// Move rooms away from whichever exit finishes last. Returns every plan tried.
function search(start, rooms, exits, tryPlan) {
  const tried = [start];
  const movedInRound = new Map();
  let current = start;

  for (let round = 0; round < ROUNDS; round++) {
    const movable = rooms.filter((room) => current.plan[room.name] === current.lastExit
      && round - (movedInRound.get(room.name) ?? -Infinity) > ROUNDS_BEFORE_MOVING_AGAIN);
    const moves = movable.flatMap((room) => exits
      .filter((exit) => exit.id !== current.lastExit)
      .map((exit) => ({
        room: room.name,
        ...tryPlan({ ...current.plan, [room.name]: exit.id }, SEARCH_SEEDS),
      })));
    if (moves.length === 0) break;

    current = [...moves].sort(byScore)[0];
    movedInRound.set(current.room, round);
    tried.push(...moves);
  }
  return tried;
}

export function findPlan({ school, closedExits = [], wheelchairCount = 0, assumptions = {}, onProgress = () => {} }) {
  const exits = school.exits.filter((exit) => !closedExits.includes(exit.id));
  if (exits.length === 0) return null;

  let simulations = 0;
  const tryPlan = (plan, seeds) => {
    const runs = seeds.map((seed) => {
      const run = new Simulation({ school, closedExits, wheelchairCount, assumptions, plan, seed })
        .runToEnd().result();
      return run.timedOut ? { ...run, seconds: MAX_SECONDS } : run;
    });
    simulations += seeds.length;
    onProgress(simulations);
    const seconds = mean(runs.map((run) => run.seconds));
    return {
      plan,
      seconds,
      score: seconds + AVERAGE_WEIGHT * mean(runs.map((run) => run.averageSeconds)),
      lastExit: runs[0].lastExit,
    };
  };

  const nearest = nearestExitPlan(school, exits);
  const finalists = search(tryPlan(nearest, SEARCH_SEEDS), school.rooms, exits, tryPlan)
    .sort(byScore)
    .slice(0, FINALISTS)
    .map(({ plan }) => tryPlan(plan, PRACTICE_SEEDS));
  let best = finalists.sort(byScore)[0];

  // Put rooms back on their nearest exit when the change doesn't really help.
  for (const room of Object.keys(nearest).filter((r) => best.plan[r] !== nearest[r])) {
    const simpler = tryPlan({ ...best.plan, [room]: nearest[room] }, PRACTICE_SEEDS);
    if (simpler.score < best.score + WORTH_CHANGING_SECONDS) best = simpler;
  }

  // "Before" is no plan at all: every student heads for their own nearest exit.
  const before = tryPlan({}, TEST_SEEDS).seconds;
  const after = tryPlan(best.plan, TEST_SEEDS).seconds;
  return {
    helps: before - after >= WORTH_CHANGING_SECONDS,
    plan: best.plan,
    nearest,
    before,
    after,
    simulations,
    testCrowds: TEST_SEEDS.length,
  };
}
