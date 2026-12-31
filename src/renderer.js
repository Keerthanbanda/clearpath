// Draws the school like the evacuation maps on school walls: black walls,
// green escape routes, and running-man signs at the exits.
import { FLOOR, WALL } from './school.js';
import { isStill } from './motion-setting.js';
import { CrowdView } from './crowd-view.js';
import { walkingPath } from './routes.js';
import { SIGN_GREEN, SIGN_RED, drawSign } from './signs.js';

const LABEL_SHARE = 62; // label height is this fraction of the map's longer side
const SIDE_MARGIN = 5; // space around the school for exit signs, in label heights
const END_MARGIN = 3.6;
const SIGN = 2.5; // sign size, in label heights
const COLORS = {
  room: '#fff9f0', hallway: '#dbe3d2', wall: '#202822', label: '#4f574c',
  open: SIGN_GREEN, blocked: SIGN_RED, walk: '#202822', chair: '#b27d1e',
};
export class Renderer {
  constructor(canvas, school) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.setSchool(school);
  }

  get stillPictures() {
    return this.forPrint || isStill();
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
    this.fire = [];
    this.reset();
    this.resize();
  }

  reset() {
    this.crowd = new CrowdView(this.school);
  }

  // Use the largest size that fits the space around the map.
  resize(ratio = window.devicePixelRatio || 1) {
    this.canvas.style.height = '0'; // so the old size doesn't affect the space we measure
    const space = this.canvas.parentElement.getBoundingClientRect();
    if (space.width === 0) return;
    const shape = this.fullWidth / this.fullHeight;
    const width = space.height > 0 ? Math.min(space.width, space.height * shape) : space.width;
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
  setPlanChanges(changes, routeSchool = this.school) {
    this.changes = changes;
    this.paths = changes.map(({ room, to }) => walkingPath(routeSchool, room,
      this.school.exits.find((exit) => exit.name === to).id));
  }

  draw(simulation, closedExits, simulatedSeconds, now) {
    const c = this.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.scale, 0, 0, this.scale, this.marginX * this.scale, this.marginY * this.scale);

    this.drawStrips((strip) => strip.color !== COLORS.wall);
    this.crowd.update(simulation, simulatedSeconds);
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.crowd.heatPicture(), 0, 0, this.school.width, this.school.height);
    this.drawStrips((strip) => strip.color === COLORS.wall);
    this.drawPaths(simulation.seconds > 0 ? 0.35 : 1, now);
    this.drawFire(now);
    this.drawStudents(simulation.students);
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

  drawFire(now) {
    const c = this.context;
    for (const cell of this.fire) {
      const flicker = this.stillPictures ? 0.5 : 0.5 + 0.5 * Math.sin(now / 130 + cell * 1.7);
      c.fillStyle = `rgb(255, ${Math.round(90 + flicker * 110)}, 30)`;
      c.fillRect(cell % this.school.width, Math.floor(cell / this.school.width), 1.04, 1.04);
    }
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

  drawStudents(students) {
    const c = this.context;
    for (const s of students) {
      if (s.status === 'safe') continue;
      const at = this.crowd.places.get(s.id);
      c.fillStyle = s.status === 'stranded' ? COLORS.blocked
        : s.wheelchair ? COLORS.chair : COLORS.walk;
      c.beginPath();
      c.arc(at.x, at.y, s.wheelchair ? 1 : 0.46, 0, Math.PI * 2);
      c.fill();
      if (s.wheelchair) {
        c.strokeStyle = '#fff9f0';
        c.lineWidth = 0.35;
        c.stroke();
      }
    }
  }

  drawYouAreHere(room) {
    const c = this.context;
    const [x, y] = [room.x + room.w / 2, room.y + room.h / 2];
    c.fillStyle = COLORS.chair;
    c.strokeStyle = '#fff9f0';
    c.lineWidth = this.labelSize * 0.3;
    c.beginPath();
    c.arc(x, y, this.labelSize * 0.8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    this.setFont(800, 1.15);
    c.lineWidth = this.labelSize * 0.5;
    c.strokeText('You are here', x, y + this.labelSize * 1.9);
    c.fillText('You are here', x, y + this.labelSize * 1.9);
  }

  drawExits(closedExits) {
    const c = this.context;
    const size = this.labelSize * SIGN;
    for (const exit of this.school.exits) {
      const blocked = closedExits.has(exit.id);
      c.fillStyle = blocked ? COLORS.blocked : COLORS.open;
      c.fillRect(exit.x, exit.y, exit.w, exit.h);

      const sign = this.signPosition(exit);
      drawSign(c, { ...sign, size, blocked, facingLeft: exit.side === 'left' });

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

  setFont(weight, size) {
    this.context.font = `${weight} ${this.labelSize * size}px Figtree, sans-serif`;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
  }
}
