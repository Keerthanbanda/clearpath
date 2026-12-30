import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleSchool, cellsOf, WALL } from '../src/school.js';
import { buildNeighbors, distanceToExits } from '../src/routes.js';
import { Simulation } from '../src/simulation.js';

const school = createSampleSchool();
const run = (options = {}) => {
  const sim = new Simulation({ school, ...options });
  while (!sim.done) sim.step();
  return sim;
};

test('every room can reach every exit on its own', () => {
  const neighbors = buildNeighbors(school);
  for (const exit of school.exits) {
    const route = distanceToExits(school, neighbors, [exit]);
    for (const room of school.rooms) {
      assert.ok(cellsOf(room, school.width).every((c) => Number.isFinite(route[c])),
        `${room.name} cannot reach ${exit.name}`);
    }
  }
});

test('everyone gets out when all exits are open', () => {
  const result = run({ wheelchairCount: 5 }).result();
  assert.equal(result.safe, 620);
  assert.equal(result.stranded, 0);
  assert.equal(result.timedOut, false);
});

test('the same setup always gives the same result', () => {
  assert.deepEqual(run({ seed: 7 }).result(), run({ seed: 7 }).result());
});

const averageSeconds = (closedExits) => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const times = seeds.map((seed) => run({ seed, closedExits }).result().seconds);
  return times.reduce((sum, t) => sum + t, 0) / times.length;
};

test('losing a wide exit makes the evacuation slower', () => {
  const open = averageSeconds([]);
  assert.ok(averageSeconds(['main']) > open);
  assert.ok(averageSeconds(['south']) > open);
  assert.ok(averageSeconds(['main', 'south']) > open * 1.4);
});

// Surprising but real: with everyone using the nearest exit, the narrow west
// exit gets too many students. Closing it sends them to wider exits.
test('closing the overloaded west exit makes the evacuation faster', () => {
  assert.ok(averageSeconds(['west']) < averageSeconds([]));
});

test('wheelchair users are stranded when no step-free exit is open', () => {
  const result = run({ wheelchairCount: 5, closedExits: ['main', 'east'] }).result();
  assert.equal(result.stranded, 5);
  assert.equal(result.safe, 615);
});

test('wheelchair users never leave by an exit with steps', () => {
  const sim = run({ wheelchairCount: 10 });
  const stepped = new Set(school.exits.filter((e) => !e.stepFree)
    .flatMap((e) => cellsOf(e, school.width)));
  assert.ok(sim.students.filter((s) => s.wheelchair).every((s) => !stepped.has(s.cell)));
});

test('reopening an exit mid-run rescues stranded students', () => {
  const sim = new Simulation({ school, wheelchairCount: 5, closedExits: ['main', 'east'] });
  for (let i = 0; i < 100; i++) sim.step();
  assert.equal(sim.count('stranded'), 5);
  sim.setClosedExits([]);
  while (!sim.done) sim.step();
  assert.equal(sim.count('safe'), 620);
});

test('students never share a cell or stand in a wall', () => {
  const sim = new Simulation({ school, wheelchairCount: 5, closedExits: ['south'] });
  while (!sim.done) {
    sim.step();
    const cells = sim.students.filter((s) => s.status !== 'safe').map((s) => s.cell);
    assert.equal(new Set(cells).size, cells.length);
    assert.ok(cells.every((c) => school.cells[c] !== WALL));
  }
});
