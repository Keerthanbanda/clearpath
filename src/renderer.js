import { WALL } from './school.js';

const MARGIN = 4; // cells of space around the school, for exit labels
const HEAT_FADE_PER_SECOND = 0.35;
const HEAT_FULL = 5; // person-seconds of waiting that turns a cell fully red
const COLORS = {
  floor: '#f4f8f6', wall: '#3d5249', label: '#5b6e65',
  open: '#00704a', blocked: '#c4261d',
  walk: '#14231d', chair: '#1557c0', stranded: '#c4261d',
};

export class Renderer {
  constructor(canvas, school) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.school = school;
    this.reset();
    this.resize();
  }

  reset() {
    this.heat = new Float32Array(this.school.cells.length);
    this.lastWaiting = new Float64Array(this.school.cells.length);
    this.drawn = new Map(); // where each dot was last drawn, for smooth motion
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.scale = this.canvas.width / (this.school.width + MARGIN * 2);
  }

  exitAt(clientX, clientY) {
    const box = this.canvas.getBoundingClientRect();
    const cellSize = box.width / (this.school.width + MARGIN * 2);
    const x = (clientX - box.left) / cellSize - MARGIN;
    const y = (clientY - box.top) / cellSize - MARGIN;
    const reach = 4;
    return this.school.exits.find((e) =>
      x >= e.x - reach && x <= e.x + e.w + reach && y >= e.y - reach && y <= e.y + e.h + reach);
  }

  draw(simulation, closedExits, planChanges, simulatedSeconds) {
    const c = this.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.scale, 0, 0, this.scale, MARGIN * this.scale, MARGIN * this.scale);

    this.drawBuilding();
    this.updateHeat(simulation.waiting, simulatedSeconds);
    this.drawHeat();
    this.drawRoomNames(planChanges);
    this.drawStudents(simulation.students, simulatedSeconds);
    this.drawExits(closedExits);
  }

  drawBuilding() {
    const { width, height, cells } = this.school;
    const c = this.context;
    c.fillStyle = COLORS.floor;
    c.fillRect(0, 0, width, height);
    c.fillStyle = COLORS.wall;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (cells[y * width + x] !== WALL) continue;
        const start = x;
        while (x + 1 < width && cells[y * width + x + 1] === WALL) x++;
        c.fillRect(start, y, x - start + 1, 1.04);
      }
    }
  }

  updateHeat(waiting, simulatedSeconds) {
    const keep = Math.exp(-HEAT_FADE_PER_SECOND * simulatedSeconds);
    for (let i = 0; i < waiting.length; i++) {
      this.heat[i] = this.heat[i] * keep + waiting[i] - this.lastWaiting[i];
      this.lastWaiting[i] = waiting[i];
    }
  }

  drawHeat() {
    const { width } = this.school;
    const c = this.context;
    this.heat.forEach((value, cell) => {
      if (value < 0.1) return;
      c.fillStyle = `rgba(232, 60, 40, ${Math.min(value / HEAT_FULL, 1) * 0.65})`;
      c.fillRect((cell % width) - 0.5, Math.floor(cell / width) - 0.5, 2, 2);
    });
  }

  drawRoomNames(planChanges) {
    const c = this.context;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const room of this.school.rooms) {
      const x = room.x + room.w / 2;
      const y = room.y + room.h / 2;
      c.fillStyle = COLORS.label;
      c.font = '600 2.3px Overpass, sans-serif';
      c.fillText(room.name, x, y);
      const change = planChanges.find((entry) => entry.room === room.name);
      if (!change) continue;
      c.fillStyle = COLORS.open;
      c.font = '800 1.8px Overpass, sans-serif';
      c.fillText(`to ${change.to}`, x, y + 2.8);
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

      c.fillStyle = s.status === 'stranded' ? COLORS.stranded
        : s.wheelchair ? COLORS.chair : COLORS.walk;
      c.beginPath();
      c.arc(at.x, at.y, s.wheelchair ? 0.95 : 0.45, 0, Math.PI * 2);
      c.fill();
      if (s.wheelchair) {
        c.strokeStyle = '#fff';
        c.lineWidth = 0.3;
        c.stroke();
      }
    }
  }

  drawExits(closedExits) {
    const c = this.context;
    for (const exit of this.school.exits) {
      const blocked = closedExits.has(exit.id);
      const sideways = exit.w < exit.h;
      c.save();
      c.translate(exit.x + exit.w / 2, exit.y + exit.h / 2);
      if (sideways) c.rotate(exit.x === 0 ? -Math.PI / 2 : Math.PI / 2);
      const long = Math.max(exit.w, exit.h);
      c.fillStyle = blocked ? COLORS.blocked : COLORS.open;
      c.fillRect(-long / 2, -0.6, long, 1.2);
      const labelSide = exit.y > 0 && !sideways ? 1 : -1;
      c.font = '800 2.3px Overpass, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(blocked ? `${exit.name}: blocked` : exit.name, 0, labelSide * 2.4);
      c.restore();
    }
  }
}
