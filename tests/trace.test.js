import test from 'node:test';
import assert from 'node:assert/strict';
import { blueprintFromReading, buildSchool } from '../src/blueprint.js';
import { evenLight, findTilt } from '../src/clean-picture.js';
import { describePlan } from '../src/describe.js';
import { tracePlan } from '../src/trace.js';
import { drawPixels, makePlan, score } from './fixtures/plans.js';

const word = (text, x, y, confidence = 95) =>
  ({ text, confidence, x0: x - 20, x1: x + 20, y0: y - 8, y1: y + 8 });

test('finds nearly every room, door and exit in 20 random plans', () => {
  const totals = { rooms: [0, 0, 0], doors: [0, 0, 0], exits: [0, 0, 0] };
  for (let seed = 1; seed <= 20; seed++) {
    const plan = makePlan(seed);
    const result = score(plan, describePlan(tracePlan(drawPixels(plan)), []));
    for (const [part, counts] of Object.entries(totals)) {
      counts[0] += result[part].right;
      counts[1] += result[part].real;
      counts[2] += result[part].extra;
    }
  }
  for (const [part, [right, real, extra]] of Object.entries(totals)) {
    assert.ok(right / real >= 0.95, `${part}: ${right} of ${real}`);
    assert.ok(extra / real <= 0.1, `${part}: ${extra} extra`);
  }
});

test('words become room names, kinds, scale and step-free exits', () => {
  const plan = makePlan(3);
  const room = plan.spaces.find((s) => s.kind !== 'hallway');
  const at = [(room.left + room.right) / 2, (room.top + room.bottom) / 2];
  const west = plan.exits.find((e) => e.x === plan.spaces[0].left);
  const trace = tracePlan(drawPixels(plan));
  const reading = describePlan(trace, [
    word('Library', ...at), word('smudge', at[0], at[1] + 30, 10),
    word('EXIT', ...west.label), word('ramp', west.label[0], west.label[1] + 18),
  ]);
  assert.equal(reading.spaces.find((s) => s.name === 'Library')?.kind, 'shared');
  const exit = reading.exits.find((e) => Math.abs(e.x - west.x) < 10);
  assert.equal(exit.step_free, 'yes');
  assert.equal(reading.width_source, 'estimate');
  const { school } = buildSchool(blueprintFromReading(reading, plan));
  assert.ok(school.rooms.length > 3);
});

test('a page frame around the plan is ignored', () => {
  const plan = makePlan(3);
  const count = (frame) => describePlan(
    tracePlan(drawPixels({ ...plan, style: { ...plan.style, frame } })), []).spaces.length;
  assert.equal(count(true), count(false));
});

test('a blank picture is not a floor plan', () => {
  const blank = { width: 300, height: 300, data: new Uint8ClampedArray(360000).fill(255) };
  assert.equal(describePlan(tracePlan(blank), []).is_floor_plan, false);
});

// Change every pixel's position or brightness, as a bad photo would.
function distort({ data, width, height }, { degrees = 0, shadow = 0 }) {
  const result = new Uint8ClampedArray(data.length).fill(255);
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [dx, dy] = [x - width / 2, y - height / 2];
      const sx = Math.round(dx * cos + dy * sin + width / 2);
      const sy = Math.round(dy * cos - dx * sin + height / 2);
      const inside = sx >= 0 && sy >= 0 && sx < width && sy < height;
      const light = 1 - shadow * (x / width);
      for (let c = 0; c < 3; c++) {
        result[(y * width + x) * 4 + c] = (inside ? data[(sy * width + sx) * 4 + c] : 255) * light;
      }
    }
  }
  return { data: result, width, height };
}

test('measures how far a picture is tilted', () => {
  for (const degrees of [-4, 0, 1.5, 5]) {
    const tilt = findTilt(distort(drawPixels(makePlan(5)), { degrees }));
    assert.ok(Math.abs(tilt - degrees) <= 0.15, `${degrees} measured as ${tilt}`);
  }
});

test('a dark shadow does not hide the walls', () => {
  const plan = makePlan(5);
  const photo = distort(drawPixels(plan), { shadow: 0.6 });
  const { rooms } = score(plan, describePlan(tracePlan(evenLight(photo)), []));
  assert.equal(rooms.right, rooms.real);
});

test('keeps a real word beside a door but drops letters misread from its swing', () => {
  const trace = tracePlan(drawPixels(makePlan(5)));
  const door = trace.openings.find((o) => !o.sides.includes(trace.outside));
  const near = (text) => ({
    text, confidence: 90, x0: door.x - 8, x1: door.x + 8, y0: door.y - 4 + door.size / 2, y1: door.y + 4 + door.size / 2,
  });
  const names = (text) => describePlan(trace, [near(text)]).spaces.map((s) => s.name).join();
  assert.match(names('Library'), /Library/);
  assert.doesNotMatch(names('MN'), /MN/);
});
