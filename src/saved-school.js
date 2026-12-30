// Remembers the visitor's own school in their browser, so every page uses it.
// Nothing is sent anywhere.
import { buildSchool } from './blueprint.js';
import { createSampleSchool } from './school.js';

const SCHOOL = 'clearpath-school';
const PLAN = 'clearpath-plan';
const NAME = 'clearpath-name';
const SAMPLE_NAME = 'Sample school';
const LONGEST_NAME = 60;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // damaged, or storage is turned off
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // private browsing can refuse; the page still works
  }
}

export function saveSchool(blueprint) {
  write(PLAN, null); // the old plan was for another map
  write(NAME, null);
  return write(SCHOOL, blueprint);
}

export const forgetSchool = () => [SCHOOL, PLAN, NAME].forEach((key) => write(key, null));

export function loadSchool() {
  const blueprint = read(SCHOOL);
  if (blueprint) {
    try {
      const { school } = buildSchool(blueprint);
      if (school) {
        const name = read(NAME);
        return { school, isSample: false, name: typeof name === 'string' && name ? name : 'Your school' };
      }
    } catch {
      forgetSchool(); // saved by an older version, or damaged
    }
  }
  return { school: createSampleSchool(), isSample: true, name: SAMPLE_NAME };
}

export const saveName = (name) => write(NAME, name.trim().slice(0, LONGEST_NAME));

// A plan is only kept for the everyday case: every exit open and no fire.
export const savePlan = (plan) => write(PLAN, plan);

export function loadPlan(school) {
  const plan = read(PLAN);
  const exits = new Set(school.exits.map((exit) => exit.id));
  const fits = plan && school.rooms.every((room) => exits.has(plan[room.name]));
  return fits ? plan : null;
}
