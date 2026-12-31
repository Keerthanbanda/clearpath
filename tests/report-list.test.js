// Finding and sorting saved reports, the Educational notes, and lost graphics.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { createElement: () => ({ setAttribute() {}, append() {} }) };
const { arrangeReports } = await import('../src/report-list.js');
const { MINIATURE_FEATURES, featuresOf, oneOfEach } = await import('../src/model-features.js');
const { STYLES, everyStyle } = await import('../src/view-styles.js');
const { recoverGraphics } = await import('../src/gl-recovery.js');
const { buildSchool } = await import('../src/blueprint.js');
const { TEMPLATES } = await import('../src/templates.js');

const report = (id, createdAt, seconds, name) => ({ id, createdAt, name, exits: { open: { seconds } } });
const PROJECTS = [
  { id: 'p1', name: 'Pine', reports: [report('a', 3, 90), report('b', 1, 70, 'Before the new door')] },
  { id: 'p2', name: 'Cedar', reports: [report('c', 2, 80)] },
];
const idsOf = (options) => arrangeReports(PROJECTS, options).map(({ id }) => id);

test('reports from every building can be sorted three ways', () => {
  assert.deepEqual(idsOf(), ['a', 'c', 'b']);
  assert.deepEqual(idsOf({ order: 'building' }), ['c', 'a', 'b']);
  assert.deepEqual(idsOf({ order: 'quickest' }), ['b', 'c', 'a']);
});

test('reports can be found by name or building, or limited to one building', () => {
  assert.deepEqual(idsOf({ text: 'NEW DOOR' }), ['b']);
  assert.deepEqual(idsOf({ text: 'cedar' }), ['c']);
  assert.deepEqual(idsOf({ building: 'p1' }), ['a', 'b']);
  assert.deepEqual(idsOf({ text: 'zebra' }), []);
});

test('every building has an idea to teach, and never the same one twice', () => {
  const buildings = [MINIATURE_FEATURES, ...TEMPLATES.map((t) => featuresOf(buildSchool(t.create().blueprint).school))];
  buildings.forEach((features) => {
    features.forEach(({ idea }) => assert.ok(idea.term && idea.meaning));
    const terms = oneOfEach(features).map(({ idea }) => idea.term);
    assert.ok(terms.length >= 3);
    assert.equal(new Set(terms).size, terms.length);
  });
});

test('only the Model Explorer offers the Educational style', () => {
  assert.ok(STYLES.learn);
  assert.ok(!everyStyle.some(([id]) => id === 'learn'));
});

test('a lost 3D view is rebuilt and the page is told to draw again', async () => {
  const canvas = Object.assign(new EventTarget(), { parentElement: null });
  globalThis.window = new EventTarget();
  const seen = [];
  window.addEventListener('clearpath-settings', () => seen.push('draw'));
  recoverGraphics(canvas, () => seen.push('rebuild'));
  const lost = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(lost);
  assert.ok(lost.defaultPrevented);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await new Promise(setImmediate);
  assert.deepEqual(seen, ['rebuild', 'draw']);
});
