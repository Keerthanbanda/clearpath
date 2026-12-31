// The graphics report never calls pictures live, and always says whose limit it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { explain, reportRows } from '../src/graphics-words.js';

const browser = { known: true, works: true, older: true, reason: '', card: 'Test card', texture: 8192, smoothing: 4 };
const report = (changes = {}) => ({
  kind: 'card', browser, practice: { card: true, milliseconds: 8.24 }, quality: 'high', automatic: true, still: false, ...changes,
  campus: { live: true, why: null, milliseconds: 6, problem: null, pictures: 60, ...changes.campus },
});
const shown = (one) => Object.fromEntries(reportRows(one));
const pictures = (why, changes = {}) => report({ ...changes, campus: { live: false, why, milliseconds: null, pictures: null } });

test('live 3D is only reported when the campus is really being drawn live', () => {
  assert.equal(shown(report())['ClearPath campus'], 'Live 3D');
  assert.equal(shown(report())['One picture of a practice building'], '8.2 ms');
  ['none', 'slow', 'failed', 'chosen'].forEach((why) => {
    assert.match(shown(pictures(why))['ClearPath campus'], /pictures/i);
    assert.match(explain(pictures(why)).title, /preview pictures/);
    assert.ok(explain(pictures(why)).cause);
  });
  assert.equal(shown(pictures('still'))['ClearPath campus'], 'Couldn’t be shown');
});

test('the report tells browser, hardware and ClearPath problems apart', () => {
  const missing = { ...browser, works: false };
  assert.equal(explain(pictures('none', { browser: { ...missing, known: false } })).cause, 'Browser');
  assert.equal(explain(pictures('none', { browser: { ...missing, reason: 'disabled by policy' } })).cause, 'Browser setting');
  assert.match(explain(pictures('none', { browser: missing })).cause, /hardware/);
  assert.equal(explain(pictures('slow')).cause, 'Graphics hardware');
  assert.equal(explain(pictures('failed')).cause, 'ClearPath');
  assert.equal(explain(pictures('chosen')).cause, 'Your choice');
});

test('what wasn’t measured is never given a number, and errors are shown in full', () => {
  const rows = shown(report({ still: true, campus: { pictures: null, milliseconds: Infinity, problem: 'Shader stopped' } }));
  assert.match(rows['Pictures a second while turning'], /Not measured/);
  assert.match(rows['One small picture of the campus'], /Gave up/);
  assert.equal(rows.Messages, 'Shader stopped');
});
