// The one project store every page uses. If the browser refuses to save things
// (some private windows do), the site still works until the tab is closed.
import { Projects, planOf, schoolOf } from './projects.js';
import { TEMPLATES } from './templates.js';

function memoryOnly() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

function findStorage() {
  try {
    localStorage.setItem('clearpath-test', '1');
    localStorage.removeItem('clearpath-test');
    return localStorage;
  } catch {
    return memoryOnly();
  }
}

export const projects = new Projects(findStorage());

// Pages can be opened with ?template=school or ?project=... to pick a model.
export function openCurrent() {
  const address = new URLSearchParams(location.search);
  const wanted = projects.get(address.get('project'));
  let project = address.has('template') ? projects.openTemplate(address.get('template'))
    : wanted ? projects.open(wanted.id) : projects.current;
  let school = schoolOf(project);
  if (!school) { // an unfinished map can't be simulated yet
    project = projects.openTemplate('school');
    school = schoolOf(project);
  }
  return { project, school, plan: planOf(project, school) };
}

// A list of every model. Picking one opens this page again with it.
export function fillModelPicker(select, project) {
  const mine = projects.all;
  const group = (label, options) => {
    const node = document.createElement('optgroup');
    node.label = label;
    node.append(...options);
    return node;
  };
  const unopened = TEMPLATES.filter(({ id }) => !mine.some((p) => p.template === id));
  select.replaceChildren(
    group('Your models', mine.filter((p) => schoolOf(p)).map((p) => new Option(p.name, `project=${p.id}`, false, p.id === project.id))),
    ...(unopened.length > 0 ? [group('Sample buildings', unopened.map((t) => new Option(t.name, `template=${t.id}`)))] : []));
  select.addEventListener('change', () => { location.search = select.value; });
}
