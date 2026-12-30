import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleSchool, cellsOf } from '../src/school.js';
import { Simulation } from '../src/simulation.js';
import { findPlan } from '../src/planner.js';

const school = createSampleSchool();
const exitUsed = (student) => school.exits.find((exit) =>
  cellsOf(exit, school.width).includes(student.cell))?.id;

test('students follow the exit their room was given', () => {
  const sim = new Simulation({ school, plan: { 'Room 101': 'east' } }).runToEnd();
  const room = sim.students.filter((s) => s.room === 'Room 101');
  assert.ok(room.every((s) => exitUsed(s) === 'east'));
});

test('students use another exit when their planned one is blocked', () => {
  const sim = new Simulation({ school, plan: { 'Room 101': 'east' }, closedExits: ['east'] });
  assert.equal(sim.runToEnd().count('safe'), 620);
});

test('a plan never sends a wheelchair user to an exit with steps', () => {
  const plan = Object.fromEntries(school.rooms.map((room) => [room.name, 'south']));
  const sim = new Simulation({ school, plan, wheelchairCount: 12 }).runToEnd();
  const wheelchairs = sim.students.filter((s) => s.wheelchair);
  assert.ok(wheelchairs.every((s) => ['main', 'east'].includes(exitUsed(s))));
});

// This plan once locked two opposing crowds together forever in a hallway.
test('groups walking toward each other do not get stuck', () => {
  const plan = {
    'Room 101': 'east', 'Room 104': 'west', 'Room 105': 'west', 'Room 108': 'west',
    'Room 109': 'main', 'Room 110': 'main', 'Room 111': 'main', 'Room 113': 'west',
    Cafeteria: 'main',
  };
  for (let seed = 201; seed <= 220; seed++) {
    const sim = new Simulation({ school, plan, closedExits: ['south'], wheelchairCount: 4, seed });
    assert.equal(sim.runToEnd().count('safe'), 620, `stuck with crowd ${seed}`);
  }
});

test('finds a plan at least 10% faster on crowds it never practiced on', () => {
  const found = findPlan({ school, wheelchairCount: 4 });
  assert.equal(found.helps, true);
  assert.ok(found.after < found.before * 0.9, `${found.before} to ${found.after}`);
});

test('there is no plan when every exit is blocked', () => {
  assert.equal(findPlan({ school, closedExits: school.exits.map((e) => e.id) }), null);
});
