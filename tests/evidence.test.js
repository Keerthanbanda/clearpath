import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHECKS, runCheck } from '../src/evidence.js';
import { LESSONS } from '../src/lessons.js';
import { TEMPLATES } from '../src/templates.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the checks that need no browser pass, with real numbers', async () => {
  for (const id of ['drills', 'twice', 'steps']) {
    const outcome = await runCheck(CHECKS.find((check) => check.id === id));
    assert.ok(outcome.pass, `${id}: ${outcome.result}`);
    assert.match(outcome.result, /\d/);
    assert.ok(outcome.milliseconds > 0);
  }
});

test('a check that breaks or finds a problem never counts as passed', async () => {
  const broken = await runCheck({ run: () => { throw new Error('no'); } });
  assert.equal(broken.pass, false);
  const honest = await runCheck({ run: () => ({ pass: false, result: '1 of 2' }) });
  assert.deepEqual([honest.pass, honest.result], [false, '1 of 2']);
});

test('the number of tests in the README and the Technology Lab is the real one', () => {
  const written = readdirSync(new URL('.', import.meta.url)).filter((name) => name.endsWith('.test.js'))
    .reduce((sum, name) => sum + read(`./${name}`).match(/^test\(/gm).length, 0);
  const count = written + LESSONS.length + TEMPLATES.length; // these two lists get a test for each item
  assert.ok(read('../README.md').includes(`runs ${count} automatic tests`), `README should say ${count}`);
  assert.ok(read('../how-it-works.html').includes(`>${count} automatic tests<`), `how-it-works.html should say ${count}`);
});
