import { CELL_METERS, DOOR, EXIT, cellsOf } from './school.js';
import { getRoutes, nearestRoute } from './routes.js';

// Each student stands on one cell and steps toward an exit: the one their room
// was assigned in the plan, or the nearest usable exit if there is no plan.
// This is a "floor field" crowd model. The numbers below are assumptions.
export const TICK_SECONDS = 0.2;
const WALK_SPEED_SPREAD = 0.2;
const WHEELCHAIR_SPEED = 0.8;
const REACTION_MIN_SECONDS = 4;
// These three can be changed in the simulator, to see how much they matter.
export const USUAL_ASSUMPTIONS = {
  walkSpeed: 1.2, // meters per second
  reactionSpread: 10, // seconds between the first and last room to react
  doorFlow: 1.3, // people per second, per meter of door width
};
const SIDESTEP_CHANCE = 0.1;
const SQUEEZE_PAST_CHANCE = 0.3;
export const MAX_SECONDS = 1200;
const JAM_RADIUS = 2;

// Small seeded random generator, so the same setup always gives the same result.
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createStudents(school, wheelchairCount, random, { walkSpeed, reactionSpread }) {
  const spots = school.rooms.flatMap((room) => {
    const reaction = REACTION_MIN_SECONDS + random() * reactionSpread;
    return shuffled(cellsOf(room, school.width), random)
      .slice(0, room.students)
      .map((cell) => ({ cell, reaction, room: room.name }));
  });
  const wheelchairs = new Set(
    shuffled(spots.map((_, i) => i), random).slice(0, wheelchairCount));

  return spots.map(({ cell, reaction, room }, id) => {
    const wheelchair = wheelchairs.has(id);
    return {
      id, cell, room, wheelchair,
      speed: wheelchair
        ? WHEELCHAIR_SPEED
        : walkSpeed + (random() * 2 - 1) * WALK_SPEED_SPREAD,
      startsAt: reaction + random() * 2,
      progress: 0, // meters saved up toward the next step
      status: 'inside', // inside | safe | stranded
    };
  });
}

export class Simulation {
  constructor({ school, closedExits = [], wheelchairCount = 0, seed = 1, plan = {}, assumptions = {} }) {
    const numbers = { ...USUAL_ASSUMPTIONS, ...assumptions };
    this.school = school;
    this.doorGap = 1 / (numbers.doorFlow * CELL_METERS); // seconds between people
    this.plan = plan; // room name -> exit id
    this.random = createRandom(seed);
    this.neighbors = getRoutes(school).neighbors;
    this.students = createStudents(school, wheelchairCount, this.random, numbers);
    this.standing = new Array(school.cells.length).fill(null); // who is on each cell
    this.students.forEach((s) => { this.standing[s.cell] = s; });
    this.doorReadyAt = new Float64Array(school.cells.length);
    this.waiting = new Float64Array(school.cells.length); // person-seconds stuck
    this.seconds = 0;
    this.lastEscapeAt = 0;
    this.totalEscapeSeconds = 0;
    this.setClosedExits(closedExits);
  }

  // Works before or during a run: everyone reroutes from where they stand.
  setClosedExits(ids) {
    const closed = new Set(ids);
    const usable = this.school.exits.filter((exit) => !closed.has(exit.id));
    const stepFree = usable.filter((exit) => exit.stepFree);
    const nearest = nearestRoute(this.school, usable);
    const nearestStepFree = nearestRoute(this.school, stepFree);
    const { toExit } = getRoutes(this.school);

    for (const s of this.students) {
      if (s.status === 'safe') continue;
      // If the planned exit is blocked or has steps, fall back to the nearest one.
      const choices = s.wheelchair ? stepFree : usable;
      const planned = choices.find((exit) => exit.id === this.plan[s.room]);
      if (planned) s.route = toExit.get(planned.id);
      else s.route = s.wheelchair ? nearestStepFree : nearest;
      s.status = Number.isFinite(s.route[s.cell]) ? 'inside' : 'stranded';
    }
    this.movers = [...this.students];
  }

  count(status) {
    return this.students.filter((s) => s.status === status).length;
  }

  get done() {
    return this.seconds >= MAX_SECONDS || !this.students.some((s) => s.status === 'inside');
  }

  step() {
    this.seconds += TICK_SECONDS;
    // Whoever is closest to an exit moves first, so queues flow forward.
    // Reusing last step's order keeps this sort fast.
    this.movers = this.movers
      .filter((s) => s.status === 'inside')
      .sort((a, b) => a.route[a.cell] - b.route[b.cell] || a.id - b.id);
    for (const s of this.movers) {
      if (s.startsAt <= this.seconds) this.moveStudent(s);
    }
  }

  moveStudent(student) {
    student.progress += student.speed * TICK_SECONDS;
    if (student.progress < CELL_METERS) return;

    const next = this.chooseStep(student);
    if (!next) {
      if (this.squeezePast(student)) return;
      student.progress = 0; // stopped by the crowd, has to get going again
      this.waiting[student.cell] += CELL_METERS / student.speed;
      return;
    }
    const stepMeters = next.cost * CELL_METERS;
    if (student.progress < stepMeters) return;
    student.progress -= stepMeters;
    this.enterCell(student, next.cell);
  }

  chooseStep(student) {
    const { route } = student;
    const here = route[student.cell];
    const isFree = (cell) => !this.standing[cell] && this.doorReadyAt[cell] <= this.seconds;

    // Take the free step that gets closest to the exit per meter walked.
    let best = null;
    let bestGain = 1e-9;
    for (const next of this.neighbors[student.cell]) {
      const gain = (here - route[next.cell]) / next.cost;
      if (gain > bestGain && isFree(next.cell)) {
        best = next;
        bestGain = gain;
      }
    }
    if (best) return best;

    const sideways = this.neighbors[student.cell]
      .filter(({ cell }) => route[cell] < here + 1 && isFree(cell));
    if (sideways.length === 0 || this.random() >= SIDESTEP_CHANCE) return null;
    return sideways[Math.floor(this.random() * sideways.length)];
  }

  // Two people blocking each other's way swap places instead of waiting forever.
  squeezePast(student) {
    const facing = this.neighbors[student.cell]
      .filter(({ cell }) => student.route[cell] < student.route[student.cell])
      .map(({ cell }) => this.standing[cell])
      .find((other) => other && other.route[student.cell] < other.route[other.cell]);
    if (!facing || this.random() >= SQUEEZE_PAST_CHANCE) return false;

    [student.cell, facing.cell] = [facing.cell, student.cell];
    this.standing[student.cell] = student;
    this.standing[facing.cell] = facing;
    student.progress = 0;
    facing.progress = 0;
    return true;
  }

  enterCell(student, cell) {
    const type = this.school.cells[cell];
    this.standing[student.cell] = null;
    student.cell = cell;
    if (type === DOOR || type === EXIT) this.doorReadyAt[cell] = this.seconds + this.doorGap;
    if (type === EXIT) {
      student.status = 'safe';
      this.lastEscapeAt = this.seconds;
      this.lastExitCell = cell;
      this.totalEscapeSeconds += this.seconds;
      return;
    }
    this.standing[cell] = student;
  }

  // The spot where students lost the most time standing still.
  worstJam() {
    const { width, height } = this.school;
    let worst = { x: 0, y: 0, personSeconds: 0 };
    for (let y = JAM_RADIUS; y < height - JAM_RADIUS; y++) {
      for (let x = JAM_RADIUS; x < width - JAM_RADIUS; x++) {
        let total = 0;
        for (let dy = -JAM_RADIUS; dy <= JAM_RADIUS; dy++) {
          for (let dx = -JAM_RADIUS; dx <= JAM_RADIUS; dx++) {
            total += this.waiting[(y + dy) * width + x + dx];
          }
        }
        if (total > worst.personSeconds) worst = { x, y, personSeconds: total };
      }
    }
    return worst;
  }

  runToEnd() {
    while (!this.done) this.step();
    return this;
  }

  result() {
    const safe = this.count('safe');
    const lastExit = this.school.exits.find((exit) =>
      cellsOf(exit, this.school.width).includes(this.lastExitCell));
    return {
      seconds: this.lastEscapeAt,
      lastExit: lastExit?.id ?? null,
      averageSeconds: safe > 0 ? this.totalEscapeSeconds / safe : 0,
      safe,
      stranded: this.count('stranded'),
      timedOut: this.count('inside') > 0,
      jam: this.worstJam(),
    };
  }
}
