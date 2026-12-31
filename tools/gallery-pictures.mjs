// Draws the gallery's own buildings once, with the app's real 3D view, and saves the pictures.
// Then a visitor's browser doesn't have to draw them all. Each one is saved in two sizes, for
// cards and for the Model Explorer's list. Run it after changing a building in
// src/templates.js or the 3D view: node tools/gallery-pictures.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { TEMPLATES } from '../src/templates.js';
import { CARD, openSite } from '../tests/browser/site.js';

const FOLDER = new URL('../models/gallery/', import.meta.url);
const QUALITY = 0.86;
const SIZES = { '': 1280, '-small': 264 }; // pixels wide

const site = await openSite({ flags: CARD });
try {
  const page = await site.page();
  await page.open('help.html');
  await mkdir(FOLDER, { recursive: true });
  for (const { id } of TEMPLATES) {
    const pictures = await page.run(`
      const [{ pictureOf }, { buildSchool }, { TEMPLATES }] = await Promise.all(['thumbnail', 'blueprint', 'templates'].map((name) => import('/src/' + name + '.js')));
      const { school } = buildSchool(TEMPLATES.find((one) => one.id === ${JSON.stringify(id)}).create().blueprint);
      const image = Object.assign(new Image(), { src: pictureOf(school) });
      await image.decode();
      return ${JSON.stringify(Object.values(SIZES))}.map((width) => {
        const canvas = Object.assign(document.createElement('canvas'), { width, height: Math.round(width * image.height / image.width) });
        const brush = canvas.getContext('2d');
        brush.imageSmoothingQuality = 'high';
        brush.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', ${QUALITY});
      });`);
    for (const [i, size] of Object.keys(SIZES).entries()) {
      const bytes = Buffer.from(pictures[i].split(',')[1], 'base64');
      await writeFile(new URL(`${id}${size}.webp`, FOLDER), bytes);
      process.stdout.write(`${id}${size}: ${Math.round(bytes.length / 1000)} kB\n`);
    }
  }
} finally {
  await site.close();
}
