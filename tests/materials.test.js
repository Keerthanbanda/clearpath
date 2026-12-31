// The Material Studio and the exploded view's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { buildSchool } from '../src/blueprint.js';
import { schoolLevels } from '../src/level-lines.js';
import { APART } from '../src/model-layers.js';
import { MATERIALS, ORIGINAL, blendFinish, campusFinish, materialById, schoolFinish } from '../src/model-materials.js';
import { PAINT } from '../src/materials.js';
import { TEMPLATES, templatePicture } from '../src/templates.js';

const CLAIMS = /fire|strong|strength|safe|code|rated|resist|certif|structur|load|proof/i;

test('every material has a name and two short notes that claim nothing about strength, fire or codes', () => {
  assert.equal(new Set(MATERIALS.map(({ id }) => id)).size, 5);
  MATERIALS.forEach(({ name, about, look }) => {
    assert.ok(name && about && look);
    assert.doesNotMatch(`${name} ${about} ${look}`, CLAIMS);
  });
  assert.equal(materialById('something else'), ORIGINAL);
});

test('a material blends in little by little and ends exactly on its own look', () => {
  const [from, to] = [campusFinish(ORIGINAL), campusFinish(materialById('timber'))];
  const half = blendFinish(from, to, 0.5);
  assert.equal(half.boards, 0.5);
  assert.equal(from.boards, 0); // the first look is untouched
  let finish = from;
  let steps = 0;
  while (finish !== to && steps < 100) { finish = blendFinish(finish, to, 0.3); steps += 1; }
  assert.equal(finish, to);
  assert.ok(steps < 30);
});

test('limestone is the building as it was designed, and the others only repaint walls', () => {
  assert.deepEqual(schoolFinish(ORIGINAL).paint, PAINT);
  MATERIALS.slice(1).forEach((material) => {
    const { paint } = schoolFinish(material);
    const changed = Object.keys(PAINT).filter((name) => paint[name] !== PAINT[name]);
    assert.ok(changed.length > 0 && changed.every((name) => ['wall', 'facade'].includes(name)), material.name);
  });
});

test('the exploded view has a line and a name for each layer, from the top down', () => {
  const [plain, roofed] = [false, true].map((roof) => schoolLevels({ width: 10, height: 8 }, { roof }));
  assert.deepEqual(plain.names.map(([name]) => name), ['Walls', 'Floor', 'Ground']);
  assert.equal(roofed.names[0][0], 'Roof');
  assert.equal(plain.lines.length, 8);
  assert.equal(roofed.lines.length, 12);
  assert.ok(plain.names[0][1][2] > APART.ground);
});

test('every building in the gallery has a finished picture in both sizes', async () => {
  for (const { id, create } of TEMPLATES) {
    assert.ok(buildSchool(create().blueprint).school, id);
    for (const small of [false, true]) await access(new URL(`../${templatePicture(id, { small })}`, import.meta.url));
  }
});
