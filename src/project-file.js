// Projects as files, so a visitor can keep a copy or move to another computer. A file holds
// names, maps and notes. Reports and pictures stay behind, because they can be made again.
import { bounds, buildSchool } from './blueprint.js';
import { LONGEST_NOTES, isBlueprint } from './projects.js';

const APP = 'ClearPath';
const VERSION = 1;
const EDGE = 60;
export const LARGEST_FILE = 2_000_000; // characters
const MOST_PROJECTS = 100;
const MOST_PARTS = 600; // rooms, doors or exits in one map
const NOT_OURS = 'This isn’t a ClearPath project file.';

const keep = ({ name, blueprint, size, notes = '' }) => ({ name, blueprint, size, notes });
export const toFile = (projects) => JSON.stringify({ app: APP, version: VERSION, projects: projects.map(keep) }, null, 1);
export const fileNameFor = (name) => `${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project'}.clearpath.json`;

// Files can come from anywhere, so everything in them is checked before it's used.
function checked(project) {
  const { name, blueprint, size, notes } = project ?? {};
  if (!isBlueprint(blueprint)) return null;
  const { spaces, doors, exits, metersPerPixel } = blueprint;
  if ([spaces, doors, exits].some((parts) => parts.length > MOST_PARTS)) return null;
  try { buildSchool(blueprint); } catch { return null; } // the shapes in it make no sense
  const { right, bottom } = bounds(spaces);
  const given = Number.isFinite(size?.width) && Number.isFinite(size?.height);
  return {
    name: typeof name === 'string' ? name : '', notes: typeof notes === 'string' ? notes.slice(0, LONGEST_NOTES) : '',
    blueprint: { ...blueprint, metersPerPixel, spaces, doors, exits },
    size: given ? { width: size.width, height: size.height } : { width: right + EDGE, height: bottom + EDGE },
  };
}

// Gives back the projects in a file, or throws an error that can be shown as it is.
export function fromFile(text) {
  if (text.length > LARGEST_FILE) throw new Error('This file is too big to be a ClearPath project.');
  let saved;
  try { saved = JSON.parse(text); } catch { throw new Error(NOT_OURS); }
  if (saved?.app !== APP || !Array.isArray(saved.projects)) throw new Error(NOT_OURS);
  if (saved.version > VERSION) throw new Error('This file comes from a newer ClearPath. Reload the page and try again.');
  const found = saved.projects.slice(0, MOST_PROJECTS).map((project) => checked(project)).filter(Boolean);
  if (found.length === 0) throw new Error('There’s no usable project in this file.');
  return found;
}
