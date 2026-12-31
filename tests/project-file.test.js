// Projects saved as files come back the same, and files from anywhere are checked first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LARGEST_FILE, fileNameFor, fromFile, toFile } from '../src/project-file.js';
import { TEMPLATES } from '../src/templates.js';

const project = { id: 'p-1', name: 'Riverbend hall', notes: 'Try a ramp.', reports: [{ id: 'r-1' }], ...TEMPLATES[0].create() };

test('a project comes back from its file with the same name, map and notes', () => {
  const [back] = fromFile(toFile([project]));
  assert.equal(back.name, project.name);
  assert.equal(back.notes, project.notes);
  assert.deepEqual(back.blueprint, JSON.parse(JSON.stringify(project.blueprint)));
  assert.deepEqual(back.size, project.size);
  assert.equal(back.id, undefined, 'it becomes a new project instead of replacing one');
  assert.equal(back.reports, undefined);
});

test('files that aren’t projects are refused with a reason', () => {
  const bad = (projects, more = {}) => JSON.stringify({ app: 'ClearPath', version: 1, projects, ...more });
  assert.throws(() => fromFile('hello'), /isn’t a ClearPath/);
  assert.throws(() => fromFile('null'), /isn’t a ClearPath/);
  assert.throws(() => fromFile(bad([], { app: 'Other' })), /isn’t a ClearPath/);
  assert.throws(() => fromFile(bad([project], { version: 9 })), /newer/);
  assert.throws(() => fromFile(bad([null, { name: 'x' }])), /no usable/);
  assert.throws(() => fromFile(bad([{ ...project, blueprint: { ...project.blueprint, metersPerPixel: 0 } }])), /no usable/);
  assert.throws(() => fromFile(bad([{ ...project, blueprint: { ...project.blueprint, doors: [null], exits: [7] } }])), /no usable/);
  assert.throws(() => fromFile(' '.repeat(LARGEST_FILE + 1)), /too big/);
});

test('file names only use safe letters', () => {
  assert.equal(fileNameFor('Riverbend / Hall #2'), 'riverbend-hall-2.clearpath.json');
  assert.equal(fileNameFor('../..'), 'project.clearpath.json');
});
