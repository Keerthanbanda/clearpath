import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchool } from '../src/blueprint.js';
import { Simulation } from '../src/simulation.js';
import { BUILDING_TYPES, TEMPLATES } from '../src/templates.js';


test('every sample building has its own name, id and a known type', () => {
  assert.equal(new Set(TEMPLATES.map(({ id }) => id)).size, TEMPLATES.length);
  assert.equal(new Set(TEMPLATES.map(({ name }) => name)).size, TEMPLATES.length);
  TEMPLATES.forEach(({ name, type }) => assert.ok(BUILDING_TYPES.includes(type), name));
});

for (const template of TEMPLATES) {
  test(`everyone gets out of the ${template.name}`, () => {
    const { school, problems } = buildSchool(template.create().blueprint);
    assert.deepEqual(problems, []);
    const drill = new Simulation({ school });
    drill.runToEnd();
    assert.equal(drill.count('safe'), drill.students.length);
    assert.ok(drill.students.length > 0);
  });
}
