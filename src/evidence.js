// Checks anyone can run on the Technology Lab page. Every one does the real work in the
// visitor's own browser and reports what happened, even when it isn't what we hoped.
import { buildSchool } from './blueprint.js';
import { formatTime } from './format.js';
import { cellsOf, createSampleSchool } from './school.js';
import { Simulation } from './simulation.js';
import { TEMPLATES } from './templates.js';

const WHEELCHAIR_USERS = 10;
const PLAN = { rooms: 14, doors: 15, exits: 4 }; // what samples/floor-plan.svg really has
const FRAMES = 30;
const FRAME_LIMIT = 1000 / 30; // milliseconds: 30 pictures a second still looks smooth
const VIEW = [1000, 700];
const KINDS = { card: 'with the graphics card', software: 'without the graphics card', none: 'without the graphics card' };

function drillEverywhere() {
  const results = TEMPLATES.map((template) => new Simulation({ school: buildSchool(template.create().blueprint).school }).runToEnd().result());
  const people = results.reduce((sum, { safe, stranded }) => sum + safe + stranded, 0);
  const safe = results.reduce((sum, result) => sum + result.safe, 0);
  return { pass: safe === people, result: `${safe.toLocaleString('en-US')} of ${people.toLocaleString('en-US')} people got out of ${results.length} buildings` };
}

function drillTwice() {
  const school = createSampleSchool();
  const [first, second] = [1, 2].map(() => new Simulation({ school, seed: 7 }).runToEnd().result().seconds);
  return { pass: first === second, result: `${formatTime(first)} and ${formatTime(second)}` };
}

function avoidSteps() {
  const school = createSampleSchool();
  const steps = new Set(school.exits.filter((exit) => !exit.stepFree).flatMap((exit) => cellsOf(exit, school.width)));
  const users = new Simulation({ school, wheelchairCount: WHEELCHAIR_USERS }).runToEnd().students.filter((student) => student.wheelchair);
  const wrong = users.filter((student) => steps.has(student.cell) || student.status !== 'safe').length;
  return { pass: wrong === 0, result: `${users.length - wrong} of ${users.length} left by a door without steps` };
}

async function readPlan() {
  const { readSample } = await import('./trace-show.js');
  const { rooms, found } = await readSample();
  const [doors, exits] = [found.doors.length, found.exits.length];
  return { pass: rooms === PLAN.rooms && doors === PLAN.doors && exits === PLAN.exits,
    result: `Found ${rooms} rooms, ${doors} doors and ${exits} exits. The plan has ${PLAN.rooms}, ${PLAN.doors} and ${PLAN.exits}` };
}

// Reading one dot back makes the browser finish the picture, so the time is the real one.
async function drawFrames() {
  const [{ openRenderer3D }, { graphicsKind }] = await Promise.all([import('./renderer3d-soft.js'), import('./gl.js')]);
  const school = createSampleSchool();
  const view = openRenderer3D(document.createElement('canvas'), document.createElement('canvas'), school);
  view.setSize(...VIEW, 1);
  const drill = new Simulation({ school });
  const finish = () => (view.gl ? view.gl.readPixels(0, 0, 1, 1, view.gl.RGBA, view.gl.UNSIGNED_BYTE, new Uint8Array(4)) : view.page.getImageData(0, 0, 1, 1));
  const draw = () => { drill.step(); view.draw(drill, new Set(), 0, 0); finish(); };
  draw(); // the first one also gets everything ready
  const start = performance.now();
  for (let i = 0; i < FRAMES; i++) draw();
  const each = (performance.now() - start) / FRAMES;
  view.gl?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers only allow a few
  return { pass: each < FRAME_LIMIT, result: `${each.toFixed(1)} milliseconds for each picture of a drill, ${KINDS[view.gl ? graphicsKind() : 'none']}` };
}

async function countOffline() {
  if (!('caches' in globalThis)) return { pass: false, result: 'This browser can’t save a copy here' };
  const { pages } = await (await fetch('offline-files.json')).json();
  const saved = await Promise.all(pages.map((page) => caches.match(page, { ignoreSearch: true })));
  const count = saved.filter(Boolean).length;
  return { pass: count === pages.length, result: `${count} of ${pages.length} files saved in this browser` };
}

export const CHECKS = [
  { id: 'drills', name: 'Run a drill in every sample building', run: drillEverywhere },
  { id: 'twice', name: 'Run the same drill twice and get the same time', run: drillTwice },
  { id: 'steps', name: 'Keep wheelchair users away from steps', run: avoidSteps },
  { id: 'plan', name: 'Read the sample floor plan', run: readPlan },
  { id: 'frames', name: 'Draw 3D fast enough to look smooth', run: drawFrames },
  { id: 'offline', name: 'Be ready to work offline', run: countOffline },
];

// Runs one check and times it. A check that breaks counts as not passed.
export async function runCheck({ run }) {
  const start = performance.now();
  try {
    const outcome = await run();
    return { ...outcome, milliseconds: performance.now() - start };
  } catch (error) {
    console.warn(error.message);
    return { pass: false, result: 'It couldn’t run in this browser', milliseconds: performance.now() - start };
  }
}
