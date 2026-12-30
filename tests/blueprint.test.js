import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blueprintFromReading, buildSchool } from '../src/blueprint.js';
import { sizeForClaude, fitsClaude } from '../src/image-size.js';
import { Simulation } from '../src/simulation.js';

const answer = JSON.parse(readFileSync(new URL('./fixtures/sample-answer.json', import.meta.url)));
const image = { width: 1400, height: 1000 };
const build = (reading) => buildSchool(blueprintFromReading(reading, image));
const errors = ({ problems }) => problems.filter((p) => p.level === 'error').map((p) => p.text);

test('a correct reading becomes a school everyone can leave', () => {
  const { school, problems } = build(answer);
  assert.deepEqual(problems, []);
  assert.equal(school.rooms.length, 14);
  assert.equal(school.exits.length, 4);
  const result = new Simulation({ school, wheelchairCount: 4 }).runToEnd().result();
  assert.equal(result.stranded, 0);
  assert.equal(result.safe, school.rooms.reduce((sum, r) => sum + r.students, 0));
});

test('positions that are a few pixels off still work', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let n = seed;
    const wobble = (v) => { n = (n * 16807) % 2147483647; return v + (n % 13) - 6; };
    const shaky = {
      ...answer,
      spaces: answer.spaces.map((s) => ({
        ...s, left: wobble(s.left), right: wobble(s.right), top: wobble(s.top), bottom: wobble(s.bottom),
      })),
      doors: answer.doors.map((d) => ({ ...d, x: wobble(d.x), y: wobble(d.y) })),
      exits: answer.exits.map((e) => ({ ...e, x: wobble(e.x), y: wobble(e.y) })),
    };
    const { school, problems } = build(shaky);
    assert.deepEqual(problems, [], `seed ${seed}`);
    assert.equal(new Simulation({ school }).runToEnd().result().stranded, 0);
  }
});

test('a missing door is reported', () => {
  const { problems } = build({ ...answer, doors: answer.doors.slice(1) });
  assert.match(problems[0].text, /Room 1 has no way to an exit/);
});

test('overlapping rooms and missing exits must be fixed first', () => {
  const extra = { name: 'Closet', kind: 'small', left: 120, top: 260, right: 200, bottom: 340 };
  assert.match(errors(build({ ...answer, spaces: [...answer.spaces, extra] }))[0], /overlap/);
  assert.match(errors(build({ ...answer, exits: [] }))[0], /at least one exit/);
});

test('an exit is assumed to have steps when the picture does not say', () => {
  const exits = answer.exits.map((e) => ({ ...e, step_free: 'unknown' }));
  const { school, problems } = build({ ...answer, exits });
  assert.ok(school.exits.every((e) => !e.stepFree));
  assert.ok(problems.some((p) => /step-free/.test(p.text)));
});

test('nonsense readings do not crash', () => {
  assert.ok(build({ ...answer, spaces: [] }).problems.length > 0);
  const wild = answer.spaces.map((s) => ({ ...s, left: s.right + 5000, top: -900 }));
  assert.ok(Array.isArray(build({ ...answer, spaces: wild }).problems));
});

test('two rooms with the same name stay separate', () => {
  const { school } = build({ ...answer, spaces: answer.spaces.map((s) => ({ ...s, name: 'Room' })) });
  assert.equal(new Set(school.rooms.map((r) => r.name)).size, school.rooms.length);
});

test('large pictures are shrunk to a size Claude will not resize', () => {
  assert.deepEqual(sizeForClaude(1400, 1000), { width: 1400, height: 1000 });
  const { width, height } = sizeForClaude(4032, 3024);
  assert.ok(fitsClaude(width, height));
  assert.ok(Math.abs(width / height - 4032 / 3024) < 0.01);
});
