// Prepares a photo for reading: evens out shadows and finds how far it is tilted.
const TILES = 40; // the picture is split into about this many tiles across
const DARKEST_PAPER = 0.35; // paper in shadow is at least this bright, compared with the brightest
const MOST_TILT = 6; // degrees
const SAMPLES = 20000;

const lightAt = (data, p) => data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;

// Each tile's brightest pixels show how bright the paper is there.
function paperBrightness({ data, width, height }, tile) {
  const across = Math.ceil(width / tile);
  const down = Math.ceil(height / tile);
  const paper = new Float32Array(across * down);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = Math.floor(y / tile) * across + Math.floor(x / tile);
      paper[t] = Math.max(paper[t], lightAt(data, (y * width + x) * 4));
    }
  }
  const brightest = paper.reduce((a, b) => Math.max(a, b), 1);
  return { across, down, paper: paper.map((v) => Math.max(v, brightest * DARKEST_PAPER)) };
}

export function evenLight(image) {
  const { data, width, height } = image;
  const tile = Math.ceil(Math.max(width, height) / TILES);
  const { across, down, paper } = paperBrightness(image, tile);
  const at = (tx, ty) =>
    paper[Math.min(Math.max(ty, 0), down - 1) * across + Math.min(Math.max(tx, 0), across - 1)];
  const result = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    const fy = y / tile - 0.5;
    const ty = Math.floor(fy);
    for (let x = 0; x < width; x++) {
      const fx = x / tile - 0.5;
      const tx = Math.floor(fx);
      // Blend the four nearest tiles so there are no visible seams.
      const top = at(tx, ty) * (1 - fx + tx) + at(tx + 1, ty) * (fx - tx);
      const bottom = at(tx, ty + 1) * (1 - fx + tx) + at(tx + 1, ty + 1) * (fx - tx);
      const boost = 255 / (top * (1 - fy + ty) + bottom * (fy - ty));
      const p = (y * width + x) * 4;
      result[p] = data[p] * boost;
      result[p + 1] = data[p + 1] * boost;
      result[p + 2] = data[p + 2] * boost;
      result[p + 3] = 255;
    }
  }
  return { data: result, width, height };
}

// When a plan is straight, dark pixels pile up in a few rows and columns.
// Try small turns and keep the one with the tallest piles.
export function findTilt(image) {
  const { data, width, height } = evenLight(image);
  const dark = [];
  for (let i = 0; i < width * height; i++) {
    if (lightAt(data, i * 4) < 140) dark.push(i);
  }
  const skip = Math.max(1, Math.floor(dark.length / SAMPLES));
  const points = dark.filter((_, i) => i % skip === 0)
    .map((i) => [i % width - width / 2, Math.floor(i / width) - height / 2]);
  const size = Math.ceil(Math.hypot(width, height));
  const sharpness = (degrees) => {
    const cos = Math.cos((degrees * Math.PI) / 180);
    const sin = Math.sin((degrees * Math.PI) / 180);
    const rows = new Float64Array(size + 2);
    const columns = new Float64Array(size + 2);
    points.forEach(([x, y]) => {
      columns[Math.round(x * cos + y * sin + size / 2)] += 1;
      rows[Math.round(y * cos - x * sin + size / 2)] += 1;
    });
    return [rows, columns].reduce((sum, list) => sum + list.reduce((s, v) => s + v * v, 0), 0);
  };
  const search = (center, reach, step) => {
    let best = { degrees: center, score: sharpness(center) };
    for (let d = center - reach; d <= center + reach; d += step) {
      const score = sharpness(d);
      if (score > best.score) best = { degrees: d, score };
    }
    return best.degrees;
  };
  if (points.length < 100) return 0;
  return search(search(0, MOST_TILT, 0.25), 0.25, 0.05);
}
