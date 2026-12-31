import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { directionsFor } from '../src/directions.js';
import { lessonsFrom, testEveryExit } from '../src/exit-test.js';
import { addFire } from '../src/fire.js';
import { SAMPLE_CHANGES, SAMPLE_WHEELCHAIRS } from '../src/sample-plan.js';
import { WALL, createSampleSchool } from '../src/school.js';
import { walkingPath } from '../src/routes.js';
import { Simulation } from '../src/simulation.js';
import { lookAt, multiply, perspective, project } from '../src/view3d-math.js';

const school = createSampleSchool();
const run = (options) => new Simulation({ school, wheelchairCount: 4, ...options }).runToEnd().result();

test('the plan on the home page beats the nearest exit on new crowds', () => {
  const average = (plan) => [201, 202, 203, 204, 205]
    .reduce((sum, seed) => sum + run({ seed, plan, wheelchairCount: SAMPLE_WHEELCHAIRS }).seconds / 5, 0);
  assert.ok(average({}) - average(SAMPLE_CHANGES) > 10);
});

test('a fire blocks the hallway, leaves the original school alone, and people go around it', () => {
  const { school: burning, cells } = addFire(school, 'North hallway');
  assert.ok(cells.length > 0);
  assert.ok(cells.every((cell) => burning.cells[cell] === WALL && school.cells[cell] !== WALL));
  const result = run({ school: burning });
  assert.equal(result.safe, 620);
  assert.notEqual(result.seconds, run({}).seconds);
});

test('an unknown hallway starts no fire', () => {
  assert.deepEqual(addFire(school, ''), { school, cells: [] });
});

test('the report tests every exit and keeps them in building order', () => {
  let last = 0;
  const report = testEveryExit({ school, wheelchairCount: 4, onProgress: (done) => { last = done; } });
  assert.deepEqual(report.blocked.map((b) => b.exit), school.exits.map((exit) => exit.name));
  assert.equal(last, 30);
});

test('what the report teaches never names or ranks an exit', () => {
  const lessons = lessonsFrom(testEveryExit({ school, wheelchairCount: 4 }));
  assert.ok(lessons.length > 0);
  school.exits.forEach((exit) => assert.ok(!lessons.some((text) => text.includes(exit.name))));
});

test('the report points out when only one exit is step-free', () => {
  const exits = school.exits.map((exit) => ({ ...exit, stepFree: exit.id === 'east' }));
  const report = testEveryExit({ school: { ...school, exits }, wheelchairCount: 4 });
  assert.equal(report.blocked.find((b) => b.exit === 'East exit').stranded, 4);
  assert.ok(lessonsFrom(report).some((text) => /Only one exit here is step-free/.test(text)));
});

test('posters give every room an exit, a different backup, and a step-free way out', () => {
  const posters = directionsFor(school, null);
  assert.equal(posters.length, school.rooms.length);
  posters.forEach(({ exit, backup, stepFreeExit }) => {
    assert.notEqual(exit.id, backup.id);
    assert.ok(stepFreeExit.stepFree);
  });
});

test('posters handle a school with one exit that has steps', () => {
  const [poster] = directionsFor({ ...school, exits: [{ ...school.exits[2] }] }, null);
  assert.equal(poster.backup, null);
  assert.equal(poster.stepFreeExit, null);
});

test('the path on a poster starts in the room and ends at the exit', () => {
  const path = walkingPath(school, 'Room 101', 'west');
  const room = school.rooms[0];
  assert.ok(path[0].x > room.x && path[0].x < room.x + room.w);
  assert.ok(path.at(-1).x < 1);
});

test('the 3D camera puts what it looks at in the middle of the picture', () => {
  const camera = multiply(perspective(30, 1.5, 1, 100), lookAt([10, 20, 30], [0, 0, 0]));
  const middle = project(camera, [0, 0, 0]);
  assert.ok(Math.abs(middle.x) < 1e-9 && Math.abs(middle.y) < 1e-9 && middle.depth > 0);
  assert.ok(project(camera, [0, 5, 0]).y > 0);
});

const PAGES = ['index', 'workspace', 'studio', 'simulator', 'learn', 'compare', 'access', 'how-it-works', 'report', 'worksheet', 'posters', 'about', 'gallery', 'present', 'explore', 'classroom', 'help', 'settings'];

test('every link and script on every page points to a file that exists', async () => {
  const shell = await readFile(new URL('../src/shell.js', import.meta.url), 'utf8');
  const inMenus = [...shell.matchAll(/'([a-z-]+\.html)'/g)].map((m) => m[1]);
  assert.ok(inMenus.length > 8);
  for (const page of PAGES) {
    const html = await readFile(new URL(`../${page}.html`, import.meta.url), 'utf8');
    const links = [...html.matchAll(/(?:href|src)="(?!https?:|#|data:)([^"#?]+)/g)].map((m) => m[1]);
    await Promise.all([...links, ...inMenus].map((link) => readFile(new URL(`../${link}`, import.meta.url))));
  }
});
