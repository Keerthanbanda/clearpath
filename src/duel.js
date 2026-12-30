// Two drills side by side, starting at the same moment.
import { element, formatTime } from './format.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { Simulation } from './simulation.js';

const SPEED = 8;

export class Duel {
  // Fills `box` with one lane for each name.
  constructor(box, names, { onDone = () => {} } = {}) {
    this.lanes = names.map((name) => {
      const figure = element('figure', '', 'lane');
      const caption = element('figcaption');
      const title = element('span', name);
      const clock = element('b', '0:00');
      const out = element('small');
      caption.append(title, clock, out);
      const space = element('div', '', 'lane-map');
      const canvas = element('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Plan view of ${name}`);
      space.append(canvas);
      figure.append(caption, space);
      return { figure, canvas, title, clock, out };
    });
    box.replaceChildren(...this.lanes.map(({ figure }) => figure));
    this.player = new Player(box, {
      speed: SPEED,
      views: [],
      onFrame: () => { if (this.player.playing) this.show(); },
      onDone: () => {
        this.show();
        onDone();
      },
    });
    window.addEventListener('resize', () => this.lanes.forEach(({ view }) => view?.resize()));
  }

  // `setups` are { name, options } where options go to the simulation.
  prepare(setups) {
    this.lanes.forEach((lane, i) => {
      const { name, options } = setups[i];
      lane.title.textContent = name;
      lane.simulation = new Simulation(options);
      if (!lane.view) lane.view = new Renderer(lane.canvas, options.school);
      else if (lane.view.school !== options.school) lane.view.setSchool(options.school);
      lane.view.reset();
      lane.view.fire = options.fireCells ?? [];
      lane.closed = new Set(options.closedExits);
    });
    this.player.playing = false;
    this.player.restart(this.lanes.map((lane) => ({
      simulation: lane.simulation,
      draw: (seconds, now) => lane.view.draw(lane.simulation, lane.closed, seconds, now),
    })));
    this.show();
  }

  play() {
    this.player.playing = true;
  }

  // Jump to the end for people who don't want to watch.
  finish() {
    this.lanes.forEach(({ simulation }) => simulation.runToEnd());
    this.player.playing = true;
  }

  show() {
    this.lanes.forEach(({ simulation, clock, out, figure }) => {
      clock.textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
      out.textContent = `${simulation.count('safe')} of ${simulation.students.length} out`;
      figure.classList.toggle('finished', simulation.done);
    });
  }
}
