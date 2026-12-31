// A small sign that says how the model on this page is being drawn. It opens to
// explain more and, when live 3D is missing, to try it again.
import { element } from './format.js';
import { askForLiveAnyway, graphicsKind } from './gl.js';
import { changeSettings } from './motion-setting.js';

const CAN = 'You can turn them, zoom in and change the style. Tilting needs live 3D.';
export const STATUS = {
  live: { name: 'Live 3D', text: 'Your computer draws this model as you move it. The school is made up, and it isn’t a safety plan.' },
  none: { name: 'Preview pictures', text: `This browser can’t draw live 3D, so these are pictures of the same model, taken ahead of time. ${CAN}`, tip: 'Turning on “hardware acceleration” in the browser’s settings often fixes it.', button: 'Try live 3D again' },
  slow: { name: 'Preview pictures', text: `Live 3D would be very slow on this computer, so these are pictures of the same model, taken ahead of time. ${CAN}`, button: 'Use live 3D anyway' },
  failed: { name: 'Preview pictures', text: `Live 3D stopped with an error, so these are pictures of the same model, taken ahead of time. ${CAN}`, button: 'Try live 3D again' },
  chosen: { name: 'Preview pictures', text: `You chose pictures in Settings, so these were taken of the same model ahead of time. ${CAN}`, button: 'Use live 3D again' },
  still: { name: 'Still picture', text: 'The model couldn’t be loaded, so this is one picture of it. It doesn’t move.', button: 'Load the model again' },
};
export const statusOf = (stage) => (!stage ? 'still' : stage.view.isPictures ? stage.view.why : 'live');

let made = 0;

export function showViewStatus(box, stage) {
  const id = statusOf(stage);
  const { name, text, tip, button } = STATUS[id];
  made += 1;
  const more = element('div', '', 'view-status-more');
  Object.assign(more, { id: `view-status-${made}`, hidden: true });
  more.append(element('p', text));
  if (tip) more.append(element('p', tip));
  const sign = element('button', name, 'view-status-sign');
  sign.type = 'button';
  sign.setAttribute('aria-expanded', 'false');
  sign.setAttribute('aria-controls', more.id);
  const open = (on) => { more.hidden = !on; sign.setAttribute('aria-expanded', String(on)); };
  sign.addEventListener('click', () => open(more.hidden));
  box.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || more.hidden) return;
    event.stopPropagation(); // Escape also leaves the presentation
    open(false);
    sign.focus();
  });
  document.addEventListener('pointerdown', (event) => { if (!box.contains(event.target)) open(false); });
  if (button) more.append(retryButton(id, button));
  if (id !== 'live') more.append(Object.assign(element('a', 'Check your graphics'), { href: 'settings.html#graphics' }));
  box.dataset.status = id === 'live' ? 'live' : 'pictures';
  box.classList.add('view-status');
  box.replaceChildren(sign, more);
}

function retryButton(id, label) {
  const retry = element('button', label);
  retry.type = 'button';
  const result = element('p');
  result.setAttribute('role', 'status');
  retry.addEventListener('click', () => {
    if (id === 'slow') askForLiveAnyway();
    if (id === 'chosen') changeSettings({ campus: 'auto' });
    if (id === 'none' && graphicsKind({ again: true }) === 'none') {
      result.textContent = 'Still not available here. The pictures keep working.';
      return;
    }
    location.reload();
  });
  const row = element('div');
  row.append(retry, result);
  return row;
}
