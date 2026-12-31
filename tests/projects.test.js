import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchool } from '../src/blueprint.js';
import { findFacade, findWalls } from '../src/model3d.js';
import { LONGEST_NOTES, Projects, planOf, schoolOf } from '../src/projects.js';
import { createSampleSchool } from '../src/school.js';
import { Simulation } from '../src/simulation.js';
import { TEMPLATES } from '../src/templates.js';

function fakeStorage(start = {}) {
  const data = new Map(Object.entries(start));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}
const setUp = (start) => {
  let time = 1000;
  return new Projects(fakeStorage(start), () => (time += 1));
};

test('every template builds without problems, and everyone gets out', () => {
  for (const template of TEMPLATES) {
    const { school, problems } = buildSchool(template.create().blueprint);
    assert.deepEqual(problems, [], template.id);
    const result = new Simulation({ school, wheelchairCount: 4 }).runToEnd().result();
    assert.equal(result.stranded, 0, template.id);
    assert.equal(result.timedOut, false, template.id);
  }
});

test('the editable school evacuates exactly like the original one', () => {
  const { school } = buildSchool(TEMPLATES[0].create().blueprint);
  const seconds = (s) => new Simulation({ school: s, wheelchairCount: 4 }).runToEnd().result().seconds;
  assert.equal(seconds(school), seconds(createSampleSchool()));
});

test('a new visitor starts with the sample school', () => {
  const projects = setUp();
  assert.equal(projects.current.template, 'school');
  assert.equal(projects.all.length, 1);
});

test('projects can be created, renamed, duplicated and deleted', () => {
  const projects = setUp();
  const first = projects.openTemplate('learning-center');
  projects.rename(first.id, '  Practice hall ');
  const copy = projects.duplicate(first.id);
  assert.equal(copy.name, 'Practice hall copy');
  assert.equal(projects.current.id, copy.id);
  projects.remove(copy.id);
  assert.equal(projects.current.id, first.id);
  assert.equal(projects.get(copy.id), null);
});

test('opening a template twice reuses the same project', () => {
  const projects = setUp();
  assert.equal(projects.openTemplate('school').id, projects.openTemplate('school').id);
});

test('changing the map clears the old plan', () => {
  const projects = setUp();
  const project = projects.openTemplate('learning-center');
  const school = schoolOf(project);
  const plan = Object.fromEntries(school.rooms.map((room) => [room.name, school.exits[0].id]));
  projects.update(project.id, { plan });
  assert.deepEqual(planOf(projects.get(project.id), school), plan);
  projects.saveMap(project.id, project.blueprint);
  assert.equal(planOf(projects.get(project.id), school), null);
});

test('damaged saved data is ignored', () => {
  assert.equal(setUp({ 'clearpath-projects': '{oops' }).all.length, 0);
  assert.equal(setUp({ 'clearpath-projects': '{"projects":[{"id":"x"},null]}' }).all.length, 0);
});

test('a full browser storage reports failure instead of crashing', () => {
  const storage = { ...fakeStorage(), setItem: () => { throw new Error('full'); } };
  const projects = new Projects(storage);
  projects.create({ name: 'A', ...TEMPLATES[1].create() });
  assert.equal(projects.saved, false);
});

test('a saved report can be named, and a blank name goes back to the date', () => {
  const projects = setUp();
  const { id } = projects.create({ name: 'A', ...TEMPLATES[0].create() });
  projects.addReport(id, { number: 1 });
  const [report] = projects.get(id).reports;
  projects.renameReport(id, report.id, '  Before the new door  ');
  assert.equal(projects.get(id).reports[0].name, 'Before the new door');
  projects.renameReport(id, report.id, '   ');
  assert.equal(projects.get(id).reports[0].name, '');
});

test('only the newest reports are kept', () => {
  const projects = setUp();
  const { id } = projects.openTemplate('school');
  for (let i = 0; i < 20; i++) projects.addReport(id, { number: i });
  assert.equal(projects.get(id).reports.length, 12);
  assert.equal(projects.get(id).reports[0].number, 19);
});

test('the 3D model has walls and an outside facade', () => {
  const school = createSampleSchool();
  assert.ok(findWalls(school).length > 20);
  const { strips } = findFacade(school);
  assert.ok(strips.some((s) => s.dy === -1) && strips.some((s) => s.dx === 1));
});

test('an earlier map can be brought back, and that can be undone', () => {
  let time = 1000;
  const projects = new Projects(fakeStorage(), () => { time += 1; return time; });
  const { id, blueprint } = projects.openTemplate('school');
  const smaller = { ...blueprint, exits: blueprint.exits.slice(1) };
  projects.keepVersion(id);
  projects.saveMap(id, smaller);

  const [before] = projects.versionsOf(id);
  assert.ok(projects.restoreVersion(id, before.id));

  assert.deepEqual(projects.get(id).blueprint, blueprint);
  assert.deepEqual(projects.versionsOf(id)[0].blueprint, smaller);
});

test('the same map is only kept once, and only the newest 8 versions stay', () => {
  let time = 1000;
  const projects = new Projects(fakeStorage(), () => { time += 1; return time; });
  const { id, blueprint } = projects.openTemplate('school');
  projects.keepVersion(id);
  projects.keepVersion(id);
  assert.equal(projects.versionsOf(id).length, 1);

  for (let i = 1; i <= 12; i++) {
    projects.saveMap(id, { ...blueprint, metersPerPixel: i });
    projects.keepVersion(id);
  }
  assert.equal(projects.versionsOf(id).length, 8);
  assert.equal(projects.versionsOf(id)[0].blueprint.metersPerPixel, 12);
});

test('damaged versions and versions of a missing model are ignored', () => {
  const projects = new Projects(fakeStorage());
  const { id } = projects.openTemplate('school');
  projects.update(id, { versions: [null, { id: 'v-1' }, 'text'] });
  assert.deepEqual(projects.versionsOf(id), []);
  assert.deepEqual(projects.versionsOf('nothing'), []);
  assert.equal(projects.restoreVersion(id, 'v-1'), false);
});

test('a favorite or a note doesn’t count as changing the project', () => {
  const projects = setUp();
  const { id, updatedAt } = projects.openTemplate('school');
  assert.equal(projects.setFavorite(id, true), true);
  projects.setNotes(id, `Try a ramp. ${'x'.repeat(9000)}`);
  const saved = projects.get(id);
  assert.equal(saved.favorite, true);
  assert.equal(saved.notes.length, LONGEST_NOTES);
  assert.equal(saved.updatedAt, updatedAt);
  assert.equal(projects.get(projects.duplicate(id).id).notes, saved.notes);
});
