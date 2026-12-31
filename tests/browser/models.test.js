// Pictures, viewing styles and materials: what a visitor sees really changes, and a card or
// a viewer is never left empty.
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS } from '../../src/model-materials.js';
import { STYLES } from '../../src/view-styles.js';
import { CARD, NO_3D, openSite, pause } from './site.js';

const SETTLE = 1700; // milliseconds for a view to finish changing
// A small copy of what the model's canvas shows, as numbers.
const LOOK = `
  const canvas = document.querySelector('#school-space').hidden ? document.querySelector('#miniature-view') : document.querySelector('#map3d');
  const copy = Object.assign(document.createElement('canvas'), { width: 60, height: 40 });
  const page = copy.getContext('2d');
  await new Promise(requestAnimationFrame);
  page.drawImage(canvas, 0, 0, 60, 40);
  return [...page.getImageData(0, 0, 60, 40).data];`;
const difference = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
const pick = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;

describe('models and pictures without a graphics card', () => {
  let site;
  before(async () => { site = await openSite({ flags: NO_3D }); });
  after(() => site.close());

  test('a gallery card is never empty, even when its picture file is missing', async () => {
    const page = await site.page();
    await page.open('gallery.html');
    const first = await page.run("return [...document.querySelectorAll('.template-card img, .stand img')].map((image) => Boolean(image.getAttribute('src')))");
    assert.ok(first.length >= 7 && first.every(Boolean));
    await page.until("[...document.querySelectorAll('.stand img')].every((image) => image.complete && image.naturalWidth > 0 && !image.classList.contains('is-sketch'))", 8000);
    await page.close();
    const other = await site.page();
    await other.open('help.html');
    const kinds = await other.run(`
      const [{ laterImage }, { buildSchool }, { TEMPLATES }] = await Promise.all(['thumbnail', 'blueprint', 'templates'].map((name) => import('/src/' + name + '.js')));
      const image = laterImage(buildSchool(TEMPLATES[0].create().blueprint).school, 'Test', 'models/gallery/missing.webp');
      const before = image.className;
      for (let i = 0; i < 80 && !image.classList.contains('is-ready'); i += 1) await new Promise((done) => setTimeout(done, 100));
      return [before, image.className, image.src.slice(0, 15)];`);
    assert.deepEqual(kinds, ['is-sketch', 'is-ready', 'data:image/png;']);
    await other.close();
  });

  test('every viewing style looks different, explains itself, and is remembered', async () => {
    const page = await site.page();
    await page.open('explore.html#school');
    await pause(SETTLE);
    const looks = new Map();
    for (const style of Object.keys(STYLES)) {
      await page.run(pick(`#styles [value=${style}]`));
      await pause(SETTLE);
      assert.equal(await page.run("return document.querySelector('#style-note').textContent"), STYLES[style].tells);
      looks.set(style, await page.run(LOOK));
    }
    const names = [...looks.keys()].filter((name) => name !== 'learn'); // Educational is Studio with notes
    names.forEach((a, i) => names.slice(i + 1).forEach((b) => assert.ok(difference(looks.get(a), looks.get(b)) > 0.8, `${a} looks like ${b}`)));
    await page.run(pick('#styles [value=blueprint]'));
    await page.open('explore.html#library');
    assert.equal(await page.run("return document.querySelector('#styles :checked').value"), 'blueprint');
    await page.open('explore.html?view=clay#library');
    assert.equal(await page.run("return document.querySelector('#styles :checked').value"), 'clay');
    assert.deepEqual(page.problems, []);
    await page.close();
  });

  test('every material changes the model, can be compared, and can be reset', async () => {
    const page = await site.page();
    await page.open('explore.html?panel=materials&view=studio#school');
    await pause(SETTLE);
    const original = await page.run(LOOK);
    assert.match(await page.run("return document.querySelector('#materials-note').textContent"), /not of strength or safety/);
    for (const { id, about } of MATERIALS.slice(1)) {
      await page.run(pick(`[name=material][value=${id}]`));
      await pause(SETTLE);
      assert.ok(difference(original, await page.run(LOOK)) > 0.15, `${id} looks like limestone`);
      assert.ok((await page.run("return document.querySelector('#material-about').textContent")).includes(about));
    }
    await page.click('#material-compare');
    const [before, now] = await page.run(`
      const slider = document.querySelector('.compare-materials');
      slider.querySelector('input').value = 20;
      slider.querySelector('input').dispatchEvent(new Event('input'));
      return [[...slider.querySelectorAll('canvas')].map((canvas) => canvas.toDataURL()), slider.style.getPropertyValue('--at')];`);
    assert.notEqual(before[0], before[1]);
    assert.equal(now, '20%');
    await page.click('#material-reset');
    await pause(SETTLE);
    assert.equal(await page.run("return document.querySelector('.compare-materials')"), null);
    assert.ok(difference(original, await page.run(LOOK)) < 0.05, 'reset left something behind');
    assert.deepEqual(page.problems, []);
    await page.close();
  });

  test('when the campus is a picture, the Materials tab says so and leads to a model that can change', async () => {
    const page = await site.page();
    await page.open('explore.html?panel=materials#miniature');
    await page.until("!document.querySelector('#materials-elsewhere').hidden", 8000);
    assert.equal(await page.run("return document.querySelector('#materials-work').hidden"), true);
    assert.match(await page.run("return document.querySelector('#materials-note').textContent"), /picture/);
    await page.click('#materials-elsewhere');
    await page.until("location.hash === '#school' && !document.querySelector('#materials-work').hidden");
    await page.close();
  });
});

test('building up and background motion follow their own switches in live 3D', async () => {
  const site = await openSite({ flags: CARD });
  try {
    const page = await site.page();
    await page.open('about.html');
    await page.run(`
      const { MiniatureStage } = await import('/src/miniature-stage.js');
      const { changeSettings } = await import('/src/motion-setting.js');
      const canvas = document.createElement('canvas');
      const holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;inset:0;z-index:99';
      holder.append(canvas);
      document.body.append(holder);
      changeSettings({ campus: 'auto', quality: 'high' });
      const stage = await MiniatureStage.open(canvas);
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      window.look = async (changes) => {
        changeSettings({ assembly: true, ambient: true, ...changes });
        stage.rebuild();
        const grows = stage.view.build < 1;
        while (stage.view.build < 1) await wait(50);
        await wait(900); // everything else comes to rest
        let frames = 0;
        const draw = stage.view.draw;
        stage.view.draw = function (...now) { frames += 1; return draw.apply(this, now); };
        await wait(400);
        delete stage.view.draw;
        return { grows, moves: frames > 3 };
      };`);
    const both = await page.run('return window.look({})');
    const noAssembly = await page.run('return window.look({ assembly: false })');
    const noAmbient = await page.run('return window.look({ ambient: false })');
    assert.deepEqual(both, { grows: true, moves: true });
    assert.deepEqual(noAssembly, { grows: false, moves: true });
    assert.deepEqual(noAmbient, { grows: true, moves: false });
  } finally {
    await site.close();
  }
});

test('while live 3D gets ready, no stretched test picture is ever on show', async () => {
  const site = await openSite({ flags: CARD });
  try {
    const page = await site.page();
    // Every frame, compare the shape of the picture with the shape of the space it fills.
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.stretched = [];
      const watch = () => {
        const canvas = document.querySelector('#miniature-view');
        const untouched = canvas?.width === 300 && canvas.height === 150;
        if (canvas?.clientHeight && !untouched && canvas.checkVisibility({ visibilityProperty: true })) {
          const bend = (canvas.width / canvas.height) / (canvas.clientWidth / canvas.clientHeight);
          if (Math.abs(bend - 1) > 0.02) window.stretched.push(bend.toFixed(2));
        }
        requestAnimationFrame(watch);
      };
      watch();` });
    await page.open('explore.html#miniature');
    await page.until("document.querySelector('#view-status')?.textContent.trim()", 15_000);
    await pause(500);
    assert.deepEqual(await page.run('return window.stretched'), []);
    assert.equal(await page.run("return document.querySelector('#miniature-view').checkVisibility({ visibilityProperty: true })"), true);
  } finally {
    await site.close();
  }
});
