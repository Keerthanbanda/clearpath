import assert from 'node:assert/strict';
import test from 'node:test';
import { removeSaved } from '../src/saved-data.js';

function fakeStorage(entries) {
  const map = new Map(Object.entries(entries));
  return { get length() { return map.size; }, key: (i) => [...map.keys()][i], removeItem: (key) => map.delete(key), map };
}

test('removing saved work takes every ClearPath entry and nothing else', () => {
  const local = fakeStorage({ 'clearpath-projects': '{}', other: '1', 'clearpath-lessons': '[]', 'clearpath-effects': '{}' });
  const session = fakeStorage({ 'clearpath-demo': '{}' });
  assert.equal(removeSaved([local, session]), 4);
  assert.deepEqual([...local.map.keys()], ['other']);
  assert.equal(session.map.size, 0);
});

test('removing twice is harmless', () => {
  assert.equal(removeSaved([fakeStorage({})]), 0);
});
