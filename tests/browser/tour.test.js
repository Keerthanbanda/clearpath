// Both guided tours, on a computer and on a phone: every step points at something that's
// really there, the card stays off it, and pausing, leaving and starting over work.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import '../fixtures/browser.js'; // the steps check a motion setting
import { TOURS } from '../../src/demo-steps.js';
import { NO_3D, openSite, pause } from './site.js';

const CARD = `(() => {
  const card = document.querySelector('.demo-card'); const target = document.querySelector('.demo-target');
  if (!card || !target?.checkVisibility()) return null;
  const [a, b] = [card, target].map((node) => node.getBoundingClientRect());
  const shown = { left: Math.max(b.left, 0), right: Math.min(b.right, innerWidth), top: Math.max(b.top, 0), bottom: Math.min(b.bottom, innerHeight) };
  const area = Math.max(shown.right - shown.left, 0) * Math.max(shown.bottom - shown.top, 0);
  const covered = Math.max(0, Math.min(a.right, shown.right) - Math.max(a.left, shown.left)) * Math.max(0, Math.min(a.bottom, shown.bottom) - Math.max(a.top, shown.top));
  return { title: card.querySelector('h2').textContent, count: card.querySelector('.label').textContent, onScreen: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, seen: area > 0, covered: area ? covered / area : 1 };
})()`;
const press = (page, name) => page.run(`[...document.querySelectorAll('.demo-card button')].find((node) => node.textContent.trim() === ${JSON.stringify(name)} && node.checkVisibility()).click()`);
const at = (page, title) => page.until(`document.querySelector('.demo-card h2')?.textContent === ${JSON.stringify(title)}`, 15000);

async function withPage(size, run) {
  const site = await openSite({ flags: NO_3D });
  try {
    const page = await site.page(size);
    await run(page);
    assert.deepEqual(page.problems, []);
  } finally {
    await site.close();
  }
}

// Pauses on each step, so the card and what it points at can be looked at in peace.
async function walkThrough(page, name, address) {
  await page.open(address);
  for (const [i, step] of TOURS[name].entries()) {
    await at(page, step.title);
    await page.until(CARD, 9000);
    if (i < TOURS[name].length - 1) await press(page, 'Pause');
    await pause(900); // the page may still be scrolling
    const card = await page.run(`return ${CARD}`);
    assert.ok(card, `${step.title}: nothing is pointed at`);
    assert.match(card.count, new RegExp(`step ${i + 1} of ${TOURS[name].length}$`));
    assert.ok(card.onScreen, `${step.title}: part of the card is off the screen`);
    assert.ok(card.seen, `${step.title}: what it points at is off the screen`);
    assert.ok(card.covered < 0.3, `${step.title}: the card covers ${Math.round(card.covered * 100)}% of what it points at`);
    if (i < TOURS[name].length - 1) { await press(page, 'Continue'); await press(page, 'Next'); }
  }
  await press(page, 'Finish');
  await page.until("location.pathname.endsWith('workspace.html') && document.readyState === 'complete' && !document.querySelector('.demo-card')", 9000);
}

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844, touch: true };

describe('guided tours', { concurrency: 2 }, () => {
  test('the short tour on a computer', () => withPage(DESKTOP, (page) => walkThrough(page, 'short', 'index.html?tour')));
  test('the short tour on a phone', () => withPage(PHONE, (page) => walkThrough(page, 'short', 'index.html?tour')));
  test('the full tour on a computer', () => withPage(DESKTOP, (page) => walkThrough(page, 'full', 'index.html?demo')));
  test('the full tour on a phone', () => withPage(PHONE, (page) => walkThrough(page, 'full', 'index.html?demo')));
  test('pausing holds a step, Back goes back, Start over starts over, and leaving is final', () => withPage(DESKTOP, async (page) => {
    const [first, second, third] = TOURS.short;
    await page.open('index.html?tour');
    await at(page, first.title);
    await press(page, 'Pause');
    await pause((first.read + 1) * 1000); // longer than the step would last
    assert.equal(await page.run("return document.querySelector('.demo-card h2').textContent"), first.title);
    await press(page, 'Next');
    await at(page, second.title);
    assert.equal(await page.run("return document.querySelector('.demo-card [data-paused], .demo-card[data-paused]') !== null"), true, 'it stays paused on the next step');
    await press(page, 'Next');
    await at(page, third.title);
    await press(page, 'Back');
    await at(page, second.title);

    // Leaving takes effect at once, and stays that way on other pages.
    await press(page, 'Leave the tour');
    assert.equal(await page.run("return document.querySelector('.demo-card')"), null);
    assert.equal(await page.run("return sessionStorage.getItem('clearpath-demo')"), null);
    await page.open('learn.html');
    await pause(600);
    assert.equal(await page.run("return document.querySelector('.demo-card')"), null);

    // It can be taken again, from the last step or from the workspace.
    await page.run("sessionStorage.setItem('clearpath-demo', JSON.stringify({ tour: 'short', step: 4, playing: false }))");
    await page.open('workspace.html');
    await at(page, TOURS.short[4].title);
    await press(page, 'Start over');
    await at(page, first.title);
    await press(page, 'Leave the tour');
    await page.open('workspace.html');
    await page.click('#show-start'); // there's a project now, so the start panel is put away
    await page.click('#start-tour');
    await at(page, first.title);
  }));
});
