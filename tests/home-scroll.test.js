import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearestExit } from '../src/walks.js';
import { CHAPTERS, LINES_READY, drawingToScroll, momentAt } from '../src/home-scroll.js';
import { mergeCells } from '../src/model3d.js';
import { BUILD_STEPS, SETS, nearest, sharesOf } from '../src/miniature-pictures.js';

const TALL = 700;
const HEIGHTS = { discover: 700, create: 1900, explore: 1900, access: 700, compare: 700, learn: 2100, begin: 875 };
let top = 0;
const marks = Object.fromEntries(CHAPTERS.map((name) => {
  const mark = { top, height: HEIGHTS[name] };
  top += mark.height;
  return [name, mark];
}));
const PLAIN = { paper: 0, clay: 0, clear: 0, explode: 0, lines: 0 };

test('each chapter is the active one when its section reaches the top', () => {
  CHAPTERS.forEach((name) => assert.equal(momentAt(marks[name].top, marks, TALL).chapter, name));
});

test('something is always on stage, all the way down the page', () => {
  for (let y = 0; y <= top - TALL; y += 7) {
    const moment = momentAt(y, marks, TALL);
    assert.ok(moment[moment.actor], `nothing to show at ${y}`);
    if (moment.zone) assert.ok(moment.zone.share >= 0 && moment.zone.share <= 1);
  }
});

test('the particles land exactly on the drawing the next chapter starts with', () => {
  const landing = momentAt(marks.create.top - TALL * 0.031, marks, TALL);
  const start = momentAt(marks.create.top, marks, TALL);
  assert.ok(landing.zone.share > 0.99);
  assert.deepEqual(landing.zone.to.school, start.school);
});

test('the practice school goes from a flat drawing to a standing building', () => {
  const start = momentAt(marks.create.top, marks, TALL).school;
  const end = momentAt(drawingToScroll(1, marks, TALL), marks, TALL).school;
  assert.deepEqual([start.build, start.flat], [LINES_READY, 1]);
  assert.deepEqual([end.build, end.flat], [1, 0]);
});

test('the slider and the scroll position agree', () => {
  [0, 0.3, 0.75, 1].forEach((share) => assert.ok(Math.abs(momentAt(drawingToScroll(share, marks, TALL), marks, TALL).drawing - share) < 1e-9));
});

test('the miniature rests while a solid section covers the whole stage', () => {
  assert.equal(momentAt(marks.compare.top, marks, TALL).covered, true);
  assert.equal(momentAt(marks.learn.top, marks, TALL).covered, false);
});

test('blended pictures always add up to one whole picture', () => {
  const total = (look, sky) => sharesOf({ ...PLAIN, ...look }, { sky }).reduce((sum, [, share]) => sum + share, 0);
  [[{}, 1], [{}, 0.5], [{ explode: 0.4 }, 0.3], [{ clay: 1 }, 0.3], [{ paper: 0.7, clay: 0.6 }, 1]]
    .forEach(([look, sky]) => assert.ok(Math.abs(total(look, sky) - 1) < 1e-9));
});

test('the nearest picture is found across a full turn, among those that have loaded', () => {
  assert.equal(nearest('studio', SETS.studio[3] + Math.PI * 2).i, 3);
  assert.equal(nearest('studio', SETS.studio[3], (name) => name === 'studio-05').i, 5);
  assert.equal(nearest('studio', 0, () => false), undefined);
  assert.ok(BUILD_STEPS > 1);
});

test('merged floor tiles cover every wanted cell exactly once', () => {
  const wanted = [1, 1, 0, 1, 1, 1, 0, 1, 1];
  const seen = new Array(9).fill(0);
  mergeCells(3, 3, (x, y) => wanted[y * 3 + x]).forEach(({ x, y, w, h }) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) seen[(y + dy) * 3 + x + dx] += 1;
  });
  assert.deepEqual(seen, wanted);
});

test('the nearest exit is the shortest walk, and none when there are no exits', () => {
  const exits = [{ id: 'a' }, { id: 'b' }];
  assert.equal(nearestExit(new Map([['a', 20], ['b', 12]]), exits).id, 'b');
  assert.equal(nearestExit(new Map(), []), null);
});
