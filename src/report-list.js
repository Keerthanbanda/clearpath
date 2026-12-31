// Saved reports from every building: find one, sort them, name them, delete them.
import { element, formatTime } from './format.js';

const ORDERS = {
  newest: (a, b) => b.createdAt - a.createdAt,
  building: (a, b) => a.building.localeCompare(b.building) || b.createdAt - a.createdAt,
  quickest: (a, b) => a.exits.open.seconds - b.exits.open.seconds,
};
const dateOf = (time) => new Date(time).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
export const titleOf = (report) => report.name || `Report from ${dateOf(report.createdAt)}`;

// `building` limits the list to one building. Leave it out to see all of them.
export function arrangeReports(projects, { text = '', order = 'newest', building = null } = {}) {
  const wanted = text.trim().toLowerCase();
  return projects
    .filter((project) => !building || project.id === building)
    .flatMap((project) => project.reports.map((report) => ({ ...report, projectId: project.id, building: project.name })))
    .filter((report) => `${titleOf(report)} ${report.building}`.toLowerCase().includes(wanted))
    .sort(ORDERS[order] ?? ORDERS.newest);
}

function button(text, label, onClick) {
  const node = element('button', text);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.addEventListener('click', onClick);
  return node;
}

function renameForm(report, onDone) {
  const form = element('form', '', 'rename-report');
  const input = element('input');
  input.setAttribute('type', 'text');
  Object.assign(input, { value: titleOf(report), maxLength: 60, required: true });
  input.setAttribute('aria-label', 'Name of this report');
  const cancel = element('button', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', () => onDone(null));
  form.append(input, element('button', 'Save name'), cancel);
  form.addEventListener('submit', (e) => { e.preventDefault(); onDone(input.value); });
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape') onDone(null); });
  return form;
}

// `parts` are the elements on the page. `onDelete` runs after a report is gone.
export function showReportList(parts, projects, { project, current, onDelete }) {
  const { box, list, search, order, building, none } = parts;
  const show = () => {
    const reports = arrangeReports(projects.all, { text: search.value, order: order.value, building: building.value === 'this' ? project : null });
    box.hidden = projects.all.every((p) => p.reports.length === 0);
    none.hidden = reports.length > 0;
    list.replaceChildren(...reports.map(row));
  };
  const row = (report) => {
    const title = titleOf(report);
    const item = element('li');
    const words = element('div');
    const link = element('a', title);
    link.href = `?project=${report.projectId}&report=${report.id}`;
    if (report.id === current && report.projectId === project) link.setAttribute('aria-current', 'true');
    words.append(link, element('small', report.name ? `${report.building}, ${dateOf(report.createdAt)}` : report.building));
    const rename = button('Rename', `Rename ${title}`, () => {
      const form = renameForm(report, (name) => {
        if (name !== null) projects.renameReport(report.projectId, report.id, name);
        show();
        list.querySelector(`[data-rename="${report.id}"]`)?.focus();
      });
      item.replaceChildren(form);
      form.querySelector('input').select();
    });
    rename.dataset.rename = report.id;
    const remove = button('Delete', `Delete ${title}`, () => {
      projects.removeReport(report.projectId, report.id);
      onDelete(report);
      show();
    });
    remove.className = 'delete-report';
    item.append(words, element('span', `Everyone out in ${formatTime(report.exits.open.seconds)}`), rename, remove);
    return item;
  };
  search.oninput = show;
  order.onchange = show;
  building.onchange = show;
  show();
}
