// Every page in WebKit, the engine inside Safari. It needs a Mac with Swift, so it's
// skipped anywhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PAGES, measured, startServer, titleOf } from './site.js';

const TOOL = fileURLToPath(new URL('../../tools/browser/webkit.swift', import.meta.url));
const LIMIT = 110_000; // milliseconds
const LIVE = ['index.html', 'explore.html']; // these show whether the campus is live 3D
const START_LIMIT = 25_000;
const run = promisify(execFile);
const swift = (limit, ...words) => run('xcrun', ['swift', TOOL, ...words], { timeout: limit, killSignal: 'SIGKILL' });

// macOS sometimes can't start WebKit at all. That says nothing about ClearPath, so it isn't a failure.
const starts = () => swift(START_LIMIT, '400', '300', 'about:blank').then(({ stdout }) => stdout.includes('about:blank'), () => false);

function hasSwift() {
  try {
    execFileSync('xcrun', ['--find', 'swift'], { stdio: 'ignore' });
    return process.platform === 'darwin';
  } catch {
    return false;
  }
}

test('every page opens in WebKit, at a computer and a phone size', { skip: !hasSwift() && 'needs macOS and Swift' }, async (t) => {
  if (!await starts()) return t.skip('WebKit didn’t start on this computer');
  const { server, site } = await startServer();
  try {
    const runs = await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
      const addresses = PAGES.map((file) => `${site}${file}${file === 'explore.html' ? '#miniature' : ''}`);
      const { stdout } = await swift(LIMIT, String(width), String(height), ...addresses);
      return stdout.trim().split('\n').map((line) => ({ width, ...JSON.parse(line) }));
    }));
    runs.forEach((pages) => assert.equal(pages.length, PAGES.length));
    runs.flat().forEach(({ width, address, found, problems }) => {
      const file = new URL(address).pathname.slice(1);
      const { title, heading, sideways, waiting, live } = JSON.parse(found);
      const where = `${file} at ${width} pixels`;
      assert.deepEqual(problems, [], where);
      assert.equal(title, titleOf(file).replaceAll('&amp;', '&'), where);
      assert.ok(heading.trim(), `${where}: no heading to see`);
      assert.equal(sideways, false, `${where}: something is cut off`);
      assert.equal(waiting, 0, `${where}: a part never filled in`);
      if (LIVE.includes(file)) assert.ok(live, `${where}: the campus isn't live 3D`);
    });
    measured(t, 'webkit', { pages: PAGES.length, sizes: runs.length });
  } finally {
    server.closeAllConnections();
    await new Promise((done) => { server.close(done); });
  }
});
