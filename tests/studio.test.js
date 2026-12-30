import assert from 'node:assert/strict';
import test from 'node:test';
import { Editor } from '../src/editor.js';
import { WHOLE, panBy, viewBoxOf, zoomAt } from '../src/editor-view.js';
import { assumptionsOf, observe } from '../src/observations.js';
import { STUDIO_STEPS, canVisit, guessesIn, neighbor } from '../src/studio-steps.js';

const PICTURE = { width: 1000, height: 500 };

test('zooming keeps the point under the pointer still', () => {
  const point = { x: 600, y: 200 };
  const view = zoomAt(WHOLE, PICTURE, 2, point);
  assert.equal(view.scale, 2);
  assert.equal((point.x - view.x) * view.scale, point.x);
  assert.equal(viewBoxOf(WHOLE, PICTURE), '0 0 1000 500');
});

test('the view never leaves the drawing', () => {
  assert.deepEqual(zoomAt(WHOLE, PICTURE, 0.1, { x: 0, y: 0 }), WHOLE);
  const zoomed = zoomAt(WHOLE, PICTURE, 2, { x: 0, y: 0 });
  assert.deepEqual(panBy(zoomed, PICTURE, 9999, 9999), { scale: 2, x: 500, y: 250 });
  assert.deepEqual(panBy(zoomed, PICTURE, -9999, -9999), { scale: 2, x: 0, y: 0 });
});

test('the first three studio steps happen in order and the rest are free', () => {
  assert.equal(STUDIO_STEPS.length, 8);
  assert.equal(canVisit('build', 'add'), false);
  assert.equal(canVisit('read', 'fix'), false);
  assert.equal(canVisit('build', 'check'), true);
});

test('a map drawn by hand skips the guesses step', () => {
  assert.equal(neighbor('fix', -1, true).id, 'check');
  assert.equal(neighbor('fix', -1, false), null);
  assert.equal(neighbor('build', 1, true), null);
});

test('only things marked by the reader count as guesses', () => {
  const map = { spaces: [{ id: 'a', check: 'Hard to read.' }, { id: 'b' }], doors: [], exits: [{ id: 'c', check: null }] };
  assert.deepEqual(guessesIn(map).map(({ id }) => id), ['a']);
});

test('undo and redo walk back and forth through the maps', () => {
  const editor = Object.create(Editor.prototype);
  Object.assign(editor, { history: [], undone: [], blueprint: 'one', render() {}, onChange() {}, select() {} });
  editor.commit('two');
  editor.commit('three');
  editor.undo();
  editor.undo();
  assert.equal(editor.blueprint, 'one');
  editor.redo();
  assert.equal(editor.blueprint, 'two');
  editor.commit('new');
  editor.redo();
  assert.equal(editor.blueprint, 'new', 'a new change clears redo');
});

const building = { exits: [{ id: 'w', name: 'West exit' }] };
const setup = (closedExits) => ({ closedExits });
const result = (seconds, more = {}) => ({ seconds, averageSeconds: seconds / 2, stepFreeSeconds: seconds, stranded: 0, ...more });

test('a comparison never turns a faster closed exit into advice', () => {
  const [note] = observe([setup([]), setup(['w'])], [result(100), result(90)], building);
  assert.match(note, /Setup B has fewer open exits and still empties sooner/);
  assert.match(note, /not advice/);
});

test('a comparison says when the difference is too small', () => {
  assert.match(observe([setup([]), setup([])], [result(100), result(101)], building)[0], /too close to call/);
});

test('a comparison reports people with no way out', () => {
  const notes = observe([setup([]), setup(['w'])], [result(100), result(120, { stranded: 1 })], building);
  assert.ok(notes.some((note) => /In setup B, 1 person had no way out/.test(note)));
});

test('the listed start times match the simulation', () => {
  assert.match(assumptionsOf()[1], /4 to 16 seconds/);
});
