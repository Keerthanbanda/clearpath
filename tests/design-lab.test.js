import assert from 'node:assert/strict';
import test from 'node:test';
import { PEOPLE, TOPICS, contrast, rampFeet, reached, spareEachSide } from '../src/design-topics.js';
import { EVERY_LESSON, lessonsDone } from '../src/lesson-list.js';

test('a 1:12 ramp needs a foot of length for every inch of height', () => {
  assert.equal(rampFeet(24), 24);
  assert.equal(rampFeet(30), 30);
});

test('contrast matches the published examples', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.equal(contrast('#767676', '#ffffff').toFixed(2), '4.54');
  assert.equal(contrast('#123728', '#ffffff'), contrast('#ffffff', '#123728'));
});

test('sound or light alone misses someone, and both together miss nobody', () => {
  const missed = (signals) => PEOPLE.filter((person) => !reached(person, signals)).length;
  assert.ok(missed(['sound']) > 0 && missed(['light']) > 0);
  assert.equal(missed(['sound', 'light']), 0);
  assert.equal(missed([]), PEOPLE.length);
});

test('a door narrower than the chair has no room to spare', () => {
  assert.ok(spareEachSide(24) < 0);
  assert.equal(spareEachSide(32), 3);
});

test('each design question has one right answer and explains every choice', () => {
  TOPICS.forEach(({ choices }) => {
    assert.equal(choices.filter(({ right }) => right).length, 1);
    choices.forEach(({ why }) => assert.ok(why.length > 10));
  });
});

test('the review only lists finished lessons, and every lesson has an idea to keep', () => {
  assert.equal(new Set(EVERY_LESSON.map(({ id }) => id)).size, EVERY_LESSON.length);
  EVERY_LESSON.forEach(({ idea }) => assert.ok(idea));
  assert.deepEqual(lessonsDone(new Set(['doors', 'nonsense'])).map(({ id }) => id), ['doors']);
});
