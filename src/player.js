// Plays a simulation on a page: keeps time, and rests when it's off screen.
import { TICK_SECONDS } from './simulation.js';

const LONGEST_FRAME = 0.1; // seconds; stops a jump after the tab was hidden

export class Player {
  // `views` are pairs of { simulation, draw(simulatedSeconds, now) }.
  constructor(element, { speed, views, onFrame = () => {}, onDone = () => {} }) {
    Object.assign(this, { speed, views, onFrame, onDone });
    this.playing = false;
    this.visible = true;
    this.leftover = 0;
    this.last = performance.now();
    new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; }).observe(element);
    requestAnimationFrame((now) => this.frame(now));
  }

  restart(views) {
    this.views = views;
    this.leftover = 0;
  }

  get done() {
    return this.views.every(({ simulation }) => simulation.done);
  }

  frame(now) {
    const elapsed = Math.min((now - this.last) / 1000, LONGEST_FRAME);
    this.last = now;
    if (this.visible) this.show(elapsed, now);
    requestAnimationFrame((next) => this.frame(next));
  }

  show(elapsed, now) {
    const simulated = this.playing ? elapsed * this.speed : 0;
    this.leftover += simulated;
    while (this.leftover >= TICK_SECONDS) {
      this.views.filter(({ simulation }) => !simulation.done).forEach(({ simulation }) => simulation.step());
      this.leftover -= TICK_SECONDS;
    }
    this.views.forEach((view) => view.draw(simulated, now));
    this.onFrame(elapsed);
    if (this.playing && this.done) {
      this.playing = false;
      this.onDone();
    }
  }
}
