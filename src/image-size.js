// Claude shrinks pictures above these limits, which would shift every position
// it reports. So we shrink the picture ourselves first, using the same rule.
const PATCH = 28;
const MAX_EDGE = 2576;
const MAX_PATCHES = 4784;

const patches = (pixels) => Math.ceil(pixels / PATCH);

export function fitsClaude(width, height) {
  return patches(width) * PATCH <= MAX_EDGE
    && patches(height) * PATCH <= MAX_EDGE
    && patches(width) * patches(height) <= MAX_PATCHES;
}

// The largest size with the same shape that fits.
export function sizeForClaude(width, height) {
  if (fitsClaude(width, height)) return { width, height };
  const shrink = (w) => ({ width: w, height: Math.max(Math.round((w * height) / width), 1) });
  let low = 1;
  let high = width;
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2);
    const size = shrink(middle);
    if (fitsClaude(size.width, size.height)) low = middle;
    else high = middle;
  }
  return shrink(low);
}
