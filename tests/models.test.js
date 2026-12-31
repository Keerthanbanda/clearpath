// The 3D models: materials, furniture, planting, layers, and the pictures that stand in for live 3D.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import './fixtures/browser.js';
import { buildSchool } from '../src/blueprint.js';
import { CAMPUS_VIEWS, linkTo, pictureOf } from '../src/campus-views.js';
import { findFurniture, findLandscape, kindOfRoom } from '../src/furnish.js';
import { dustAt } from '../src/fx-dust.js';
import { COLORS, KINDS, PAINT, splitKind, withKind } from '../src/materials.js';
import { BUILD_STEPS, fadeBetween, nameOf, nearest, poseOf, sharesOf, stepsAround } from '../src/picture-sets.js';
import { findPartitions, findRoof, findSolidWalls } from '../src/model3d.js';
import { LAYERS, lookWithLayers, usualLayers } from '../src/model-layers.js';
import { fileNameOf } from '../src/model-picture.js';
import { noteModel, recentModels } from '../src/recent-models.js';
import { TEMPLATES } from '../src/templates.js';
import { STATUS, statusOf } from '../src/view-status.js';
import { STYLES } from '../src/view-styles.js';

const PLAIN = { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 };
const DAY = { sky: 1 };
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, message ?? `${a} should be ${b}`);
const buildings = TEMPLATES.map(({ name, create }) => ({ name, school: buildSchool(create().blueprint).school }));
const cellsOf = ({ x, y, w, h }) => Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`);

test('a material travels with its color and comes back unchanged', () => {
  Object.keys(COLORS).forEach((name) => {
    const { kind, color } = splitKind(withKind(PAINT[name], name));
    color.forEach((value, i) => near(value, PAINT[name][i], name));
    assert.ok(Object.values(KINDS).includes(kind));
  });
  assert.equal(splitKind(withKind(PAINT.wood, 'wood')).kind, KINDS.wood);
  assert.equal(splitKind(withKind(PAINT.wall, 'wall')).kind, KINDS.plaster);
});

test('furniture stays inside its room in every sample building', () => {
  buildings.forEach(({ name, school }) => {
    const furniture = findFurniture(school);
    assert.ok(furniture.length > 10, name);
    furniture.forEach((piece) => {
      const [x, y, w, h] = piece.leafy ? [piece.x - 0.4, piece.y - 0.4, 0.8, 0.8] : [piece.x, piece.y, piece.w, piece.h];
      assert.ok(school.rooms.some((r) => x >= r.x && y >= r.y && x + w <= r.x + r.w && y + h <= r.y + r.h), `${name}: ${piece.paint} at ${x}, ${y}`);
    });
  });
});

test('rooms are furnished by what they are called', () => {
  assert.equal(kindOfRoom({ name: 'Gym', w: 30, h: 30 }), 'gym');
  assert.equal(kindOfRoom({ name: 'Library', w: 12, h: 12 }), 'library');
  assert.equal(kindOfRoom({ name: 'Room 104', w: 12, h: 12 }), 'classroom');
});

test('no plant stands in front of an exit', () => {
  buildings.forEach(({ name, school }) => findLandscape(school).green.forEach(({ x, y }) => school.exits.forEach((exit) => {
    const away = Math.hypot(exit.x + exit.w / 2 - x, exit.y + exit.h / 2 - y);
    assert.ok(away > Math.max(exit.w, exit.h) / 2 + 5, `${name}: a plant is ${away.toFixed(1)} cells from an exit`);
  })));
});

test('glass and solid walls together are exactly the walls of the plan', () => {
  buildings.forEach(({ name, school }) => {
    const glass = findPartitions(school);
    const drawn = [...glass, ...findSolidWalls(school, glass)].flatMap(cellsOf);
    const all = findSolidWalls(school, []).flatMap(cellsOf);
    assert.ok(glass.length > 0, name);
    assert.equal(new Set(drawn).size, drawn.length, `${name}: a wall is drawn twice`);
    assert.deepEqual([...drawn].sort(), [...all].sort(), name);
  });
});

test('the roof covers every room, with skylights over the hallways only', () => {
  buildings.forEach(({ name, school }) => {
    const { roof, skylights } = findRoof(school);
    const covered = new Set(roof.flatMap(cellsOf));
    school.rooms.flatMap(cellsOf).forEach((cell) => assert.ok(covered.has(cell), name));
    skylights.forEach(({ x, y, w, h }) => assert.ok(school.hallways.some((hall) => x >= hall.x - 0.01 && y >= hall.y - 0.01 && x + w <= hall.x + hall.w + 0.01 && y + h <= hall.y + hall.h + 0.01), name));
  });
});

test('every layer explains itself, and only two of them change the look', () => {
  LAYERS.forEach(({ id, name, about }) => assert.ok(id && name && about.length > 15));
  assert.equal(usualLayers().roof, 0);
  assert.equal(usualLayers({ roof: 1 }).roof, 1);
  assert.equal(usualLayers().roof, 0, 'the usual layers are never changed');
  assert.deepEqual(lookWithLayers(PLAIN, usualLayers()), PLAIN);
  assert.equal(lookWithLayers(PLAIN, { ...usualLayers(), materials: 0 }).clay, 1);
  assert.equal(lookWithLayers(PLAIN, { ...usualLayers(), wireframe: 1 }).lines, 1);
});

test('the shares of the pictures being mixed always add up to one', () => {
  const total = (shares) => shares.reduce((sum, [, share]) => sum + share, 0);
  [PLAIN, { ...PLAIN, clay: 0.4 }, { ...PLAIN, clay: 0.8, cut: 0.7 }].forEach((look) =>
    [1, 0.6, 0.3].forEach((sky) => [0.2, 0.9, 1.3].forEach((tilt) => near(total(sharesOf(look, { sky }, tilt)), 1))));
  assert.deepEqual(sharesOf(PLAIN, DAY), [['studio', 1]]);
});

test('building steps melt into each other, even when some pictures are missing', () => {
  for (let at = 0; at <= 1; at += 0.01) {
    const steps = stepsAround(at);
    assert.ok(steps.length >= 1 && steps.length <= 2);
    assert.ok(Math.abs(steps.reduce((sum, { share }) => sum + share, 0) - 1) < 0.02);
  }
  assert.equal(stepsAround(1).at(-1).i, BUILD_STEPS - 1);
  assert.deepEqual(stepsAround(0.5, () => false), []);
  assert.equal(stepsAround(1, (name) => name === nameOf('build', 3))[0].i, 3);
});

test('the nearest picture is found all the way around', () => {
  assert.equal(nearest('studio', poseOf('studio', 0).turn).i, 0);
  assert.equal(nearest('studio', poseOf('studio', 0).turn + Math.PI * 4).i, 0);
  assert.ok(nearest('studio', 2.2).far < 0.05);
});

test('a crossfade starts at the old picture and ends at the new one', () => {
  const [old, now] = [[{ name: 'a', share: 1 }], [{ name: 'b', share: 1 }]];
  assert.deepEqual(fadeBetween(old, now, 0).map(({ share }) => share), [1, 0]);
  assert.deepEqual(fadeBetween(old, now, 1), now);
  near(fadeBetween(old, now, 0.3).reduce((sum, { share }) => sum + share, 0), 1);
});

test('pictures are never called live 3D', () => {
  assert.equal(statusOf(null), 'still');
  assert.equal(statusOf({ view: { isPictures: true, why: 'slow' } }), 'slow');
  assert.equal(statusOf({ view: {} }), 'live');
  Object.entries(STATUS).filter(([id]) => id !== 'live').forEach(([, { name, text, button }]) => {
    assert.match(name, /picture/i);
    assert.match(text, /picture/);
    assert.ok(button, 'there is a way to try again');
  });
});

test('an exported picture gets a safe file name', () => {
  assert.equal(fileNameOf('ClearPath campus Studio'), 'clearpath-campus-studio.png');
  assert.equal(fileNameOf('../../My: school?'), 'clearpath-my-school.png');
  assert.equal(fileNameOf('???'), 'clearpath-model.png');
});

test('recently viewed models are kept newest first, once each', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g'].forEach((id) => noteModel(id, storage));
  assert.deepEqual(recentModels(storage), ['g', 'f', 'e', 'd', 'c', 'a']);
  data.set('clearpath-recent', '{"broken":');
  assert.deepEqual(recentModels(storage), []);
  data.set('clearpath-recent', '[1, "a", null]');
  assert.deepEqual(recentModels(storage), ['a']);
});

test('dust in the Reveal depends only on how far the school is built, so it plays backwards too', () => {
  const steps = Array.from({ length: 21 }, (_, i) => i / 20);
  const down = steps.map(dustAt);
  const up = steps.toReversed().map(dustAt).toReversed();
  assert.deepEqual(down, up);
  assert.ok(dustAt(0.45).length > 5, 'some gold dust while the walls rise');
  assert.ok(dustAt(0.8).some(({ leaf }) => leaf), 'some leaves when the trees arrive');
  for (const quiet of [0, 0.3, 1]) assert.equal(dustAt(quiet).length, 0, `nothing in the air at ${quiet}`);
});

test('each view of the featured school has a picture and opens the same style in the Explorer', () => {
  for (const view of Object.keys(CAMPUS_VIEWS)) {
    assert.ok(existsSync(new URL(`../${pictureOf(view)}`, import.meta.url)), `${view} has a picture`);
    assert.ok(STYLES[view], `the Explorer knows ${view}`);
    assert.match(linkTo(view), /#miniature$/);
  }
});

test('without a graphics card, the ground is painted from the bottom up', async () => {
  globalThis.Path2D ??= class {}; // only browsers have it, and nothing is drawn here
  const { SoftRenderer3D } = await import('../src/renderer3d-soft.js');
  const [ground, plinth, lawn] = [-1.6, -3.6, -0.05].map((up) => [0, up, 0, 10, up === -0.05 ? 0.05 : 1.5, 10, 0.5, 0.5, 0.5]);
  const drawing = Object.assign(Object.create(SoftRenderer3D.prototype), { itemsAreNew: true });
  const none = [];
  const { under } = drawing.readBuilding({ base: [...lawn, ...ground, ...plinth], shell: none, panes: none, plants: none, roof: none, skin: none, skinSides: none });
  assert.deepEqual(under.map(({ y }) => y), [-3.6, -1.6, -0.05], 'the dark base must not cover the ground above it');
});
