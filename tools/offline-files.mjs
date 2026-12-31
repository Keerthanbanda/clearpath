// Lists the files sw.js keeps for offline use. Run it after adding or removing a file:
// node tools/offline-files.mjs
import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { OFFLINE_PICTURES } from '../src/picture-sets.js';

const ROOT = new URL('../', import.meta.url);
const filesIn = async (folder, ending) => (await readdir(new URL(folder, ROOT))).filter((name) => ending.test(name)).sort().map((name) => folder + name);

export async function offlineFiles() {
  return {
    pages: [...await filesIn('', /\.(html|css)$/), 'test-report.json', ...await filesIn('src/', /\.js$/), ...await filesIn('samples/', /\.svg$/), 'models/first-drill.webp', ...await filesIn('models/gallery/', /\.webp$/), 'models/miniature/poster.webp', 'models/miniature/studio-02.webp', ...OFFLINE_PICTURES.map((name) => `models/miniature/${name}.webp`)],
    large: ['models/miniature.bin.gz', ...await filesIn('vendor/tesseract/', /\.(js|gz)$/)],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = await offlineFiles();
  await writeFile(new URL('offline-files.json', ROOT), `${JSON.stringify(files, null, 1)}\n`);
  process.stdout.write(`${files.pages.length} pages and scripts, ${files.large.length} large files\n`);
}
