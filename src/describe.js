// Combines the traced walls with the words found in the picture, and describes
// the plan in the same format the map editor uses.
const TYPICAL_ROOM_METERS = 8; // a classroom is about this wide
const METERS_PER_FOOT = 0.3048;
const NARROWEST_HALL_METERS = 2;
const DOUBLE_DOOR_METERS = 1.5;
const SURE = 50; // the text reader's confidence, out of 100
const VERY_SURE = 75; // names below this are marked for a person to check
const LONGEST_SCALE_BAR = 0.6; // of the picture's width: anything longer is a page frame
const DOOR_SWING = 1.2; // times the door's width
const LONGEST_FAKE_WORD = 3; // letters a door swing can be mistaken for
const NEAR = 0.07; // of the picture's longer side
const KINDS = [
  ['hallway', /\b(hall|hallway|corridor|lobby|foyer|passage)\b/i],
  ['shared', /\b(gym|gymnasium|cafeteria|library|auditorium|commons|theater|canteen)\b/i],
  ['small', /\b(office|restrooms?|toilets?|wc|storage|closet|janitor|nurse|boys|girls|kitchen)\b/i],
];
const SCALE = /(\d+(?:\.\d+)?)\s*(meters?|metres?|m|feet|foot|ft)\b/i;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const centerX = (w) => (w.x0 + w.x1) / 2;
const centerY = (w) => (w.y0 + w.y1) / 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function regionAt(trace, x, y) {
  const [px, py] = [Math.round(x), Math.round(y)];
  const inside = px >= 0 && py >= 0 && px < trace.width && py < trace.height;
  return inside ? trace.labels[py * trace.width + px] : trace.outside;
}

// The curved line of a door swing can look like a few letters.
function isDoorSwing(trace, word) {
  if (word.text.length > LONGEST_FAKE_WORD) return false;
  const at = { x: centerX(word), y: centerY(word) };
  return trace.openings.some((o) => !o.sides.includes(trace.outside)
    && distance(o, at) < o.size * DOOR_SWING);
}

function nameFor(space, words) {
  const text = words.filter((w) => w.region === space.id && !/^exit/i.test(w.text))
    .sort((a, b) => (Math.abs(centerY(a) - centerY(b)) < (a.y1 - a.y0) / 2
      ? a.x0 - b.x0 : centerY(a) - centerY(b)))
    .map((w) => w.text.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '')).join(' ').slice(0, 40).trim();
  return /^\d+\w?$/.test(text) ? `Room ${text}` : text;
}

const kindFromName = (name) => KINDS.find(([, pattern]) => pattern.test(name))?.[0];

function kindFor(space, name, typicalArea) {
  const named = kindFromName(name);
  if (named) return named;
  if (space.looksLikeHallway && !name) return 'hallway';
  if (space.area > typicalArea * 2.2) return 'shared';
  return space.area < typicalArea * 0.35 ? 'small' : 'classroom';
}

// Find a label such as "10 meters", then measure the line drawn beside it.
function printedScale(trace, words) {
  for (const word of words) {
    const next = words.find((w) => w !== word && Math.abs(centerY(w) - centerY(word)) < 10
      && w.x0 >= word.x1 && w.x0 - word.x1 < (word.y1 - word.y0) * 2);
    const match = SCALE.exec(`${word.text} ${next?.text ?? ''}`);
    if (!match || word.region !== trace.outside) continue;
    const height = word.y1 - word.y0;
    const middle = (word.x0 + (next?.x1 ?? word.x1)) / 2;
    const pixels = longestLineNear(trace, middle, word.y0 - height * 3, word.y1 + height * 3);
    const meters = Number(match[1]) * (/^f/i.test(match[2]) ? METERS_PER_FOOT : 1);
    if (pixels > height * 2 && meters > 0) return meters / pixels;
  }
  return null;
}

function longestLineNear({ dark, width, height }, x, top, bottom) {
  let longest = 0;
  for (let y = Math.max(0, Math.round(top)); y <= Math.min(height - 1, bottom); y++) {
    const isDark = (i) => i >= 0 && i < width && dark[y * width + i];
    if (!isDark(Math.round(x))) continue;
    let left = Math.round(x);
    let right = left;
    while (isDark(left - 1)) left -= 1;
    while (isDark(right + 1)) right += 1;
    const length = right - left + 1;
    if (length < width * LONGEST_SCALE_BAR) longest = Math.max(longest, length);
  }
  return longest;
}

function wordsNear(words, point, reach) {
  return words.filter((w) => distance({ x: centerX(w), y: centerY(w) }, point) < reach)
    .map((w) => w.text).join(' ');
}

function stepFree(text) {
  if (/ramp|step-?free|level|accessible/i.test(text)) return 'yes';
  return /stairs?|steps/i.test(text) ? 'no' : 'unknown';
}

// An "EXIT" label with no gap beside it: use the closest outside wall.
function closestOutsideWall(trace, point, reach) {
  const startsOutside = regionAt(trace, point.x, point.y) === trace.outside;
  const known = new Set(trace.spaces.map((s) => s.id));
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let step = 1; step < reach; step++) {
      const region = regionAt(trace, point.x + dx * step, point.y + dy * step);
      const crossed = startsOutside ? known.has(region) : region === trace.outside;
      if (crossed) {
        return {
          x: point.x + dx * (step - trace.thickness / 2),
          y: point.y + dy * (step - trace.thickness / 2),
          step,
        };
      }
      if (!startsOutside && region && region !== regionAt(trace, point.x, point.y)) break;
    }
  }
  return null;
}

function findExits(trace, words, spaceName) {
  const reach = Math.max(trace.width, trace.height) * NEAR;
  const gaps = trace.openings.filter((o) => o.sides.includes(trace.outside))
    .map((o) => ({ x: o.x, y: o.y, inside: o.sides.find((id) => id !== trace.outside) }));
  const labels = words.filter((w) => /^exit/i.test(w.text))
    .map((w) => ({ x: centerX(w), y: centerY(w) }))
    .filter((point) => !gaps.some((gap) => distance(gap, point) < reach))
    .map((point) => closestOutsideWall(trace, point, reach)).filter(Boolean);
  const box = {
    x: (Math.min(...trace.spaces.flatMap((s) => s.rectangles.map((r) => r.left)))
      + Math.max(...trace.spaces.flatMap((s) => s.rectangles.map((r) => r.right)))) / 2,
    y: (Math.min(...trace.spaces.flatMap((s) => s.rectangles.map((r) => r.top)))
      + Math.max(...trace.spaces.flatMap((s) => s.rectangles.map((r) => r.bottom)))) / 2,
  };
  return [...gaps, ...labels].map((exit) => {
    const [dx, dy] = [exit.x - box.x, exit.y - box.y];
    const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'East' : 'West') : (dy > 0 ? 'South' : 'North');
    const room = spaceName.get(exit.inside);
    const steps = stepFree(wordsNear(words, exit, reach));
    return {
      name: room ? `${room} exit` : `${side} exit`,
      x: exit.x, y: exit.y, step_free: steps,
      check: steps === 'unknown' ? 'The plan doesn’t say if it has steps.' : null,
    };
  });
}

export function describePlan(trace, allWords) {
  const nothing = {
    is_floor_plan: false, building_width_meters: 0, width_source: 'estimate',
    spaces: [], doors: [], exits: [], unsure_about: [],
  };
  if (!trace || trace.spaces.length < 2) return nothing;

  const words = allWords.filter((w) => w.confidence >= SURE && /[a-z0-9]/i.test(w.text))
    .filter((w) => !isDoorSwing(trace, w))
    .map((w) => ({ ...w, region: regionAt(trace, centerX(w), centerY(w)) }));
  const rooms = trace.spaces.filter((s) => !s.looksLikeHallway);
  const typicalArea = median((rooms.length ? rooms : trace.spaces).map((s) => s.area));
  const notes = [];
  let unnamed = 0;
  let hallways = 0;
  const named = trace.spaces.map((space) => {
    const read = nameFor(space, words);
    const kind = kindFor(space, read, typicalArea);
    const name = read || (kind === 'hallway' ? `Hallway ${++hallways}` : `Unnamed room ${++unnamed}`);
    const isShaky = words.some((w) => w.region === space.id && w.confidence < VERY_SURE);
    const oddShape = kind !== 'hallway' && space.rectangles.length > 1;
    const check = !read && kind !== 'hallway' ? 'Its name couldn’t be read.' : isShaky ? 'The name was hard to read.' : oddShape ? 'It isn’t a simple rectangle.' : null;
    if (oddShape) {
      notes.push(`${name} isn’t a simple rectangle, so only its largest part is shown.`);
    }
    return { ...space, kind, name, check };
  });
  if (unnamed > 0) notes.push(`${unnamed} room name${unnamed === 1 ? '' : 's'} couldn’t be read.`);

  const pieces = named.flatMap(({ name, kind, check, rectangles }) =>
    (kind === 'hallway' ? rectangles : rectangles.slice(0, 1)).map((r) => ({ name, kind, check, ...r })));
  const width = Math.max(...pieces.map((s) => s.right)) - Math.min(...pieces.map((s) => s.left));
  const scale = printedScale(trace, words);
  const metersPerPixel = scale ?? TYPICAL_ROOM_METERS / Math.sqrt(typicalArea);
  // Slivers left over from splitting a hallway are too narrow to walk in.
  const spaces = pieces.filter((s) => s.kind !== 'hallway'
    || Math.min(s.right - s.left, s.bottom - s.top) * metersPerPixel >= NARROWEST_HALL_METERS);

  const known = new Map(named.map((s) => [s.id, s]));
  const doors = trace.openings.filter(({ sides: [a, b] }) => known.has(a) && known.has(b)
    && !(known.get(a).kind === 'hallway' && known.get(b).kind === 'hallway'))
    .map((o) => ({ x: o.x, y: o.y, double: o.size * metersPerPixel >= DOUBLE_DOOR_METERS }));
  const roomNames = new Map(named.filter((s) => s.kind !== 'hallway').map((s) => [s.id, s.name]));
  return {
    is_floor_plan: true,
    building_width_meters: width * metersPerPixel,
    width_source: scale ? 'printed_scale' : 'estimate',
    spaces, doors, exits: findExits(trace, words, roomNames), unsure_about: notes,
  };
}
