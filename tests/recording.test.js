import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Recording } from '../src/recording.js';
import { createSampleSchool } from '../src/school.js';

const cellsOf = ({ simulation }) => simulation.students.map((s) => `${s.cell}:${s.status}`).join();
const playTo = (recording, seconds) => { while (recording.simulation.seconds < seconds - 0.1) recording.step(); };

test('going back to a moment shows exactly what happened then', () => {
  const recording = new Recording({ school: createSampleSchool(), seed: 3 });
  playTo(recording, 20);
  const before = cellsOf(recording);
  playTo(recording, 45);
  recording.seek(20);
  assert.equal(cellsOf(recording), before);
});

test('an exit that closed during the drill closes again on replay', () => {
  const school = createSampleSchool();
  const recording = new Recording({ school, seed: 3 });
  playTo(recording, 15);
  recording.setClosedExits([school.exits[0].id]);
  playTo(recording, 40);
  const before = cellsOf(recording);
  recording.seek(10);
  assert.equal(recording.closedExits.size, 0);
  recording.seek(40);
  assert.equal(recording.closedExits.has(school.exits[0].id), true);
  assert.equal(cellsOf(recording), before);
});

test('the length found by looking ahead matches the real end', () => {
  const recording = new Recording({ school: createSampleSchool(), seed: 3 });
  while (recording.findLength(50) === null);
  recording.seek(Infinity);
  assert.equal(recording.length, recording.simulation.seconds);
});
