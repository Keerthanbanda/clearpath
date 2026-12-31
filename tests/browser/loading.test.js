// How long a first visit takes on an ordinary connection, and how much it downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, measured, openSite, pause } from './site.js';

const CONNECTION = { megabits: 10, delay: 40 };
const MEASURED = ['index.html', 'workspace.html', 'gallery.html', 'explore.html', 'learn.html', 'classroom.html'];
const LIMITS = { words: 1800, biggest: 2500, moved: 0.1 }; // milliseconds, milliseconds, layout shift

const WATCH = `
  window.seen = { biggest: 0, moved: 0 };
  new PerformanceObserver((list) => list.getEntries().forEach((e) => { window.seen.biggest = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => list.getEntries().forEach((e) => { if (!e.hadRecentInput) window.seen.moved += e.value; })).observe({ type: 'layout-shift', buffered: true });`;

for (const file of MEASURED) {
  test(`${file} shows up quickly on a first visit, and holds still`, async (t) => {
    const site = await openSite({ flags: NO_3D, network: CONNECTION }); // a new browser, with nothing saved
    try {
      const page = await site.page({ before: WATCH });
      await page.open(file);
      await pause(1500);
      const { words, biggest, moved, bytes } = await page.run(`
        const files = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
        return { ...window.seen, words: performance.getEntriesByName('first-contentful-paint')[0].startTime, bytes: files.reduce((sum, f) => sum + f.transferSize, 0) };`);
      measured(t, 'load', { file, words: Math.round(words), biggest: Math.round(biggest), moved: Number(moved.toFixed(3)), kilobytes: Math.round(bytes / 1000) });
      assert.ok(words < LIMITS.words, `first words after ${Math.round(words)} ms`);
      assert.ok(biggest < LIMITS.biggest, `biggest part after ${Math.round(biggest)} ms`);
      assert.ok(moved < LIMITS.moved, `the page jumped by ${moved.toFixed(3)}`);
    } finally {
      await site.close();
    }
  });
}

test('nothing jumps on a phone either', async () => {
  for (const file of MEASURED) {
    const site = await openSite({ flags: NO_3D, network: CONNECTION });
    try {
      const page = await site.page({ before: WATCH, width: 390, height: 844 });
      await page.open(file);
      await pause(1000);
      const moved = await page.run('return window.seen.moved');
      assert.ok(moved < LIMITS.moved, `${file} jumped by ${moved.toFixed(3)}`);
    } finally {
      await site.close();
    }
  }
});
