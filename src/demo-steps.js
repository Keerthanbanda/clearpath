// The two guided tours, step by step. Each step works the real page: it presses the same
// buttons a visitor would, and waits for the real result. Nothing is recorded.
// `target` is what a step is about. `act` gets the tools from demo.js. `leave` runs when
// the tour moves on.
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
  if (isShown('#step-buttons')) return;
  say('Following the walls, finding the gaps, reading the names…');
  await click('#read-plan');
  await until(() => isShown('#step-buttons'), LONG);
}

export const DEMO_STEPS = [
  {
    page: 'index.html', title: 'Why drills are hard to picture', target: 'main h1', side: 'right', read: 6,
    text: 'Students walk through drills but rarely see why a line forms at one door and not another. ClearPath lets you test that in made-up buildings.',
    async act({ say, wait, scrollThrough }) {
      await wait(5000);
      say('Scrolling turns a flat drawing into a building.');
      await scrollThrough('#reveal', 0.95, isStill() ? 0 : 7000);
    },
  },
  {
    page: 'explore.html', hash: 'miniature', title: 'Look inside a school', target: '#styles', side: 'left', read: 5,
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
    page: 'studio.html', search: '?new', title: 'Start with a drawing', target: '#use-sample, #drawing', side: 'left', read: 4,
    text: 'You can draw a plan or add a picture of one. We’ll use the made-up plan that comes with ClearPath.',
    async act(tools) { await tools.wait(3000); await openPractice(tools); },
  },
  {
    page: 'studio.html', search: '?new', title: 'The computer reads, you check', target: '#read-plan, #use-sample, #drawing', side: 'left', read: 7,
    text: 'Our own image code finds walls, doors and exits. A small neural network reads the room names. All of it runs in this browser.',
    async act(tools) {
      await readPractice(tools);
      const guess = isShown('#unsure button');
      tools.say(guess ? 'Gold question marks are guesses. A person has to look at each one.' : 'It was sure about everything here, and you can still change any of it.');
      if (guess) await tools.click('#unsure button');
      else tools.point('#drawing');
    },
    leave() {
      const build = $('#run-school');
      if (!build || build.disabled) return false;
      build.click(); // saves the plan and opens it in the simulator
      return true;
    },
  },
  {
    page: 'simulator.html', search: '?template=school&build', title: 'The drawing stands up', target: '#styles, .play-button', side: 'right', read: 4,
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
    page: 'simulator.html', search: '?template=school', title: 'Run a practice drill', target: '.play-button', side: 'right', read: 5,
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
    page: 'compare.html', title: 'Two drills, one clock', target: '#run', side: 'right', read: 8,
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
    page: 'access.html', title: 'Whose exit is it?', target: '#step-free', side: 'right', read: 7,
    text: 'An exit with steps doesn’t work for everyone. Change which exits are step-free and the walk from every room changes too.',
    async act({ click, wait, say, point }) {
      point('#step-free');
      await wait(2500);
      say('One exit now has steps.');
      await click('#step-free input:checked');
      await wait(3000);
      say('And this is the step-free way out of one room.');
      await click('.walk-row');
    },
  },
  {
    page: 'report.html', title: 'A report to talk about', target: '#start [data-make], #exit-results', side: 'right', read: 8,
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
    page: 'how-it-works.html', title: 'How it’s built', target: '#stages', side: 'right', read: 10,
    text: 'No game engine and no paid AI. The image reader, the crowd model and the 3D renderer are all in the source code, with tests.',
    async act({ wait, point }) { await wait(1500); point('#stages'); },
  },
];

// The short tour: what ClearPath is, and the four things to try first.
export const INTRO_STEPS = [
  {
    page: 'index.html', title: 'Welcome to ClearPath', target: 'main h1', side: 'right', read: 8,
    text: 'Watch how people leave a building, and find out why a line forms where it does. Every building here is made up.',
  },
  {
    page: 'explore.html', hash: 'school', title: 'Look inside', target: '#styles', side: 'left', read: 3,
    text: 'Drag to turn a model. Each style shows something different, and none of them changes the building.',
    async act({ click, wait, say }) {
      await wait(4000);
      say('Cutaway takes the tops off the walls.');
      await click(style('cutaway'));
      await wait(3500);
      await click(style('studio'));
    },
  },
  {
    page: 'simulator.html', search: '?template=school', title: 'Try a drill', target: '.play-button', side: 'right', read: 7,
    text: 'Press play and everyone walks to an exit. Red marks a line. Close an exit to see where the line goes instead.',
    async act({ click, wait }) {
      await wait(2500);
      if (!$('.play-button').classList.contains('running')) await click('.play-button');
    },
  },
  {
    page: 'learn.html', title: 'Find out why', target: '#basics', side: 'right', read: 9,
    text: 'Short lessons ask you to guess first. Then a drill shows what happens, so you find the reason yourself.',
  },
  {
    page: 'workspace.html', title: 'Keep what you make', target: '#projects-section, #start', side: 'right', read: 9,
    text: 'Projects, notes and reports stay in this browser. There’s no account.',
    more: ['Take the full tour next', 'index.html?demo'],
  },
];

export const TOURS = { short: INTRO_STEPS, full: DEMO_STEPS };

export const addressOf = ({ page, search = '', hash }) => `${page}${search}${hash ? `#${hash}` : ''}`;
