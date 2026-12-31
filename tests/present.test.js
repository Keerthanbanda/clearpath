import assert from 'node:assert/strict';
import test from 'node:test';
import { LENGTH, PARTS, advance, partAt, startOf, stepFrom } from '../src/present-timeline.js';

test('the presentation has seven parts and lasts 90 seconds', () => {
  assert.equal(PARTS.length, 7);
  assert.equal(LENGTH, 90);
});

test('each part starts where the one before it ends', () => {
  PARTS.forEach((_, i) => {
    assert.equal(partAt(startOf(i)).index, i);
    if (i > 0) assert.equal(partAt(startOf(i) - 0.01).index, i - 1);
  });
});

test('times outside the presentation stay on the first or last part', () => {
  assert.equal(partAt(-5).index, 0);
  assert.deepEqual([partAt(500).index, partAt(500).share], [6, 1]);
});

test('back returns to the start of a part first, then to the one before', () => {
  assert.equal(stepFrom(startOf(3) + 8, -1), startOf(3));
  assert.equal(stepFrom(startOf(3) + 1, -1), startOf(2));
  assert.equal(stepFrom(0, -1), 0);
});

test('forward stops at the last part', () => {
  assert.equal(stepFrom(5, 1), startOf(1));
  assert.equal(stepFrom(LENGTH, 1), startOf(6));
});

test('at your own pace, the clock waits at the end of each part', () => {
  const waiting = advance(startOf(2) + 1, 60, true);
  assert.equal(partAt(waiting).index, 2);
  assert.ok(partAt(waiting).share > 0.99);
  assert.equal(partAt(stepFrom(waiting, 1)).index, 3);
  assert.equal(partAt(advance(startOf(6), 60, true)).index, 6);
  assert.equal(advance(startOf(2) + 1, 60), startOf(2) + 61, 'the timed version goes on by itself');
});
