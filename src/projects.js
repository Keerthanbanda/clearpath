// Practice models, saved in this browser only. Nothing is sent anywhere.
import { bounds, buildSchool } from './blueprint.js';
import { templateById } from './templates.js';

const KEY = 'clearpath-projects';
const OLD_SCHOOL = 'clearpath-school'; // where the first version kept its one school
const OLD_MARGIN = 60;
const LONGEST_NAME = 60;
const MOST_REPORTS = 12;
const MOST_VERSIONS = 8;
export const LONGEST_NOTES = 4000;
const EMPTY = { currentId: null, projects: [] };

const isNumber = Number.isFinite;
export const isBlueprint = (b) => b && isNumber(b.metersPerPixel) && b.metersPerPixel > 0
  && [b.spaces, b.doors, b.exits].every(Array.isArray)
  && b.spaces.every((s) => typeof s.name === 'string' && [s.left, s.top, s.right, s.bottom].every(isNumber));
const isProject = (p) => p && typeof p.id === 'string' && typeof p.name === 'string'
  && isBlueprint(p.blueprint) && isNumber(p.size?.width) && isNumber(p.size?.height)
  && Array.isArray(p.reports);
const cleanName = (name, fallback) => String(name).trim().slice(0, LONGEST_NAME) || fallback;

export class Projects {
  constructor(storage = globalThis.localStorage, now = () => Date.now()) {
    Object.assign(this, { storage, now });
    this.moveOldSchool();
  }

  // Saved data can be damaged or edited by hand, so check every project.
  read() {
    try {
      const saved = JSON.parse(this.storage.getItem(KEY));
      if (!Array.isArray(saved?.projects)) return EMPTY;
      return { currentId: saved.currentId, projects: saved.projects.filter(isProject) };
    } catch {
      return EMPTY;
    }
  }

  // Returns false when the browser refuses, such as when storage is full.
  write(data) {
    try {
      this.storage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  moveOldSchool() {
    try {
      const old = JSON.parse(this.storage.getItem(OLD_SCHOOL));
      if (isBlueprint(old) && old.spaces.length > 0) {
        const { right, bottom } = bounds(old.spaces);
        this.create({ name: 'My first model', blueprint: old, size: { width: right + OLD_MARGIN, height: bottom + OLD_MARGIN } });
      }
      this.storage.removeItem(OLD_SCHOOL);
    } catch {
      // Nothing usable to move.
    }
  }

  get all() {
    return [...this.read().projects].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get(id) {
    return this.read().projects.find((project) => project.id === id) ?? null;
  }

  // The project every page is working on. A new visitor gets the sample school.
  get current() {
    const { currentId, projects } = this.read();
    return projects.find((project) => project.id === currentId) ?? projects[0] ?? this.openTemplate('school');
  }

  create({ name, blueprint, size, template = null, notes = '' }) {
    const time = this.now();
    const project = {
      id: `p-${time.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName(name, 'Untitled model'), blueprint, size, template, notes, favorite: false,
      plan: null, reports: [], createdAt: time, updatedAt: time,
    };
    const { projects } = this.read();
    this.saved = this.write({ currentId: project.id, projects: [...projects, project] });
    return project;
  }

  // Reuse the visitor's copy of a template if they already have one.
  openTemplate(id) {
    const existing = this.read().projects.find((project) => project.template === id);
    if (existing) return this.open(existing.id);
    const template = templateById(id) ?? templateById('school');
    return this.create({ name: template.name, template: template.id, ...template.create() });
  }

  open(id) {
    const { projects } = this.read();
    this.write({ currentId: id, projects });
    return this.get(id);
  }

  update(id, changes) {
    return this.mark(id, { ...changes, updatedAt: this.now() });
  }

  // Changes something about a project without calling the project itself changed.
  mark(id, changes) {
    const data = this.read();
    return this.write({ ...data, projects: data.projects.map((project) => (project.id === id ? { ...project, ...changes } : project)) });
  }

  setFavorite(id, favorite) {
    return this.mark(id, { favorite });
  }

  setNotes(id, notes) {
    return this.mark(id, { notes: String(notes).slice(0, LONGEST_NOTES) });
  }

  rename(id, name) {
    return this.update(id, { name: cleanName(name, 'Untitled model') });
  }

  // A changed map makes the old plan wrong, and it is no longer the template.
  saveMap(id, blueprint) {
    return this.update(id, { blueprint, plan: null, template: null });
  }

  // Earlier maps of a model, newest first. Damaged ones are left out.
  versionsOf(id) {
    const { versions } = this.get(id) ?? {};
    return Array.isArray(versions) ? versions.filter((version) => typeof version?.id === 'string' && isBlueprint(version.blueprint)) : [];
  }

  // Remember the map as it is now, so it can be brought back after changes.
  keepVersion(id) {
    const { blueprint } = this.get(id);
    const kept = this.versionsOf(id);
    if (JSON.stringify(kept[0]?.blueprint) === JSON.stringify(blueprint)) return true;
    const version = { id: `v-${this.now().toString(36)}-${kept.length}`, savedAt: this.now(), blueprint };
    return this.update(id, { versions: [version, ...kept].slice(0, MOST_VERSIONS) });
  }

  // The map that was there before is kept too, so going back can be undone.
  restoreVersion(id, versionId) {
    const version = this.versionsOf(id).find((each) => each.id === versionId);
    if (!version) return false;
    return this.keepVersion(id) && this.saveMap(id, version.blueprint);
  }

  duplicate(id) {
    const { name, blueprint, size, notes } = this.get(id);
    return this.create({ name: `${name} copy`, blueprint, size, notes });
  }

  remove(id) {
    const data = this.read();
    const projects = data.projects.filter((project) => project.id !== id);
    return this.write({ currentId: data.currentId === id ? null : data.currentId, projects });
  }

  reset() {
    return this.write(EMPTY);
  }

  addReport(id, report) {
    const reports = [{ ...report, id: `r-${this.now().toString(36)}`, createdAt: this.now() }, ...this.get(id).reports];
    return this.update(id, { reports: reports.slice(0, MOST_REPORTS) });
  }

  // A blank name goes back to the date.
  renameReport(id, reportId, name) {
    return this.update(id, { reports: this.get(id).reports.map((report) => (report.id === reportId ? { ...report, name: cleanName(name, '') } : report)) });
  }

  removeReport(id, reportId) {
    return this.update(id, { reports: this.get(id).reports.filter((report) => report.id !== reportId) });
  }
}

export const schoolOf = (project) => buildSchool(project.blueprint).school;

// Only use a saved plan if every room still has a real exit in it.
export function planOf(project, school) {
  const exits = new Set(school.exits.map((exit) => exit.id));
  const fits = project.plan && school.rooms.every((room) => exits.has(project.plan[room.name]));
  return fits ? project.plan : null;
}
