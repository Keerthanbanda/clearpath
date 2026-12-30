import { CELL_METERS, DOOR, EXIT, cellsOf } from './school.js';
import { buildNeighbors, distanceToExits } from './routes.js';

// Each student stands on one cell and steps toward the nearest usable exit.
// This is a "floor field" crowd model. The numbers below are assumptions.
export const TICK_SECONDS = 0.2;
const WALK_SPEED = 1.2; // meters per second
const WALK_SPEED_SPREAD = 0.2;
const WHEELCHAIR_SPEED = 0.8;
const REACTION_MIN_SECONDS = 4;
const REACTION_SPREAD_SECONDS = 10;
const DOOR_FLOW = 1.3; // people per second, per meter of door width
const DOOR_GAP_SECONDS = 1 / (DOOR_FLOW * CELL_METERS);
const SIDESTEP_CHANCE = 0.1;
const MAX_SECONDS = 1200;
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

function createStudents(school, wheelchairCount, random) {
  const spots = school.rooms.flatMap((room) => {
    const reaction = REACTION_MIN_SECONDS + random() * REACTION_SPREAD_SECONDS;
    return shuffled(cellsOf(room, school.width), random)
      .slice(0, room.students)
      .map((cell) => ({ cell, reaction }));
  });
  const wheelchairs = new Set(
    shuffled(spots.map((_, i) => i), random).slice(0, wheelchairCount));

  return spots.map(({ cell, reaction }, id) => {
    const wheelchair = wheelchairs.has(id);
    return {
      id, cell, wheelchair,
      speed: wheelchair
        ? WHEELCHAIR_SPEED
        : WALK_SPEED + (random() * 2 - 1) * WALK_SPEED_SPREAD,
      startsAt: reaction + random() * 2,
      progress: 0, // meters saved up toward the next step
      status: 'inside', // inside | safe | stranded
    };
  });
}

export class Simulation {
  constructor({ school, closedExits = [], wheelchairCount = 0, seed = 1 }) {
    this.school = school;
    this.random = createRandom(seed);
    this.neighbors = buildNeighbors(school);
    this.students = createStudents(school, wheelchairCount, this.random);
    this.occupied = new Uint8Array(school.cells.length);
    this.students.forEach((s) => { this.occupied[s.cell] = 1; });
    this.doorReadyAt = new Float64Array(school.cells.length);
    this.waiting = new Float64Array(school.cells.length); // person-seconds stuck
    this.seconds = 0;
    this.lastEscapeAt = 0;
    this.setClosedExits(closedExits);
  }

  // Works before or during a run: everyone reroutes from where they stand.
  setClosedExits(ids) {
    const closed = new Set(ids);
    const usable = this.school.exits.filter((exit) => !closed.has(exit.id));
    this.walkRoute = distanceToExits(this.school, this.neighbors, usable);
    this.stepFreeRoute = distanceToExits(
      this.school, this.neighbors, usable.filter((exit) => exit.stepFree));
    for (const s of this.students) {
      if (s.status === 'safe') continue;
      s.status = Number.isFinite(this.routeFor(s)[s.cell]) ? 'inside' : 'stranded';
    }
  }

  routeFor(student) {
    return student.wheelchair ? this.stepFreeRoute : this.walkRoute;
  }

  count(status) {
    return this.students.filter((s) => s.status === status).length;
  }

  get done() {
    return this.seconds >= MAX_SECONDS || this.count('inside') === 0;
  }

  step() {
    this.seconds += TICK_SECONDS;
    // Whoever is closest to an exit moves first, so queues flow forward.
    const movers = this.students
      .filter((s) => s.status === 'inside' && s.startsAt <= this.seconds)
      .sort((a, b) => this.routeFor(a)[a.cell] - this.routeFor(b)[b.cell] || a.id - b.id);
    movers.forEach((s) => this.moveStudent(s));
  }

  moveStudent(student) {
    student.progress += student.speed * TICK_SECONDS;
    if (student.progress < CELL_METERS) return;

    const next = this.chooseStep(student);
    if (!next) {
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
    const route = this.routeFor(student);
    const here = route[student.cell];
    const free = this.neighbors[student.cell].filter(({ cell }) =>
      Number.isFinite(route[cell]) && !this.occupied[cell]
      && this.doorReadyAt[cell] <= this.seconds);
    // Best progress per meter walked.
    const forward = free
      .filter(({ cell }) => route[cell] < here - 1e-9)
      .sort((a, b) => (route[a.cell] - here) / a.cost - (route[b.cell] - here) / b.cost);
    if (forward.length > 0) return forward[0];

    const sideways = free.filter(({ cell }) => route[cell] < here + 1);
    if (sideways.length === 0 || this.random() >= SIDESTEP_CHANCE) return null;
    return sideways[Math.floor(this.random() * sideways.length)];
  }

  enterCell(student, cell) {
    const type = this.school.cells[cell];
    this.occupied[student.cell] = 0;
    student.cell = cell;
    if (type === DOOR || type === EXIT) this.doorReadyAt[cell] = this.seconds + DOOR_GAP_SECONDS;
    if (type === EXIT) {
      student.status = 'safe';
      this.lastEscapeAt = this.seconds;
      return;
    }
    this.occupied[cell] = 1;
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

  result() {
    return {
      seconds: this.lastEscapeAt,
      safe: this.count('safe'),
      stranded: this.count('stranded'),
      timedOut: this.count('inside') > 0,
      jam: this.worstJam(),
    };
  }
}
