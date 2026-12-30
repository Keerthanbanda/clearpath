// Finds rooms, doors and exits in a floor plan picture by following its walls.
// It works in five steps:
//   1. Keep only long straight dark lines: those are walls, not text.
//   2. Extend each wall past its end. A short gap before the next wall is an opening.
//   3. Close every opening, so each closed-in space is one region.
//   4. An opening as wide as the space itself isn't a door, so join those again.
//   5. Turn each region into rectangles.
const SHORTEST_WALL = 0.03; // of the picture's shorter side
const WIDEST_OPENING = 0.08; // of the picture's longer side
const NARROWEST_DOOR = 0.006;
const SMALLEST_SPACE = 0.02;
const OTHER_COLOR = 60; // how different a color must be from the walls to stand out
const FRAME = 0.8;
const LOOSE_LINE = 0.5;
const OPEN_SIDE = 0.85; // an opening this much of a side is not a door
const THIN_LINE = 0.35; // lines thinner than this share of a normal wall are details
const THIN_SHORT_LINE = 0.8; // the same for short lines, such as open doors
const SMALL_NOOK = 0.35; // of a typical space's area
const RECTANGLE = 0.88; // regions filling this much of their box are simple rectangles
const NARROWEST_SPACE = 0.025; // of the picture's longer side
const COARSE = 4; // pixels per step when splitting odd shapes
const LONG_SPACE = 3; // length / width that makes a space a hallway

const OUTSIDE = 1;

function findDarkPixels({ data, width, height }) {
  const size = width * height;
  const light = new Uint8Array(size);
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < size; i++) {
    const p = i * 4;
    light[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
    histogram[light[i]] += 1;
  }
  const limit = splitLevel(histogram, size);
  const dark = light.map((level) => (level < limit ? 1 : 0));
  // Exits are often marked in another color than the walls, so those pixels
  // count as a gap. Most dark pixels are walls, so the middle value is their color.
  const redGreen = (i) => data[i * 4] - data[i * 4 + 1];
  const greenBlue = (i) => data[i * 4 + 1] - data[i * 4 + 2];
  const wallColor = [redGreen, greenBlue].map((measure) => middleValue(dark, measure));
  return dark.map((isDark, i) => (isDark && Math.abs(redGreen(i) - wallColor[0])
    + Math.abs(greenBlue(i) - wallColor[1]) < OTHER_COLOR ? 1 : 0));
}

function middleValue(dark, measure) {
  const counts = new Array(511).fill(0);
  let total = 0;
  dark.forEach((isDark, i) => { if (isDark) { counts[measure(i) + 255] += 1; total += 1; } });
  let passed = 0;
  return counts.findIndex((count) => { passed += count; return passed >= total / 2; }) - 255;
}

// Otsu's method: the brightness that best splits the picture into dark and light.
function splitLevel(histogram, total) {
  const sum = histogram.reduce((all, count, level) => all + count * level, 0);
  let best = { score: -1, level: 128 };
  let darkCount = 0;
  let darkSum = 0;
  for (let level = 0; level < 256; level++) {
    darkCount += histogram[level];
    darkSum += histogram[level] * level;
    const lightCount = total - darkCount;
    if (darkCount === 0 || lightCount === 0) continue;
    const difference = darkSum / darkCount - (sum - darkSum) / lightCount;
    const score = darkCount * lightCount * difference ** 2;
    if (score > best.score) best = { score, level };
  }
  return Math.min(Math.max(best.level + 1, 60), 200);
}

// Label touching pixels. Returns each group's label, box and size.
function label(isMember, width, height, first = 1) {
  const labels = new Int32Array(width * height);
  const groups = [];
  const queue = new Int32Array(width * height);
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] || !isMember(start)) continue;
    const id = first + groups.length;
    const group = { id, x0: width, y0: height, x1: 0, y1: 0, area: 0 };
    let head = 0;
    let tail = 1;
    queue[0] = start;
    labels[start] = id;
    while (head < tail) {
      const i = queue[head++];
      const x = i % width;
      const y = (i - x) / width;
      group.area += 1;
      group.x0 = Math.min(group.x0, x); group.x1 = Math.max(group.x1, x);
      group.y0 = Math.min(group.y0, y); group.y1 = Math.max(group.y1, y);
      if (x > 0 && !labels[i - 1] && isMember(i - 1)) { labels[i - 1] = id; queue[tail++] = i - 1; }
      if (x < width - 1 && !labels[i + 1] && isMember(i + 1)) { labels[i + 1] = id; queue[tail++] = i + 1; }
      if (y > 0 && !labels[i - width] && isMember(i - width)) { labels[i - width] = id; queue[tail++] = i - width; }
      if (y < height - 1 && !labels[i + width] && isMember(i + width)) { labels[i + width] = id; queue[tail++] = i + width; }
    }
    groups.push(group);
  }
  return { labels, groups };
}

// Keep dark pixels in unbroken straight lines, and measure each line.
function findWallLines(dark, width, height, shortest) {
  const directions = [
    { across: true, lines: height, length: width, at: (line, i) => line * width + i },
    { across: false, lines: width, length: height, at: (line, i) => i * width + line },
  ];
  return directions.flatMap(({ across, lines, length, at }) => {
    const mask = new Uint8Array(width * height);
    for (let line = 0; line < lines; line++) {
      let start = 0;
      for (let i = 0; i <= length; i++) {
        if (i < length && dark[at(line, i)]) continue;
        if (i - start >= shortest) for (let j = start; j < i; j++) mask[at(line, j)] = 1;
        start = i + 1;
      }
    }
    return label((i) => mask[i], width, height).groups.map((g) => ({
      across, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1,
      long: across ? g.x1 - g.x0 + 1 : g.y1 - g.y0 + 1,
      thick: g.area / (across ? g.x1 - g.x0 + 1 : g.y1 - g.y0 + 1),
    }));
  });
}

function typicalThickness(lines) {
  const sorted = [...lines].sort((a, b) => a.thick - b.thick);
  const total = sorted.reduce((sum, line) => sum + line.long, 0);
  let passed = 0;
  return sorted.find((line) => { passed += line.long; return passed >= total / 2; }).thick;
}

function paint(grid, width, { x0, x1, y0, y1 }, value) {
  for (let y = y0; y <= y1; y++) grid.fill(value, y * width + x0, y * width + x1 + 1);
}

// Walk on from each end of each wall until the next wall.
function findOpenings(lines, walls, width, height, widest) {
  const openings = new Map();
  for (const line of lines) {
    const middle = Math.round(line.across ? (line.y0 + line.y1) / 2 : (line.x0 + line.x1) / 2);
    const end = line.across ? width : height;
    const isWall = (i) => walls[line.across ? middle * width + i : i * width + middle];
    for (const step of [-1, 1]) {
      const from = line.across ? [line.x0, line.x1] : [line.y0, line.y1];
      let start = step === 1 ? from[1] + 1 : from[0] - 1;
      while (start >= 0 && start < end && isWall(start)) start += step;
      let stop = start;
      while (stop >= 0 && stop < end && !isWall(stop) && Math.abs(stop - start) <= widest) stop += step;
      const size = Math.abs(stop - start);
      if (stop < 0 || stop >= end || size > widest || size === 0) continue;
      const low = Math.min(start, stop - step);
      const high = Math.max(start, stop - step);
      const half = Math.max(1, Math.round(line.thick / 2));
      const box = line.across
        ? { x0: low, x1: high, y0: Math.max(middle - half, 0), y1: Math.min(middle + half, height - 1) }
        : { x0: Math.max(middle - half, 0), x1: Math.min(middle + half, width - 1), y0: low, y1: high };
      const opening = { across: line.across, size, ...box, x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
      // Both sides of a gap report it, so keep one.
      const twin = [...openings.values()].find((o) => o.across === opening.across
        && Math.hypot(o.x - opening.x, o.y - opening.y) <= line.thick / 2 + 3);
      if (!twin) openings.set(openings.size, opening);
    }
  }
  return [...openings.values()];
}

function countLines(lines, labels, width) {
  const counts = new Map();
  lines.forEach((line) => {
    const id = labels[Math.round((line.y0 + line.y1) / 2) * width + Math.round((line.x0 + line.x1) / 2)];
    counts.set(id, (counts.get(id) ?? 0) + 1);
  });
  return counts;
}

// A page frame is up to four lines around nearly the whole picture. Straightening
// a photo can cut off its corners, which leaves long loose lines.
function removeFrames(walls, lines, width, height) {
  const { labels, groups } = label((i) => walls[i], width, height);
  const counts = countLines(lines, labels, width);
  const isFrame = (g) => {
    const across = (g.x1 - g.x0) / width;
    const down = (g.y1 - g.y0) / height;
    return (counts.get(g.id) <= 4 && across > FRAME && down > FRAME)
      || (counts.get(g.id) === 1 && Math.max(across, down) > LOOSE_LINE);
  };
  const frames = new Set(groups.filter(isFrame).map((g) => g.id));
  const inFrame = (line) => frames.has(
    labels[Math.round((line.y0 + line.y1) / 2) * width + Math.round((line.x0 + line.x1) / 2)]);
  return {
    walls: walls.map((v, i) => (frames.has(labels[i]) ? 0 : v)),
    lines: lines.filter((line) => !inFrame(line)),
  };
}

// Drop legends and scale bars: anything outside the main building's walls.
// The building is the group with the most separate walls.
function keepBuilding(closed, lines, width, height) {
  const { labels, groups } = label((i) => closed[i], width, height);
  if (groups.length === 0) return closed;
  const wallCount = countLines(lines, labels, width);
  const count = (group) => wallCount.get(group.id) ?? 0;
  const main = groups.reduce((a, b) => (count(b) > count(a) ? b : a));
  const inside = new Set(groups.filter((g) => g.x0 >= main.x0 && g.x1 <= main.x1
    && g.y0 >= main.y0 && g.y1 <= main.y1).map((g) => g.id));
  return closed.map((v, i) => (v && inside.has(labels[i]) ? 1 : 0));
}

// The regions on the two sides of an opening.
function sidesOf(opening, labels, width, height) {
  const reach = opening.across ? opening.y1 - opening.y0 + 1 : opening.x1 - opening.x0 + 1;
  const look = (direction) => {
    for (let step = 1; step <= reach * 2; step++) {
      const x = Math.round(opening.x + (opening.across ? 0 : direction * (reach / 2 + step)));
      const y = Math.round(opening.y + (opening.across ? direction * (reach / 2 + step) : 0));
      if (x < 0 || y < 0 || x >= width || y >= height) return OUTSIDE;
      if (labels[y * width + x]) return labels[y * width + x];
    }
    return 0;
  };
  return [look(-1), look(1)];
}

// A blank border is added around the picture, so the first region is the outside.
function findRegions(closed, width, height) {
  const w = width + 2;
  const { labels, groups } = label((i) => {
    const x = (i % w) - 1;
    const y = Math.floor(i / w) - 1;
    return x < 0 || y < 0 || x >= width || y >= height || !closed[y * width + x];
  }, w, height + 2);
  const trimmed = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    trimmed.set(labels.subarray((y + 1) * w + 1, (y + 1) * w + 1 + width), y * width);
  }
  const shift = (g) => ({ ...g, x0: g.x0 - 1, x1: g.x1 - 1, y0: g.y0 - 1, y1: g.y1 - 1 });
  return { labels: trimmed, regions: new Map(groups.map((g) => [g.id, shift(g)])) };
}

// The biggest rectangle of 1s in a grid, using the "largest rectangle in a
// histogram" method: one pass over the grid.
function largestRectangle(grid, width, height) {
  const heights = new Array(width + 1).fill(0);
  let best = { area: 0 };
  for (let y = 0; y < height; y++) {
    const stack = [];
    for (let x = 0; x <= width; x++) {
      if (x < width) heights[x] = grid[y * width + x] ? heights[x] + 1 : 0;
      let left = x;
      while (stack.length && stack.at(-1).height >= heights[x]) {
        const bar = stack.pop();
        const area = bar.height * (x - bar.left);
        if (area > best.area) best = { area, x0: bar.left, x1: x - 1, y0: y - bar.height + 1, y1: y };
        left = bar.left;
      }
      stack.push({ left, height: heights[x] });
    }
  }
  return best;
}

function rectanglesIn(region, labels, width, narrowest) {
  const boxArea = (region.x1 - region.x0 + 1) * (region.y1 - region.y0 + 1);
  if (region.area / boxArea >= RECTANGLE) return [region];
  const w = Math.ceil((region.x1 - region.x0 + 1) / COARSE);
  const h = Math.ceil((region.y1 - region.y0 + 1) / COARSE);
  const grid = new Uint8Array(w * h);
  let left = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = labels[(region.y0 + y * COARSE) * width + region.x0 + x * COARSE] === region.id;
      if (inside) { grid[y * w + x] = 1; left += 1; }
    }
  }
  const smallest = left * 0.05;
  const found = [];
  for (let rect = largestRectangle(grid, w, h); rect.area > smallest; rect = largestRectangle(grid, w, h)) {
    paint(grid, w, rect, 0);
    found.push({
      x0: region.x0 + rect.x0 * COARSE, x1: Math.min(region.x0 + (rect.x1 + 1) * COARSE, region.x1),
      y0: region.y0 + rect.y0 * COARSE, y1: Math.min(region.y0 + (rect.y1 + 1) * COARSE, region.y1),
    });
  }
  const wide = found.filter((r) => Math.min(r.x1 - r.x0, r.y1 - r.y0) >= narrowest);
  return wide.length > 0 ? wide : [region];
}

function joinOpenSpaces(openings, closed, width, height) {
  const { labels, regions } = findRegions(closed, width, height);
  const result = closed.slice();
  const doors = openings.filter((opening) => {
    const [a, b] = sidesOf(opening, labels, width, height);
    if (a === OUTSIDE || b === OUTSIDE) return true;
    const side = (id) => {
      const r = regions.get(id);
      if (!r) return Infinity;
      return opening.across ? r.x1 - r.x0 + 1 : r.y1 - r.y0 + 1;
    };
    if (opening.size < OPEN_SIDE * Math.min(side(a), side(b))) return true;
    paint(result, width, opening, 0);
    return false;
  });
  return { doors, closed: result };
}

export function tracePlan(image) {
  const { width, height } = image;
  const dark = findDarkPixels(image);
  const allLines = findWallLines(dark, width, height, Math.min(width, height) * SHORTEST_WALL);
  if (allLines.length < 4) return null;
  const thickness = typicalThickness(allLines);
  const longest = Math.max(width, height);
  const solidLines = allLines.filter((line) => line.thick >= thickness
    * (line.long < longest * WIDEST_OPENING ? THIN_SHORT_LINE : THIN_LINE));

  const solid = new Uint8Array(width * height);
  solidLines.forEach((line) => {
    for (let y = line.y0; y <= line.y1; y++) {
      for (let x = line.x0; x <= line.x1; x++) if (dark[y * width + x]) solid[y * width + x] = 1;
    }
  });
  const { walls, lines } = removeFrames(solid, solidLines, width, height);
  const found = findOpenings(lines, walls, width, height, longest * WIDEST_OPENING);
  const everythingClosed = walls.slice();
  found.forEach((opening) => paint(everythingClosed, width, opening, 1));
  const building = keepBuilding(everythingClosed, lines, width, height);
  const { doors, closed } = joinOpenSpaces(
    found.filter((o) => building[Math.round(o.y) * width + Math.round(o.x)]), building, width, height);

  const { labels, regions } = findRegions(closed, width, height);
  const links = doors.filter((o) => o.size >= longest * NARROWEST_DOOR)
    .map((o) => ({ ...o, sides: sidesOf(o, labels, width, height) }))
    .filter(({ sides: [a, b] }) => a && b && a !== b);
  const smallest = (longest * SMALLEST_SPACE) ** 2;

  const bigEnough = [...regions.values()].filter((r) => r.id !== OUTSIDE && r.area >= smallest);
  const areas = bigEnough.map((r) => r.area).sort((a, b) => a - b);
  const typicalArea = areas[Math.floor(areas.length / 2)];
  const spaces = bigEnough.filter((region) => {
    // A nook in the outside wall looks like a room with one side missing.
    const own = links.filter((link) => link.sides.includes(region.id));
    const isNook = own.length > 0 && own.every((link) => link.sides.includes(OUTSIDE)
      && (region.area < typicalArea * SMALL_NOOK
        || link.size >= OPEN_SIDE * (link.across ? region.x1 - region.x0 : region.y1 - region.y0)));
    return !isNook;
  }).map((region) => {
    const pieces = rectanglesIn(region, labels, width, longest * NARROWEST_SPACE);
    const [w, h] = [region.x1 - region.x0, region.y1 - region.y0];
    const isLong = Math.max(w, h) / Math.min(w, h) >= LONG_SPACE;
    const half = thickness / 2;
    return {
      id: region.id,
      area: region.area,
      looksLikeHallway: pieces.length > 1 || isLong,
      rectangles: pieces.map((p) => ({
        left: p.x0 - half, top: p.y0 - half, right: p.x1 + half, bottom: p.y1 + half,
      })),
    };
  });
  const known = new Set([OUTSIDE, ...spaces.map((space) => space.id)]);
  const openings = links.filter((link) => link.sides.every((id) => known.has(id)));
  return { width, height, thickness, spaces, openings, labels, outside: OUTSIDE, dark, walls };
}
