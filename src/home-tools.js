// The small toolbar over the model on the home page.
import { registerCommands } from './palette.js';

const $ = (id) => document.getElementById(id);
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));

export function startTools(scene) {
  const { stage } = scene;
  if (!stage) return;
  const byHand = (name, value) => { stage.hand = { ...stage.hand, [name]: stage.hand[name] === value ? null : value }; };
  const show = () => {
    press('orbit', stage.orbiting);
    press('wireframe', stage.hand.style === 'blueprint');
    press('materials', stage.hand.style === 'clay');
    press('exploded', stage.hand.style === 'exploded');
    press('evening', stage.hand.light === 'evening');
  };
  const act = (id, action) => $(id).addEventListener('click', () => { action(); stage.wake(); scene.wake(); show(); });
  act('orbit', () => { stage.orbiting = !stage.orbiting; });
  act('view-reset', () => stage.letGo());
  act('wireframe', () => byHand('style', 'blueprint'));
  act('materials', () => byHand('style', 'clay'));
  act('exploded', () => byHand('style', 'exploded'));
  act('evening', () => byHand('light', 'evening'));
  act('zoom-in', () => stage.zoomBy(1.25));
  act('zoom-out', () => stage.zoomBy(0.8));
  $('more').addEventListener('click', () => {
    const opening = $('more-tools').hidden;
    $('more-tools').hidden = !opening;
    $('more').setAttribute('aria-expanded', String(opening));
  });
  registerCommands([
    { name: 'Reset the camera', icon: 'reset', run: () => $('view-reset').click() },
    { name: 'Switch wireframe view', icon: 'blueprint', run: () => $('wireframe').click() },
  ]);
  return show;
}
