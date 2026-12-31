import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTERS, REVEAL_STEPS, momentAt, revealToScroll, stepAt } from '../src/home-scroll.js';

const TALL = 800;
const HEIGHTS = { school: 800, reveal: 2240, learn: 850, everyone: 800, technology: 900, begin: 800 };
let top = 0;
const MARKS = Object.fromEntries(CHAPTERS.map((name) => {
  const mark = { top, height: HEIGHTS[name] };
  top += HEIGHTS[name];
  return [name, mark];
}));
const END = top - TALL;
const at = (y, options) => momentAt(y, MARKS, TALL, options);
const numbersIn = (value) => (typeof value === 'object' && value ? Object.values(value).flatMap(numbersIn) : [value]);

test('every scroll position gives a complete camera, on a computer and on a phone', () => {
  for (const phone of [false, true]) {
    for (let y = 0; y <= END; y += 20) {
      const { pose } = at(y, { phone });
      assert.ok(numbersIn(pose).every(Number.isFinite), `at ${y}`);
      assert.deepEqual(Object.keys(pose.look).sort(), ['clay', 'clear', 'cut', 'explode', 'lines', 'paper']);
      assert.equal(pose.frame.length, 2);
    }
  }
});

test('the page opens on the finished school', () => {
  const { chapter, pose, hold } = at(0);
  assert.equal(chapter, 'school');
  assert.equal(pose.build, 1);
  assert.equal(hold, 1);
});

test('the reveal only ever builds forward as you scroll down', () => {
  const { top: from, height } = MARKS.reveal;
  let last = 0;
  for (let y = from; y <= from + height - TALL; y += 10) {
    const { build } = at(y).pose;
    assert.ok(build >= last, `at ${y}`);
    last = build;
  }
  assert.equal(last, 1);
});

test('scrolling back shows exactly what was there before', () => {
  const down = [900, 1500, 2100].map((y) => at(y));
  const up = [2100, 1500, 900].map((y) => at(y)).reverse();
  assert.deepEqual(up, down);
});

test('the camera never jumps between neighboring positions before the drill section', () => {
  for (let y = 1; y < MARKS.learn.top; y += 1) {
    const [a, b] = [at(y - 1).pose, at(y).pose];
    assert.ok(Math.abs(a.tilt - b.tilt) < 0.01 && Math.abs(a.build - b.build) < 0.01, `at ${y}`);
  }
});

test('each step of the reveal is named, in order', () => {
  assert.deepEqual(REVEAL_STEPS.map((from) => stepAt(from)), [0, 1, 2, 3, 4, 5]);
  assert.equal(stepAt(1), 5);
});

test('the slider and the scroll position agree', () => {
  for (const share of [0, 0.25, 0.5, 1]) {
    assert.ok(Math.abs(at(revealToScroll(share, MARKS, TALL)).built - share) < 0.001);
  }
});

test('the model rests while solid sections cover it and returns in evening light', () => {
  assert.equal(at(MARKS.everyone.top).covered, true);
  const end = at(MARKS.begin.top);
  assert.equal(end.covered, false);
  assert.equal(end.dusk, 1);
  assert.equal(end.hold, 1);
});
