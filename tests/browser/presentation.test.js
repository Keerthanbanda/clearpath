// Watches the presentation the way an audience does: is there always something to read,
// and is it always the right part?
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, startOf } from '../../src/present-timeline.js';
import { NO_3D, openSite, pause } from './site.js';

const WORDS_BY = 250; // milliseconds until the new heading can be read
const part = (i) => `#parts li:nth-child(${i + 1}) button`;

// Every frame after a change: which headings can be seen, and how clearly.
const WATCH = `
  const frames = [];
  const start = performance.now();
  while (performance.now() - start < 900) {
    await new Promise(requestAnimationFrame);
    const shown = [...document.querySelectorAll('.part')].filter((node) => node.checkVisibility({ visibilityProperty: true }));
    const heading = shown[0]?.querySelector('h1, h2');
    const main = document.querySelector('#show');
    frames.push({ at: performance.now() - start, parts: shown.length, clear: heading ? Number(getComputedStyle(heading).opacity) : 0, part: Number(main.dataset.part), marked: [...document.querySelectorAll('#parts button')].findIndex((b) => b.ariaCurrent === 'step') + 1,
      drill: document.querySelector('#drill').checkVisibility({ visibilityProperty: true }), model: document.querySelector('.model').checkVisibility({ visibilityProperty: true }) });
  }
  return frames;`;

describe('presentation', () => {
  let site;
  before(async () => { site = await openSite({ flags: NO_3D }); });
  after(() => site.close());

  test('every change shows one part, and its heading can be read almost at once', async () => {
    const page = await site.page();
    await page.open('present.html');
    await page.until("document.querySelector('.has-model')", 15_000);
    for (const [i, expected] of [[1, 'model'], [2, null], [3, 'drill'], [4, null], [5, 'model'], [6, 'model'], [0, 'drill'], [5, 'model'], [2, null]]) {
      await page.click(part(i));
      const frames = await page.run(WATCH);
      assert.ok(frames.every(({ parts }) => parts === 1), `part ${i + 1}: two parts at once`);
      assert.ok(frames.every((frame) => frame.part === i + 1 && frame.marked === i + 1), `part ${i + 1}: wrong part marked`);
      assert.ok(frames.every(({ drill, model }) => drill === (expected === 'drill') && model === (expected === 'model')), `part ${i + 1}: a picture from another part`);
      const readable = frames.find(({ clear }) => clear > 0.9)?.at ?? Infinity;
      assert.ok(readable < WORDS_BY, `part ${i + 1}: heading readable after ${Math.round(readable)} ms`);
    }
    assert.deepEqual(page.problems, []);
    await page.close();
  });

  test('pausing stops the clock and the drill, and playing goes on from there', async () => {
    const page = await site.page();
    await page.open('present.html');
    await page.until("document.querySelector('.twin.has-drawn')");
    await pause(1500);
    await page.click('#show-play');
    const look = "return [document.querySelector('#clock').textContent, ...[...document.querySelectorAll('.lane figcaption b')].map((b) => b.textContent)]";
    const before = await page.run(look);
    await pause(1600);
    assert.deepEqual(await page.run(look), before);
    await page.click('#show-play');
    await pause(1600);
    assert.notDeepEqual(await page.run(look), before);
    await page.close();
  });

  test('at your own pace it waits, and Space, the arrows and the buttons move on', async () => {
    const page = await site.page();
    await page.open('present.html?manual');
    const at = "document.querySelector('#clock').textContent";
    assert.equal(await page.run(`return ${at}`), 'Part 1 of 7');
    await pause((PARTS[0].seconds + 1.5) * 1000);
    assert.equal(await page.run(`return ${at}`), 'Part 1 of 7', 'it went on by itself');
    await page.press(' ');
    await page.until(`${at} === 'Part 2 of 7'`);
    await page.press('ArrowRight');
    await page.until(`${at} === 'Part 3 of 7'`);
    await page.click('#next');
    await page.until(`${at} === 'Part 4 of 7'`);
    await page.click('#back');
    await page.until(`${at} === 'Part 3 of 7'`);
    await page.click(part(6));
    await page.until(`${at} === 'Part 7 of 7' && document.querySelector('#next').disabled`);
    await page.close();
  });

  test('quick jumps end on the part that was asked for last', async () => {
    const page = await site.page();
    await page.open('present.html');
    await page.run(`for (const i of [3, 1, 6, 2, 4, 0, 3]) { document.querySelectorAll('#parts button')[i].click(); await new Promise((done) => setTimeout(done, 40)); }`);
    const frames = await page.run(WATCH);
    assert.ok(frames.every((frame) => frame.part === 4 && frame.parts === 1 && frame.drill && !frame.model));
    assert.match(await page.run("return document.querySelector('#clock').textContent"), new RegExp(`^0:${startOf(3)}|^0:${startOf(3) + 1}`));
    await page.close();
  });
});
