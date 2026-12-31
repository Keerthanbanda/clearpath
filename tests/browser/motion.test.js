// Every kind of motion on its own: it shows when only its switch is on, and is gone when
// only its switch is off. With reduced motion nothing moves, and nothing is lost.
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, PAGES, headerLink, inTurns, openSite, pause } from './site.js';

const SWITCHES = ['cursor', 'trail', 'particles', 'magnetic', 'tilt', 'ripples', 'words', 'scroll', 'pages', 'assembly', 'ambient'];
const saved = (effects) => `if (!sessionStorage.ready) { sessionStorage.ready = 'yes'; localStorage.setItem('clearpath-effects', '${JSON.stringify(effects)}'); }`;
const only = (name) => Object.fromEntries(SWITCHES.map((each) => [each, each === name]));
const allBut = (name) => Object.fromEntries(SWITCHES.map((each) => [each, each !== name]));

async function moveOver(page, selector) {
  await page.bringIntoView(selector);
  const [x, y] = await page.middleOf(selector);
  for (let i = 0; i <= 10; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x - 12 + i * 2.4 - (10 - i) * 14, y: y - 4 + (i % 3) * 3 });
    await pause(16);
  }
}
const scaleOf = (selector) => `return new DOMMatrix(getComputedStyle(document.querySelector('${selector}')).transform).a`;

// How each one looks when it's really happening.
const SIGNS = {
  cursor: { file: 'about.html', async seen(page) { await moveOver(page, '.home-link'); await pause(350); return Math.abs(await page.run(scaleOf('.glass-drop'))) > 0.3; } },
  trail: { file: 'about.html', async seen(page) {
    await page.run(`window.sparks = 0; const look = () => { const layer = document.querySelector('canvas.fx-layer'); if (layer?.width) { const { data } = layer.getContext('2d').getImageData(0, 0, layer.width, layer.height); for (let i = 3; i < data.length; i += 4) if (data[i]) { window.sparks += 1; break; } } requestAnimationFrame(look); }; look();`);
    await moveOver(page, '.home-link');
    await moveOver(page, 'main h1');
    return await page.run('return window.sparks') > 0;
  } },
  particles: { file: 'about.html', async seen(page) {
    await page.run("window.broke = false; new MutationObserver(() => { window.broke ||= Boolean(document.querySelector('.logo[data-pieces]')); }).observe(document.querySelector('.home-link'), { subtree: true, attributes: true });");
    await moveOver(page, '.home-link .logo');
    await pause(150);
    return page.run('return window.broke');
  } },
  magnetic: { file: 'workspace.html', async seen(page) { await moveOver(page, '.wrap a.button.go'); await pause(200); return page.run("return document.querySelector('.wrap a.button.go').style.transform !== ''"); } },
  tilt: { file: 'studio.html?new', async seen(page) { await moveOver(page, '#use-sample'); await pause(200); return page.run("return document.querySelector('#use-sample').style.transform.includes('rotateX')"); } },
  ripples: { file: 'settings.html', async seen(page) {
    await page.run("window.rang = false; new MutationObserver(() => { window.rang ||= Boolean(document.querySelector('.ring')); }).observe(document.body, { subtree: true, childList: true });");
    await page.click('[data-setting="sound"]');
    await pause(60);
    return page.run('return window.rang');
  } },
  words: { file: 'about.html', seen: (page) => page.run("return document.documentElement.classList.contains('can-arrive')") },
  scroll: { file: 'how-it-works.html', async seen(page) {
    await page.run("const node = document.querySelector('main [data-scroll]'); scrollTo({ top: node.getBoundingClientRect().top + scrollY - innerHeight * 0.85, behavior: 'instant' });");
    await pause(200);
    return Number(await page.run("return document.querySelector('main [data-scroll]').style.getPropertyValue('--seen')")) < 0.9;
  } },
  pages: { file: 'about.html', async seen(page) {
    await page.click(headerLink('learn.html'));
    return Boolean(await page.until("location.pathname.endsWith('learn.html') && document.querySelector('h1') && { arriving: 'arriving' in document.documentElement.dataset }", 5000).then(({ arriving }) => arriving));
  } },
};

describe('motion', () => {
  let site;
  before(async () => { site = await openSite({ flags: NO_3D }); });
  after(() => site.close());

  for (const [name, { file, seen }] of Object.entries(SIGNS)) {
    test(`${name}: its switch turns it on and off without touching the others`, async () => {
      for (const [effects, expected] of [[only(name), true], [allBut(name), false]]) {
        const page = await site.page({ before: saved(effects) });
        await page.open(file);
        await pause(150);
        assert.equal(await seen(page), expected, expected ? 'alone' : 'switched off');
        assert.deepEqual(page.problems, []);
        await page.close();
      }
    });
  }

  test('a touch screen gets no glass cursor, sparks or tilting', async () => {
    const page = await site.page({ width: 390, height: 844 });
    await page.open('studio.html?new');
    await page.tap('#use-sample img');
    await pause(400);
    assert.equal(await page.run("return Boolean(document.querySelector('.glass-drop, canvas.fx-layer'))"), false);
    await page.close();
  });

  test('with reduced motion nothing runs, and every heading and paragraph is still there', async () => {
    await Promise.all(inTurns(PAGES, 3).map(async (mine) => {
      const page = await site.page();
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      for (const file of mine) {
        await page.open(file);
        await pause(300);
        const { running, hidden } = await page.run(`
          const running = document.getAnimations().filter((a) => a.playState === 'running').length;
          const faint = (node) => { for (let at = node; at; at = at.parentElement) if (Number(getComputedStyle(at).opacity) < 0.3) return true; return false; };
          const words = [...document.querySelectorAll('main :is(h1, h2, p)')].filter((node) => node.checkVisibility({ visibilityProperty: true }) && node.textContent.trim());
          return { running, hidden: words.filter(faint).map((node) => node.textContent.trim().slice(0, 50)) };`);
        assert.equal(running, 0, `${file} still moves`);
        assert.deepEqual(hidden, [], file);
      }
      await page.close();
    }));
  });

  test('buttons and links can be pressed where they are, while they lean', async () => {
    const page = await site.page();
    for (const file of ['index.html', 'workspace.html', 'gallery.html']) {
      await page.open(file);
      await pause(500);
      const missed = await page.run(`
        const things = [...document.querySelectorAll('main :is(a.button, button), header a, header button')].filter((n) => n.checkVisibility() && !n.disabled && n.getBoundingClientRect().width);
        const bad = [];
        for (const thing of things.slice(0, 24)) {
          thing.scrollIntoView({ block: 'center', behavior: 'instant' });
          await new Promise(requestAnimationFrame);
          const box = thing.getBoundingClientRect();
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          if (!top || !(thing.contains(top) || top.closest('label')?.contains(thing))) bad.push(thing.outerHTML.slice(0, 90) + ' is under ' + top?.outerHTML.slice(0, 60));
        }
        return bad;`);
      assert.deepEqual(missed, [], file);
    }
    await page.close();
  });
});
