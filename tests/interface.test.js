// The parts of the interface that are plain logic: springs, search, styles and facts.
import test from 'node:test';
import assert from 'node:assert/strict';

// These files read the page when they load, so give them an empty one.
globalThis.window = { addEventListener() {}, matchMedia: () => ({ matches: false }) };
globalThis.document = { documentElement: { dataset: {}, addEventListener() {} }, addEventListener() {} };
globalThis.localStorage = {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; },
  setItem(key, value) { this.data.set(key, value); },
};

const { Spring } = await import('../src/fx.js');
const { findCommands } = await import('../src/palette.js');
const { STYLES, blendLook, lookOf, sameLook } = await import('../src/view-styles.js');
const { featuresOf } = await import('../src/model-features.js');
const { finishLesson, finishedLessons } = await import('../src/progress.js');
const { buildSchool } = await import('../src/blueprint.js');
const { TEMPLATES } = await import('../src/templates.js');

test('a spring passes its goal, comes back, and stops there', () => {
  const spring = new Spring(0, { damping: 0.4 });
  spring.goal = 100;
  const seen = Array.from({ length: 300 }, () => spring.step(1 / 60));
  assert.ok(Math.max(...seen) > 100);
  assert.ok(spring.resting);
  assert.ok(Math.abs(spring.value - 100) < 0.1);
});

test('a spring survives a long pause without flying away', () => {
  const spring = new Spring(0);
  spring.goal = 10;
  spring.step(2);
  assert.ok(Math.abs(spring.value) < 20);
});

test('command search needs every word and puts names before hints', () => {
  const commands = [{ name: 'Settings', words: 'help' }, { name: 'Help Center' }, { name: 'Print', words: 'report' }];
  assert.deepEqual(findCommands(commands, 'help').map((c) => c.name), ['Help Center', 'Settings']);
  assert.deepEqual(findCommands(commands, 'print report').map((c) => c.name), ['Print']);
  assert.deepEqual(findCommands(commands, 'zebra'), []);
  assert.equal(findCommands(commands, ' ').length, 3);
});

test('every viewing style can blend into every other one', () => {
  Object.keys(STYLES).forEach((from) => Object.keys(STYLES).forEach((to) => {
    assert.ok(sameLook(blendLook(lookOf(from), lookOf(to), 1), lookOf(to)), `${from} to ${to}`);
  }));
});

test('the Model Explorer describes every exit in every sample building', () => {
  TEMPLATES.forEach((template) => {
    const { school } = buildSchool(template.create().blueprint);
    const features = featuresOf(school);
    school.exits.forEach((exit) => assert.ok(features.some(({ name }) => name === exit.name)));
    features.forEach(({ text }) => assert.doesNotMatch(text, /undefined|NaN/));
  });
});

test('finished lessons are remembered, and damaged data is ignored', () => {
  finishLesson('doors');
  finishLesson('doors');
  assert.deepEqual([...finishedLessons()], ['doors']);
  localStorage.setItem('clearpath-lessons', '{broken');
  assert.equal(finishedLessons().size, 0);
});
