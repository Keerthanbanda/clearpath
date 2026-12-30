import test from 'node:test';
import assert from 'node:assert/strict';
import { curvePath } from '../src/curve.js';

test('the chart starts at the bottom left and ends at the top right when everyone is safe', () => {
  const points = [{ seconds: 0, safe: 0 }, { seconds: 30, safe: 50 }, { seconds: 60, safe: 100 }];
  assert.equal(curvePath(points, 60, 100), 'M0.0 100.0L300.0 50.0L600.0 0.0');
});

test('an empty run draws nothing', () => {
  assert.equal(curvePath([], 60, 100), '');
});
