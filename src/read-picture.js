// Reads a floor plan inside the browser. The picture never leaves the computer:
// our own code follows the walls, and Tesseract, a free text-reading AI, reads the names.
import { evenLight } from './clean-picture.js';
import { describePlan } from './describe.js';
import { tracePlan } from './trace.js';

const READER = new URL('../vendor/tesseract/', import.meta.url).href;
const ENLARGE = 2; // the text reader does better with bigger letters
const BLUR = 3; // also erase this many pixels around each wall
const MOST_PIXELS_WIDE = 3600;
const NEURAL_NETWORK_ONLY = 1;
const SCATTERED_TEXT = '11';

async function loadPixels(picture) {
  const image = new Image();
  image.src = picture.url;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'),
    { width: picture.width, height: picture.height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const pixels = evenLight(context.getImageData(0, 0, picture.width, picture.height));
  return { canvas, context, pixels };
}

// Walls confuse the text reader, so paint them white first.
function eraseWalls({ context, pixels }, walls) {
  const clean = new ImageData(pixels.data.slice(), pixels.width, pixels.height);
  const { width, height } = pixels;
  walls.forEach((isWall, i) => {
    if (!isWall) return;
    const x = i % width;
    const from = Math.max(x - BLUR, 0);
    const to = Math.min(x + BLUR + 1, width);
    for (let y = Math.max(0, (i - x) / width - BLUR); y <= Math.min(height - 1, (i - x) / width + BLUR); y++) {
      clean.data.fill(255, (y * width + from) * 4, (y * width + to) * 4);
    }
  });
  context.putImageData(clean, 0, 0);
}

async function readWords(canvas, onProgress) {
  const { default: Tesseract } = await import(`${READER}tesseract.esm.min.js`);
  const worker = await Tesseract.createWorker('eng', NEURAL_NETWORK_ONLY, {
    workerPath: `${READER}worker.min.js`,
    corePath: `${READER}tesseract-core-simd-lstm.wasm.js`,
    langPath: READER.slice(0, -1),
    workerBlobURL: false,
    logger: ({ status, progress }) => { if (status === 'recognizing text') onProgress(progress); },
  });
  try {
    const scale = Math.min(ENLARGE, Math.max(1, MOST_PIXELS_WIDE / canvas.width));
    const large = Object.assign(document.createElement('canvas'),
      { width: canvas.width * scale, height: canvas.height * scale });
    large.getContext('2d').drawImage(canvas, 0, 0, large.width, large.height);
    await worker.setParameters({ tessedit_pageseg_mode: SCATTERED_TEXT });
    const { data } = await worker.recognize(large, {}, { blocks: true });
    return data.blocks.flatMap((block) => block.paragraphs)
      .flatMap((paragraph) => paragraph.lines).flatMap((line) => line.words)
      .map(({ text, confidence, bbox }) => ({
        text, confidence,
        x0: bbox.x0 / scale, x1: bbox.x1 / scale, y0: bbox.y0 / scale, y1: bbox.y1 / scale,
      }));
  } finally {
    await worker.terminate();
  }
}

// Let the page draw before the next piece of heavy work.
const pause = () => new Promise((resolve) => { setTimeout(resolve, 40); });

// `onStage` hears about each step as it really happens, with what was found.
export async function readPicture(picture, onStage = () => {}) {
  onStage({ stage: 'prepare' });
  await pause();
  const loaded = await loadPixels(picture);
  onStage({ stage: 'walls' });
  await pause();
  const trace = tracePlan(loaded.pixels);
  if (!trace) return describePlan(null, []);
  onStage({ stage: 'names', walls: trace.walls, found: describePlan(trace, []) });
  await pause();
  eraseWalls(loaded, trace.walls);
  try {
    const words = await readWords(loaded.canvas, (progress) => onStage({ stage: 'names', progress }));
    onStage({ stage: 'names', words: words.length });
    return describePlan(trace, words);
  } catch {
    // The map is still useful without names.
    const reading = describePlan(trace, []);
    const note = 'The text reader couldn’t start, so no names were read.';
    return { ...reading, unsure_about: [note, ...reading.unsure_about] };
  }
}
