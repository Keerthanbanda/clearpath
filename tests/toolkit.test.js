// The teacher toolkit: every page says what it's for, and its answers match the models.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchool } from '../src/blueprint.js';
import { templateById } from '../src/templates.js';
import { KIT_PAGES, REFLECTIONS, WHICH_PICTURE, assumptionResults, planSteps, walkTable } from '../src/toolkit.js';

const schoolFor = (id) => buildSchool(templateById(KIT_PAGES.find((page) => page.id === id).building).create().blueprint).school;

test('every toolkit page has a goal, a length and a list of what’s needed', () => {
  assert.equal(new Set(KIT_PAGES.map(({ id }) => id)).size, KIT_PAGES.length);
  KIT_PAGES.forEach(({ id, goal, needs, minutes, intro }) => {
    assert.ok(goal && needs && intro, id);
    assert.ok(minutes >= 5 && minutes <= 45, id);
  });
});

test('the steps of the plan lesson add up to its length', () => {
  const page = KIT_PAGES.find(({ id }) => id === 'read-building');
  const steps = planSteps(schoolFor('read-building'));
  assert.equal(steps.reduce((sum, { minutes }) => sum + minutes, 0), page.minutes);
  assert.match(steps[2].notes, /meters in the model/);
});

test('the activities have something to find in the buildings they use', () => {
  const results = assumptionResults(schoolFor('assumptions'));
  assert.equal(new Set(results.map(({ seconds }) => Math.round(seconds))).size, results.length, 'each assumption gives a different answer');
  assert.ok(walkTable(schoolFor('design')).some(({ isLonger }) => isLonger), 'some rooms have a longer walk without steps');
  assert.deepEqual([...new Set(WHICH_PICTURE.map(({ best }) => best))].sort(), ['Drawing', 'Model', 'Neither']);
  assert.ok(REFLECTIONS.length >= 4);
});
