// Draws random made-up floor plans whose correct answer is known.
export function createRandom(seed) {
  let state = seed * 0x9e3779b9;
  return () => { // "mulberry32", a small well-known random number generator
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = ['#111111', '#333333', '#555555', '#1f3a5f'];

export function makePlan(seed) {
  const random = createRandom(seed);
  const between = (low, high) => Math.round(low + random() * (high - low));
  const pick = (list) => list[Math.floor(random() * list.length)];
  const [width, height] = [1400, 1050];
  const style = {
    wall: pick([3, 4, 6, 8, 10]), color: pick(COLORS), hall: pick(['#ffffff', '#eeeeee', '#fff3d6']),
    door: pick(['gap', 'leaf', 'arc']), exit: pick(['red', 'green', 'gap']), font: between(15, 22),
    scale: random() < 0.6, frame: random() < 0.3,
  };
  const scale = 20; // pixels per meter
  const spaces = [];
  const doors = [];
  const exits = [];
  const [left, right] = [between(90, 150), between(1200, 1300)];
  const top = between(330, 400);
  const bottom = top + between(50, 72);
  let number = between(1, 30) * 10;
  const add = (space) => { spaces.push(space); return space; };
  const roomName = () => { number += 1; return `Room ${number}`; };

  const row = (from, to, wallY, up) => {
    let x = from;
    while (to - x > 90) {
      const wide = to - x < 260 ? to - x : between(120, 230);
      const tall = between(120, 170);
      const special = random() < 0.2 ? pick(['Library', 'Gym', 'Office', 'Cafeteria', 'Storage']) : null;
      const used = spaces.some((s) => s.name === special);
      const name = special && !used ? special : roomName();
      const kind = { Library: 'shared', Gym: 'shared', Cafeteria: 'shared', Office: 'small', Storage: 'small' }[name] ?? 'classroom';
      add({ name, kind, left: x, right: x + wide, top: up ? wallY - tall : wallY, bottom: up ? wallY : wallY + tall });
      doors.push({ x: between(x + 30, x + wide - 30), y: wallY, double: random() < 0.2, side: up ? -1 : 1 });
      x += wide;
    }
  };

  add({ name: 'Main hall', kind: 'hallway', left, right, top, bottom });
  row(left, right, top, true);
  if (random() < 0.6) {
    const x = between(left + 280, right - 340);
    const wide = between(50, 70);
    const end = bottom + between(330, 420);
    add({ name: '', kind: 'hallway', left: x, right: x + wide, top: bottom, bottom: end });
    row(left, x, bottom, false);
    row(x + wide, right, bottom, false);
    for (const [side, sign] of [[x, -1], [x + wide, 1]]) {
      let y = bottom + 180;
      while (end - y > 90) {
        const tall = end - y < 220 ? end - y : between(100, 140);
        const wideRoom = between(130, 190);
        add({ name: roomName(), kind: 'classroom', left: sign < 0 ? side - wideRoom : side, right: sign < 0 ? side : side + wideRoom, top: y, bottom: y + tall });
        doors.push({ x: side, y: between(y + 30, y + tall - 30), double: false, side: sign, upright: true });
        y += tall;
      }
    }
    exits.push({ x: x + wide / 2, y: end, label: [x + wide / 2, end + 34] });
  } else {
    row(left, right, bottom, false);
  }
  const middle = (top + bottom) / 2;
  exits.push({ x: left, y: middle, upright: true, label: [left - 45, middle] });
  exits.push({ x: right, y: middle, upright: true, label: [right + 45, middle] });
  const words = ['yes', 'no'];
  const finished = exits.map((e) => ({ ...e, step_free: pick(words) }));
  return { seed, width, height, style, scale, spaces, doors, exits: finished };
}

// Everything the simple test picture needs, as filled rectangles.
export function rectanglesFor({ style, spaces, doors, exits, width, height }) {
  const half = style.wall / 2;
  const outline = (s, color) => [
    [s.left - half, s.top - half, s.right - s.left + style.wall, style.wall, color],
    [s.left - half, s.bottom - half, s.right - s.left + style.wall, style.wall, color],
    [s.left - half, s.top - half, style.wall, s.bottom - s.top + style.wall, color],
    [s.right - half, s.top - half, style.wall, s.bottom - s.top + style.wall, color],
  ];
  const halls = spaces.filter((s) => s.kind === 'hallway');
  const across = (item, size, color, extra = 0) => (item.upright
    ? [item.x - half - extra, item.y - size / 2, style.wall + extra * 2, size, color]
    : [item.x - size / 2, item.y - half - extra, size, style.wall + extra * 2, color]);
  const openHall = halls.slice(1).map((h) =>
    [h.left + half, h.top - half, h.right - h.left - style.wall, style.wall, style.hall]);
  const leaves = style.door === 'gap' ? [] : doors.map((d) => {
    const size = d.double ? 36 : 20;
    return d.upright
      ? [d.side > 0 ? d.x : d.x - size, d.y - size / 2, size, 1.5, style.color]
      : [d.x - size / 2, d.side > 0 ? d.y : d.y - size, 1.5, size, style.color];
  });
  const exitColor = { red: '#d62222', green: '#13a24a', gap: '#ffffff' }[style.exit];
  return [
    [0, 0, width, height, '#ffffff'],
    ...halls.map((h) => [h.left, h.top, h.right - h.left, h.bottom - h.top, style.hall]),
    ...spaces.flatMap((s) => outline(s, style.color)),
    ...openHall,
    ...doors.map((d) => across(d, d.double ? 36 : 20, '#ffffff', 0.6)),
    ...leaves,
    ...exits.map((e) => across(e, 36, exitColor, 0.6)),
    ...(style.frame ? [[20, 20, width - 40, 3, '#111111'], [20, height - 23, width - 40, 3, '#111111'],
      [20, 20, 3, height - 40, '#111111'], [width - 23, 20, 3, height - 40, '#111111']] : []),
  ];
}

export function drawPixels(plan) {
  const { width, height } = plan;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y, w, h, color] of rectanglesFor(plan)) {
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let py = Math.round(y); py < Math.round(y + h); py++) {
      for (let px = Math.round(x); px < Math.round(x + w); px++) {
        const i = (py * width + px) * 4;
        [data[i], data[i + 1], data[i + 2]] = rgb;
      }
    }
  }
  return { data, width, height };
}

export function drawSvg(plan) {
  const { width, height, style, spaces, doors, exits, scale } = plan;
  const text = (x, y, words, size = style.font, color = '#111') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${color}">${words}</text>`;
  const arcs = style.door !== 'arc' ? '' : doors.map((d) => {
    const size = d.double ? 36 : 20;
    const path = d.upright
      ? `M${d.x + d.side * size} ${d.y - size / 2} Q${d.x + d.side * size} ${d.y + size / 2} ${d.x} ${d.y + size / 2}`
      : `M${d.x - size / 2} ${d.y + d.side * size} Q${d.x + size / 2} ${d.y + d.side * size} ${d.x + size / 2} ${d.y}`;
    return `<path d="${path}" fill="none" stroke="${style.color}" stroke-width="1.5"/>`;
  }).join('');
  const bar = 10 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica, Arial, sans-serif">
${rectanglesFor(plan).map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')}${arcs}
${text(420, 90, `Test School ${plan.seed}`, 30)}
${spaces.filter((s) => s.name).map((s) => text((s.left + s.right) / 2, (s.top + s.bottom) / 2 + 6, s.name)).join('')}
${exits.map((e) => text(...e.label, 'EXIT', 16, '#d22') + text(e.label[0], e.label[1] + 18, e.step_free === 'yes' ? 'ramp' : 'stairs', 15, '#d22')).join('')}
${style.scale ? `<rect x="1080" y="960" width="${bar}" height="3" fill="#111"/>${text(1080 + bar / 2, 990, '10 meters', 18)}` : ''}</svg>`;
}

const overlap = (a, b) => {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (w <= 0 || h <= 0) return 0;
  const area = (r) => (r.right - r.left) * (r.bottom - r.top);
  return (w * h) / (area(a) + area(b) - w * h);
};

// Compare a reading with the correct answer. Each real item can be matched once.
export function score(plan, reading) {
  const match = (real, found, isSame) => {
    const left = [...found];
    const pairs = real.flatMap((item) => {
      const i = left.findIndex((other) => isSame(item, other));
      return i < 0 ? [] : [[item, left.splice(i, 1)[0]]];
    });
    return { real: real.length, right: pairs.length, extra: left.length, pairs };
  };
  const rooms = (list) => list.filter((s) => s.kind !== 'hallway');
  const close = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 25;
  const matched = match(rooms(plan.spaces), rooms(reading.spaces), (a, b) => overlap(a, b) > 0.75);
  return {
    rooms: matched,
    names: { real: matched.real, right: matched.pairs.filter(([a, b]) => a.name === b.name).length },
    doors: match(plan.doors, reading.doors, close),
    exits: match(plan.exits, reading.exits, close),
    steps: { real: plan.exits.length, right: match(plan.exits, reading.exits, (a, b) => close(a, b) && a.step_free === b.step_free).right },
  };
}
