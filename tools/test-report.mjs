// Runs every test and writes down what really happened: node tools/test-report.mjs
// The Technology Lab shows that file, so its numbers always come from a real run.
import { spawnSync } from 'node:child_process';
import { readdir, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { run } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findChrome } from './browser/chrome.mjs';

const ROOT = new URL('../', import.meta.url);
const REPORT = new URL('test-report.json', ROOT);
// These measure time, so nothing else may run beside them.
const ALONE = ['busy-moments', 'loading', 'graphics', 'webkit'];
const LONGEST = ['tour', 'accessibility']; // started first, so nothing waits for them at the end
const AT_ONCE = 3;
const MEASURED = 'measured ';

const testsIn = async (folder) => (await readdir(new URL(folder, ROOT))).filter((name) => name.endsWith('.test.js')).sort().map((name) => folder + name);
const isOneOf = (names) => (file) => names.some((name) => file.endsWith(`/${name}.test.js`));
const isAlone = isOneOf(ALONE);
const isLong = isOneOf(LONGEST);

// One entry for each test. A group of tests isn't counted as a test itself.
async function runFiles(files, concurrency) {
  const events = [];
  const stream = run({ files: files.map((file) => fileURLToPath(new URL(file, ROOT))), concurrency });
  for await (const { type, data } of stream) if (/test:(pass|fail|diagnostic)/.test(type)) events.push({ type, ...data });
  const fileOf = ({ file = '' }) => files.find((name) => file.endsWith(name));
  const results = events.filter((e) => e.type !== 'test:diagnostic' && e.details?.type !== 'suite' && fileOf(e));
  const measured = events.filter((e) => e.type === 'test:diagnostic' && e.message.startsWith(MEASURED)).map((e) => JSON.parse(e.message.slice(MEASURED.length)));
  return {
    measured,
    files: files.map((file) => {
      const mine = results.filter((result) => fileOf(result) === file);
      const ended = (result) => (result.skip !== undefined ? 'skipped' : result.type === 'test:pass' ? 'passed' : 'failed');
      return { file, tests: mine.map((result) => ({ name: result.name, result: ended(result) })) };
    }),
  };
}

const versionOf = (path) => spawnSync(path, ['--version'], { encoding: 'utf8' }).stdout?.trim() ?? 'unknown';

process.env.WRITING_REPORT = 'yes'; // tests/evidence.test.js checks the finished report afterwards
const browserFiles = await testsIn('tests/browser/');
const quick = await runFiles(await testsIn('tests/'), true);
const together = browserFiles.filter((file) => !isAlone(file)).sort((a, b) => isLong(b) - isLong(a));
const parts = [quick, await runFiles(together, AT_ONCE), await runFiles(browserFiles.filter(isAlone), 1)];
const files = parts.flatMap((part) => part.files);
const failed = files.flatMap(({ file, tests }) => tests.filter(({ result }) => result === 'failed').map(({ name }) => `${file}: ${name}`));
const report = {
  date: new Date().toISOString(), node: process.version, browser: versionOf(findChrome()), computer: `${cpus()[0].model}, ${process.platform}`,
  files, measured: parts.flatMap((part) => part.measured),
};
await writeFile(REPORT, `${JSON.stringify(report, null, 1)}\n`);
process.stdout.write(`${files.reduce((sum, { tests }) => sum + tests.length, 0)} tests, ${failed.length} failed\n${failed.map((name) => `  ${name}\n`).join('')}`);
delete process.env.WRITING_REPORT;
const checked = spawnSync(process.execPath, ['--test', fileURLToPath(new URL('tests/evidence.test.js', ROOT))], { encoding: 'utf8' });
if (checked.status !== 0) process.stdout.write(checked.stdout);
process.exitCode = failed.length > 0 || checked.status !== 0 ? 1 : 0;
