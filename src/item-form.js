// The form for whatever is selected on the map.
const MOST_STUDENTS_IN_ROOM = 500;
const TITLES = { spaces: 'Selected space', doors: 'Selected door', exits: 'Selected exit' };
const $ = (id) => document.getElementById(id);

function sizeOf({ list, item }, metersPerPixel) {
  const meters = (pixels) => (Math.abs(pixels) * metersPerPixel).toFixed(1);
  if (list === 'spaces') return `${meters(item.right - item.left)} by ${meters(item.bottom - item.top)} meters`;
  return `${item.meters} ${item.meters === 1 ? 'meter' : 'meters'} wide`;
}

export class ItemForm {
  constructor(editor) {
    this.editor = editor;
    const update = (id, change) =>
      $(id).addEventListener('change', (e) => editor.updateSelected(change(e.target)));
    update('item-name', (input) => ({ name: input.value.trim() || 'Unnamed' }));
    update('item-kind', (input) => (input.value === 'hallway'
      ? { kind: 'hallway', students: 0 } : { kind: input.value }));
    update('item-students', (input) => ({
      students: Math.min(Math.max(Math.round(Number(input.value)) || 0, 0), MOST_STUDENTS_IN_ROOM),
    }));
    update('item-double', (input) => ({ meters: input.checked ? 2 : 1 }));
    update('item-step-free', (input) => ({ stepFree: input.checked }));
    $('looks-right').addEventListener('click', () => editor.updateSelected({}));
    $('delete-item').addEventListener('click', () => editor.deleteSelected());
  }

  show() {
    const { selected } = this.editor;
    $('item-form').hidden = !selected;
    if (!selected) return;
    const { list, item } = selected;
    $('item-title').textContent = TITLES[list];
    $('check-row').hidden = !item.check;
    $('check-text').textContent = item.check ?? '';
    $('item-size').textContent = sizeOf(selected, this.editor.blueprint.metersPerPixel);
    $('name-row').hidden = list === 'doors';
    $('kind-row').hidden = list !== 'spaces';
    $('students-row').hidden = list !== 'spaces' || item.kind === 'hallway';
    $('double-row').hidden = list !== 'doors';
    $('step-free-row').hidden = list !== 'exits';
    $('item-name').value = item.name ?? '';
    $('item-kind').value = item.kind ?? 'classroom';
    $('item-students').value = item.students ?? 0;
    $('item-double').checked = item.meters > 1;
    $('item-step-free').checked = Boolean(item.stepFree);
  }
}
