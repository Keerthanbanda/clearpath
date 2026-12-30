// Dialogs grow out of the button that opened them and shrink back into it.
import { isStill } from './motion-setting.js';

// A spring written as a list of points, because CSS has no spring of its own.
const SPRING = 'linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)';

function fromTrigger(dialog, trigger) {
  const box = dialog.getBoundingClientRect();
  const start = trigger?.getBoundingClientRect() ?? { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const x = start.left + start.width / 2 - (box.left + box.width / 2);
  const y = start.top + start.height / 2 - (box.top + box.height / 2);
  return `translate(${x * 0.6}px, ${y * 0.6}px) scale(.55)`;
}

export function openDialog(dialog, trigger) {
  dialog.trigger = trigger;
  dialog.showModal();
  if (isStill()) return;
  dialog.animate([{ transform: fromTrigger(dialog, trigger), opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: SPRING });
}

export async function closeDialog(dialog, value) {
  if (!dialog.open || dialog.dataset.leaving) return;
  if (!isStill()) {
    dialog.dataset.leaving = 'yes';
    await dialog.animate([{ transform: 'none', opacity: 1 }, { transform: fromTrigger(dialog, dialog.trigger), opacity: 0 }], { duration: 190, easing: 'cubic-bezier(.6, 0, .9, .4)' }).finished;
    delete dialog.dataset.leaving;
  }
  dialog.close(value);
}
