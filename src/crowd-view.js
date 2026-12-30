// What both the flat map and the 3D view need to draw a crowd: where each
// person appears between steps, and how long people have been stuck in each spot.
const HEAT_FADE_PER_SECOND = 0.35;
const HEAT_FULL = 5; // person-seconds of waiting that turns a cell fully red
const GLIDE = 5; // higher means dots catch up with their cell faster

export class CrowdView {
  constructor(school) {
    this.school = school;
    this.heat = new Float32Array(school.cells.length);
    this.lastWaiting = new Float64Array(school.cells.length);
    this.places = new Map(); // person id -> where they were last drawn
    this.picture = document.createElement('canvas');
    Object.assign(this.picture, { width: school.width, height: school.height });
  }

  // Start from the middle of a drill: earlier waiting shouldn't count as a line now.
  skipTo(simulation) {
    this.lastWaiting = Float64Array.from(simulation.waiting);
    this.heat.fill(0);
    this.places.clear();
  }

  update(simulation, simulatedSeconds) {
    const keep = Math.exp(-HEAT_FADE_PER_SECOND * simulatedSeconds);
    for (let i = 0; i < this.heat.length; i++) {
      this.heat[i] = this.heat[i] * keep + simulation.waiting[i] - this.lastWaiting[i];
      this.lastWaiting[i] = simulation.waiting[i];
    }
    const glide = 1 - Math.exp(-GLIDE * simulatedSeconds);
    for (const s of simulation.students) {
      if (s.status === 'safe') continue;
      const x = (s.cell % this.school.width) + 0.5;
      const y = Math.floor(s.cell / this.school.width) + 0.5;
      const old = this.places.get(s.id) ?? { x, y };
      this.places.set(s.id, { x: old.x + (x - old.x) * glide, y: old.y + (y - old.y) * glide });
    }
  }

  // One pixel per cell. Stretching it over the map blurs the edges softly.
  heatPicture() {
    const context = this.picture.getContext('2d');
    const pixels = context.createImageData(this.picture.width, this.picture.height);
    this.heat.forEach((value, i) => {
      if (value < 0.1) return;
      const strength = Math.min(value / HEAT_FULL, 1);
      pixels.data.set([255 - 30 * strength, 150 - 105 * strength, 40, 60 + 170 * strength], i * 4);
    });
    context.putImageData(pixels, 0, 0);
    return this.picture;
  }
}
