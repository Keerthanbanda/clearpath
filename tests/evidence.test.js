import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHECKS, runCheck } from '../src/evidence.js';
import { LESSONS } from '../src/lessons.js';
import { TEMPLATES } from '../src/templates.js';
import { AREAS, measuredRows, summaryOf, tally } from '../src/test-report.js';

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

const countTests = () => readdirSync(new URL('.', import.meta.url)).filter((name) => name.endsWith('.test.js'))
  .reduce((sum, name) => sum + read(`./${name}`).match(/^test\(/gm).length, 0) + LESSONS.length + TEMPLATES.length; // these two lists get a test for each item

test('the number of tests in the README is the real one', () => {
  assert.ok(read('../README.md').includes(`runs ${countTests()} quick tests`), `README should say ${countTests()}`);
});

test('the test report covers every test file, and its sentences come from its own numbers', () => {
  const report = JSON.parse(read('../test-report.json'));
  const files = ['', 'browser/'].flatMap((folder) => readdirSync(new URL(`./${folder}`, import.meta.url)).filter((name) => name.endsWith('.test.js')).map((name) => `tests/${folder}${name}`));
  const { quick, browser, day } = summaryOf(report);
  assert.equal(quick.passed + quick.failed + quick.skipped, quick.total);
  assert.equal(tally(report.files).total, quick.total + browser.total);
  assert.match(day, /20\d\d$/);
  assert.ok(AREAS.every(({ file }) => files.includes(file)), 'an area has no test file');
  assert.deepEqual(files.filter((file) => file.includes('browser/')).filter((file) => !AREAS.some((area) => area.file === file)), [], 'a browser test isn’t explained');
  if (process.env.WRITING_REPORT) return; // the run that writes the next report can only look at the one before
  assert.deepEqual(report.files.map(({ file }) => file).sort(), files.sort(), 'run node tools/test-report.mjs again');
  assert.equal(quick.total, countTests(), 'run node tools/test-report.mjs again');
});

test('a measurement that wasn’t made gets no row, and nothing is rounded into looking better', () => {
  assert.deepEqual(measuredRows({ measured: [] }), []);
  const [click] = measuredRows({ measured: [{ what: 'click', where: 'without live 3D', times: [640, 1760] }] });
  assert.equal(click.result, '0.64 s to 1.8 s');
});
