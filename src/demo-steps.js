// The guided demo, step by step. Each step works the real page: it presses the same
// buttons a visitor would, and waits for the real result. Nothing is recorded.
// `act` gets the tools from demo.js. `leave` runs when the demo moves on.
import { isStill } from './motion-setting.js';

const $ = (selector) => document.querySelector(selector);
const isShown = (selector) => Boolean($(selector)?.checkVisibility());
const style = (name) => `#styles [value=${name}]`;
const LONG = 90000; // milliseconds; the longest any real result should take

async function openPractice({ click, until }) {
  if (isShown('#studio-work')) return;
  await click('#use-sample');
  await until(() => isShown('#studio-work'));
}

async function readPractice(tools) {
  const { click, until, say } = tools;
  await openPractice(tools);
  if (isShown('#build-box')) return;
  say('Following the walls, finding the gaps, reading the names…');
  await click('#read-plan');
  await until(() => isShown('#build-box') && !$('#read-plan').disabled, LONG);
}

export const DEMO_STEPS = [
  {
    page: 'index.html', title: 'Why drills are hard to picture', side: 'right', read: 6,
    text: 'Students walk through drills but rarely see why a line forms at one door and not another. ClearPath lets you test that in made-up buildings.',
    async act({ say, wait, scrollThrough }) {
      await wait(5000);
      say('Scrolling turns a flat drawing into a building.');
      await scrollThrough('#create', 0.95, isStill() ? 0 : 7000);
    },
  },
  {
    page: 'explore.html', hash: 'miniature', title: 'Look inside a school', side: 'left', read: 5,
    text: 'This campus is made up. It’s a real 3D model drawn by our own renderer, so you can turn it, zoom in and change how it’s shown.',
    async act({ click, wait, say, until }) {
      await until(() => $('#loader').hidden);
      await wait(2500);
      say('Cutaway: the walls are sliced open.');
      await click(style('cutaway'));
      await wait(4500);
      say('Exploded: the roofs and floors come apart.');
      await click(style('exploded'));
      await wait(4000);
      await click(style('studio'));
    },
  },
  {
    page: 'studio.html', search: '?new', title: 'Start with a drawing', side: 'left', read: 4,
    text: 'You can draw a plan or add a picture of one. We’ll use the made-up plan that comes with ClearPath.',
    async act(tools) { await tools.wait(3000); await openPractice(tools); },
  },
  {
    page: 'studio.html', search: '?new', title: 'The computer reads, you check', side: 'left', read: 7,
    text: 'Our own image code finds walls, doors and exits. A small neural network reads the room names. All of it runs in this browser.',
    async act(tools) {
      await readPractice(tools);
      const note = $('#unsure li button, #problems button');
      tools.say(note ? 'It lists what it isn’t sure about, so a person decides.' : 'Every room, door and exit can be changed by hand.');
      if (note) await tools.click('#unsure li button, #problems button');
      else tools.point('#drawing');
    },
    leave() {
      const build = $('#run-school');
      if (!build || build.disabled || !isShown('#run-school')) return false;
      build.click(); // saves the plan and opens it in the simulator
      return true;
    },
  },
  {
    page: 'simulator.html', search: '?template=school&build', title: 'The drawing stands up', side: 'right', read: 4,
    text: 'The same map now has walls, doors and desks. Changing the view never changes the building or the drill.',
    async act({ click, wait, until, say }) {
      await until(() => $('#skip-build').hidden, 15000);
      await wait(1500);
      if (!isShown('#styles')) return;
      say('Blueprint, then see-through, then finished.');
      for (const name of ['blueprint', 'clear', 'studio']) { await click(style(name)); await wait(2600); }
    },
  },
  {
    page: 'simulator.html', search: '?template=school', title: 'Run a practice drill', side: 'right', read: 5,
    text: 'Every person walks to an exit and waits for space. Red marks a line. The same settings always give the same drill.',
    async act({ click, wait, say }) {
      if (!$('.play-button').classList.contains('running')) await click('.play-button');
      await wait(9000);
      say('Closing an exit partway through. Everyone heading there has to turn around.');
      await click('#exits button');
      await wait(8000);
    },
  },
  {
    page: 'compare.html', title: 'Two drills, one clock', side: 'right', read: 8,
    text: 'TwinView runs the same crowd through two setups. Here, setup B has one exit closed. The numbers are averages of five crowds.',
    async act({ click, wait, until, say, point }) {
      await wait(1500);
      await click('#run');
      await wait(9000);
      await until(() => isShown('#comparison'), LONG);
      say('These numbers were just worked out on this computer.');
      point('#comparison');
    },
  },
  {
    page: 'access.html', title: 'Whose exit is it?', side: 'right', read: 7,
    text: 'An exit with steps doesn’t work for everyone. Change which exits are step-free and the walk from every room changes too.',
    async act({ click, wait, say }) {
      await wait(2500);
      say('One exit now has steps.');
      await click('#step-free input:checked');
      await wait(3000);
      say('And this is the step-free way out of one room.');
      await click('.walk-row');
    },
  },
  {
    page: 'report.html', title: 'A report to talk about', side: 'right', read: 8,
    text: 'ClearPath runs the drill with each exit closed in turn, then looks for a better way to share the exits. A class can print it.',
    async act({ click, until, say, wait, point }) {
      await wait(1500);
      if (isShown('#start')) {
        say('Running the drills now. This takes a few seconds.');
        await click('#start [data-make]');
        await until(() => isShown('#report'), LONG);
      }
      say('Every number comes from the drills that just ran.');
      point('#exit-results');
    },
  },
  {
    page: 'how-it-works.html', title: 'How it’s built', side: 'right', read: 10,
    text: 'No game engine and no paid AI. The image reader, the crowd model and the 3D renderer are all in the source code, with tests.',
    async act({ wait, point }) { await wait(1500); point('#pipeline'); },
  },
];

export const addressOf = ({ page, search = '', hash }) => `${page}${search}${hash ? `#${hash}` : ''}`;
