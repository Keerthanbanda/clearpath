// A drill you can move through like a video. The simulation always gives the same
// result for the same setup, so any moment can be rebuilt by running it again
// from the start, with the same exits closing at the same times.
import { Simulation, TICK_SECONDS } from './simulation.js';

const SAMPLE_SECONDS = 1;
const FRAME_MILLISECONDS = 5; // most time to spend looking ahead in one frame
const sample = (simulation) => ({ seconds: simulation.seconds, safe: simulation.count('safe') });

export class Recording {
  constructor(setup) {
    this.setup = setup;
    this.changes = []; // exits that opened or closed during the drill
    this.restart();
    this.lookAhead();
  }

  restart() {
    this.simulation = new Simulation(this.setup);
    this.points = [sample(this.simulation)];
  }

  // The exits that are closed at this moment.
  get closedExits() {
    const past = this.changes.filter(({ seconds }) => seconds <= this.simulation.seconds);
    return new Set(past.at(-1)?.closedExits ?? this.setup.closedExits ?? []);
  }

  static advance(simulation, changes) {
    const before = simulation.seconds;
    simulation.step();
    const due = changes.filter(({ seconds }) => seconds > before && seconds <= simulation.seconds);
    if (due.length) simulation.setClosedExits(due.at(-1).closedExits);
  }

  step() {
    Recording.advance(this.simulation, this.changes);
    if (this.simulation.seconds - this.points.at(-1).seconds >= SAMPLE_SECONDS || this.simulation.done) {
      this.points = [...this.points, sample(this.simulation)];
    }
  }

  // Changing an exit in the middle replaces anything that happened later.
  setClosedExits(closedExits) {
    const { seconds } = this.simulation;
    this.changes = [...this.changes.filter((change) => change.seconds < seconds), { seconds, closedExits }];
    this.simulation.setClosedExits(closedExits);
    this.lookAhead();
  }

  // Go to any moment. `watch` sees each step of the last few seconds before it.
  seek(seconds, { watch = () => {}, watchSeconds = 8 } = {}) {
    this.restart();
    while (this.simulation.seconds + TICK_SECONDS / 2 < seconds && !this.simulation.done) {
      this.step();
      if (seconds - this.simulation.seconds < watchSeconds) watch(this.simulation);
    }
  }

  // Run a copy to its end, a little each frame, to learn how long the drill is.
  lookAhead() {
    this.length = null;
    this.copy = new Simulation(this.setup);
  }

  findLength(budget = FRAME_MILLISECONDS) {
    if (this.length !== null) return this.length;
    const stop = performance.now() + budget;
    while (!this.copy.done && performance.now() < stop) Recording.advance(this.copy, this.changes);
    if (this.copy.done) {
      this.length = this.copy.seconds;
      this.copy = null;
    }
    return this.length;
  }
}
