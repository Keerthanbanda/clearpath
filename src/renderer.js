// Draws the school like the evacuation maps on school walls: black walls,
// green escape routes, and running-man signs at the exits.
import { FLOOR, WALL } from './school.js';
import { getRoutes } from './routes.js';

const LABEL_SHARE = 62; // label height is this fraction of the map's longer side
const SIDE_MARGIN = 5; // space around the school for exit signs, in label heights
const END_MARGIN = 3.6;
const SIGN = 2.5; // sign size, in label heights
const HEAT_FADE_PER_SECOND = 0.35;
const HEAT_FULL = 5; // person-seconds of waiting that turns a cell fully red
const COLORS = {
  room: '#ffffff', hallway: '#c9ecd7', wall: '#14201b', label: '#4d5a53',
  open: '#00784a', blocked: '#cf2a1e', walk: '#14201b', chair: '#0b57b7',
};
const RUNNER = new Path2D('M13.4 8.2 11 13.6l3.7 2.6-1 4.6M11 13.6 9 17.4l-4.6.5M13.4 8.2l3.4 3.2 3.4-1M13.4 8.2 9 8.6 7.4 12.2');
const CROSS = new Path2D('M6.5 6.5l11 11M17.5 6.5l-11 11');

// The neighbor that is closest to the exit.
function nextCell(neighbors, cell, distance) {
  return neighbors[cell].reduce((best, next) =>
    (distance[next.cell] < distance[best] ? next.cell : best), cell);
}

export class Renderer {
  constructor(canvas, school) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.heatPicture = document.createElement('canvas');
    this.stillPictures = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.setSchool(school);
  }

  setSchool(school) {
    this.school = school;
    this.labelSize = Math.max(school.width, school.height) / LABEL_SHARE;
    this.marginX = this.labelSize * SIDE_MARGIN;
    this.marginY = this.labelSize * END_MARGIN;
    this.fullWidth = school.width + this.marginX * 2;
    this.fullHeight = school.height + this.marginY * 2;
    this.building = this.findStrips();
    this.changes = [];
    this.paths = [];
    Object.assign(this.heatPicture, { width: school.width, height: school.height });
    this.reset();
    this.resize();
  }

  reset() {
    this.heat = new Float32Array(this.school.cells.length);
    this.lastWaiting = new Float64Array(this.school.cells.length);
    this.drawn = new Map(); // where each dot was last drawn, for smooth motion
  }

  // Use the largest size that fits the space around the map.
  resize() {
    this.canvas.style.height = '0'; // so the old size doesn't affect the space we measure
    const space = this.canvas.parentElement.getBoundingClientRect();
    if (space.width === 0) return;
    const shape = this.fullWidth / this.fullHeight;
    const width = space.height > 0 ? Math.min(space.width, space.height * shape) : space.width;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${width / shape}px`;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round((width / shape) * ratio);
    this.scale = this.canvas.width / this.fullWidth;
  }

  // Group cells into horizontal strips. Walls are only drawn next to a space,
  // so the outside of the building stays empty.
  findStrips() {
    const { width, height, cells, rooms } = this.school;
    const isSpace = (x, y) => x >= 0 && y >= 0 && x < width && y < height
      && cells[y * width + x] !== WALL;
    const inRoom = new Uint8Array(cells.length);
    rooms.forEach((r) => {
      for (let y = r.y; y < r.y + r.h; y++) inRoom.fill(1, y * width + r.x, y * width + r.x + r.w);
    });
    const colorAt = (x, y) => {
      const cell = y * width + x;
      if (cells[cell] === FLOOR) return inRoom[cell] ? COLORS.room : COLORS.hallway;
      if (cells[cell] !== WALL) return COLORS.hallway;
      const besideSpace = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isSpace(x + dx, y + dy)));
      return besideSpace ? COLORS.wall : null;
    };
    const strips = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = colorAt(x, y);
        const start = x;
        while (x + 1 < width && colorAt(x + 1, y) === color) x++;
        if (color) strips.push({ color, x: start, y, w: x - start + 1 });
      }
    }
    return strips;
  }

  toCells(clientX, clientY) {
    const box = this.canvas.getBoundingClientRect();
    const cellSize = box.width / this.fullWidth;
    return {
      x: (clientX - box.left) / cellSize - this.marginX,
      y: (clientY - box.top) / cellSize - this.marginY,
    };
  }

  exitAt(clientX, clientY) {
    const { x, y } = this.toCells(clientX, clientY);
    const reach = this.labelSize * SIGN * 0.9;
    return this.school.exits.find((exit) => {
      const sign = this.signPosition(exit);
      const onSign = Math.abs(x - sign.x) < reach && Math.abs(y - sign.y) < reach;
      return onSign || (x >= exit.x - 1 && x <= exit.x + exit.w + 1
        && y >= exit.y - 1 && y <= exit.y + exit.h + 1);
    });
  }

  signPosition(exit) {
    const beside = exit.side === 'left' || exit.side === 'right';
    const away = beside ? this.marginX / 2 : this.labelSize * (SIGN / 2 + 0.5);
    const middle = { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 };
    const [dx, dy] = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }[exit.side];
    return {
      x: middle.x + dx * (away + exit.w / 2), y: middle.y + dy * (away + exit.h / 2),
    };
  }

  // Trace the way from each reassigned room to its new exit.
  setPlanChanges(changes) {
    const { width, rooms, exits } = this.school;
    const { neighbors, toExit } = getRoutes(this.school);
    this.changes = changes;
    this.paths = changes.map(({ room, to }) => {
      const start = rooms.find((r) => r.name === room);
      const distance = toExit.get(exits.find((e) => e.name === to).id);
      let cell = Math.floor(start.y + start.h / 2) * width + Math.floor(start.x + start.w / 2);
      const points = [];
      while (distance[cell] > 0 && points.length < distance.length) {
        points.push({ x: (cell % width) + 0.5, y: Math.floor(cell / width) + 0.5 });
        const next = nextCell(neighbors, cell, distance);
        if (next === cell) break;
        cell = next;
      }
      return points;
    });
  }

  draw(simulation, closedExits, simulatedSeconds, now) {
    const c = this.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.scale, 0, 0, this.scale, this.marginX * this.scale, this.marginY * this.scale);

    this.drawStrips((strip) => strip.color !== COLORS.wall);
    this.updateHeat(simulation.waiting, simulatedSeconds);
    this.drawHeat();
    this.drawStrips((strip) => strip.color === COLORS.wall);
    this.drawPaths(simulation.seconds > 0 ? 0.35 : 1, now);
    this.drawStudents(simulation.students, simulatedSeconds);
    this.drawRoomNames();
    this.drawExits(closedExits);
  }

  drawStrips(include) {
    for (const strip of this.building) {
      if (!include(strip)) continue;
      this.context.fillStyle = strip.color;
      this.context.fillRect(strip.x, strip.y, strip.w + 0.04, 1.04);
    }
  }

  updateHeat(waiting, simulatedSeconds) {
    const keep = Math.exp(-HEAT_FADE_PER_SECOND * simulatedSeconds);
    for (let i = 0; i < waiting.length; i++) {
      this.heat[i] = this.heat[i] * keep + waiting[i] - this.lastWaiting[i];
      this.lastWaiting[i] = waiting[i];
    }
  }

  // One pixel per cell, stretched over the map so the edges blur softly.
  drawHeat() {
    const { width, height } = this.school;
    const small = this.heatPicture.getContext('2d');
    const pixels = small.createImageData(width, height);
    this.heat.forEach((value, i) => {
      if (value < 0.1) return;
      const strength = Math.min(value / HEAT_FULL, 1);
      pixels.data.set([255 - 30 * strength, 150 - 105 * strength, 40, 60 + 170 * strength], i * 4);
    });
    small.putImageData(pixels, 0, 0);
    this.context.imageSmoothingQuality = 'high';
    this.context.drawImage(this.heatPicture, 0, 0, width, height);
  }

  drawPaths(strength, now) {
    const c = this.context;
    c.save();
    c.globalAlpha = strength;
    c.strokeStyle = COLORS.open;
    c.lineWidth = this.labelSize * 0.34;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash([this.labelSize * 0.7, this.labelSize * 0.8]);
    c.lineDashOffset = this.stillPictures ? 0 : -(now / 1000) * this.labelSize * 1.5;
    this.paths.forEach((points) => {
      c.beginPath();
      points.forEach(({ x, y }, i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    });
    c.restore();
  }

  drawRoomNames() {
    const c = this.context;
    const moved = new Set(this.changes.map((change) => change.room));
    for (const room of this.school.rooms) {
      c.fillStyle = moved.has(room.name) ? COLORS.open : COLORS.label;
      this.setFont(moved.has(room.name) ? 800 : 600, 1);
      // A white outline keeps the name readable on top of a crowd.
      const place = [room.name, room.x + room.w / 2, room.y + room.h * 0.3, room.w * 0.92];
      c.strokeStyle = COLORS.room;
      c.lineWidth = this.labelSize * 0.35;
      c.lineJoin = 'round';
      c.strokeText(...place);
      c.fillText(...place);
    }
  }

  drawStudents(students, simulatedSeconds) {
    const { width } = this.school;
    const c = this.context;
    const glide = 1 - Math.exp(-5 * simulatedSeconds);
    for (const s of students) {
      if (s.status === 'safe') continue;
      const x = (s.cell % width) + 0.5;
      const y = Math.floor(s.cell / width) + 0.5;
      const old = this.drawn.get(s.id) ?? { x, y };
      const at = { x: old.x + (x - old.x) * glide, y: old.y + (y - old.y) * glide };
      this.drawn.set(s.id, at);

      c.fillStyle = s.status === 'stranded' ? COLORS.blocked
        : s.wheelchair ? COLORS.chair : COLORS.walk;
      c.beginPath();
      c.arc(at.x, at.y, s.wheelchair ? 1 : 0.46, 0, Math.PI * 2);
      c.fill();
      if (s.wheelchair) {
        c.strokeStyle = '#fff';
        c.lineWidth = 0.35;
        c.stroke();
      }
    }
  }

  drawExits(closedExits) {
    const c = this.context;
    const size = this.labelSize * SIGN;
    for (const exit of this.school.exits) {
      const blocked = closedExits.has(exit.id);
      const color = blocked ? COLORS.blocked : COLORS.open;
      c.fillStyle = color;
      c.fillRect(exit.x, exit.y, exit.w, exit.h);

      const sign = this.signPosition(exit);
      c.beginPath();
      c.roundRect(sign.x - size / 2, sign.y - size / 2, size, size, size * 0.12);
      c.fill();
      this.drawSymbol(sign, size, blocked, exit.side === 'left');

      const beside = exit.side === 'top' || exit.side === 'bottom';
      const label = beside
        ? { x: sign.x + size * 0.7, y: sign.y, align: 'left', width: Infinity }
        : { x: sign.x, y: sign.y + size * 0.85, align: 'center', width: this.marginX * 0.95 };
      this.setFont(800, 1);
      c.textAlign = label.align;
      const text = beside && blocked ? `${exit.name} is blocked` : exit.name;
      if (beside) c.fillText(text, label.x, label.y);
      else c.fillText(text, label.x, label.y, label.width);
    }
  }

  drawSymbol(center, size, blocked, facingLeft) {
    const c = this.context;
    const unit = size / 24;
    c.save();
    c.translate(center.x, center.y);
    c.scale(facingLeft ? -unit : unit, unit);
    c.translate(-12, -12);
    c.strokeStyle = '#fff';
    c.fillStyle = '#fff';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = blocked ? 3.4 : 2.4;
    c.stroke(blocked ? CROSS : RUNNER);
    if (!blocked) {
      c.beginPath();
      c.arc(14.8, 4.6, 2.1, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  setFont(weight, size) {
    this.context.font = `${weight} ${this.labelSize * size}px Overpass, sans-serif`;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
  }
}
