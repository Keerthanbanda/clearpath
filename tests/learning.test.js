import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchool } from '../src/blueprint.js';
import { measureDrill, recordDrill } from '../src/drill.js';
import { LESSONS } from '../src/lessons.js';
import { createSampleSchool } from '../src/school.js';
import { Simulation } from '../src/simulation.js';
import { TEMPLATES } from '../src/templates.js';
import { walksFrom } from '../src/walks.js';
import { worksheetFor } from '../src/worksheet.js';

const school = createSampleSchool();
const measured = (lesson) => lesson.setups().map(({ options }) => measureDrill(options)[lesson.measure]);

for (const lesson of LESSONS) {
  test(`the "${lesson.title}" lesson has exactly one right answer`, () => {
    const [before, after] = measured(lesson);
    assert.equal(lesson.choices.filter(({ fits }) => fits(before, after)).length, 1);
  });
}

test('the explanation in the step-free lesson matches the model', () => {
  const only = (id) => ({ ...school, exits: school.exits.map((exit) => ({ ...exit, stepFree: id === 'all' || exit.id === id })) });
  const seconds = (id) => measureDrill({ school: only(id), wheelchairCount: 8 }).stepFreeSeconds;
  const walk = (id) => walksFrom(only(id)).reduce((sum, { stepFree }) => sum + stepFree, 0);
  assert.ok(walk('east') / walk('all') > 1.8);
  assert.ok(seconds('east') > seconds('all') + 5);
  assert.ok(seconds('main') < seconds('all'));
});

test('a recorded drill ends with everyone out and matches the simulation', () => {
  const drill = recordDrill({ school, seed: 3 });
  const result = new Simulation({ school, seed: 3 }).runToEnd().result();
  assert.equal(drill.points.at(-1).safe, 620);
  assert.equal(drill.seconds, result.seconds);
  assert.ok(drill.points.every((point, i) => i === 0 || point.safe >= drill.points[i - 1].safe));
});

test('a step-free walk is never shorter than the nearest walk', () => {
  walksFrom(school).forEach(({ nearest, stepFree }) => assert.ok(stepFree >= nearest));
});

test('with no step-free exit the walk has no end', () => {
  const exits = school.exits.map((exit) => ({ ...exit, stepFree: false }));
  assert.ok(walksFrom({ ...school, exits }).every(({ stepFree }) => stepFree === Infinity));
});

test('every sample building gets a full worksheet with answers', () => {
  TEMPLATES.forEach((template) => {
    const questions = worksheetFor(buildSchool(template.create().blueprint).school);
    assert.equal(questions.length, 6);
    questions.forEach(({ question, answer }) => assert.ok(!/undefined|NaN|Infinity/.test(question + answer)));
  });
});
