// Takes the pictures in models/miniature/. Run it in a browser with WebGL2, on any
// ClearPath page: it draws the live model from each angle and returns WebP images.
// `save(name, blob)` is called for every picture.
import { LIGHTS } from '/src/miniature-stage.js';
import { BUILD_STEPS, PICTURE, SETS, SHARP, nameOf, poseOf } from '/src/picture-sets.js';
import { MiniatureView } from '/src/miniature-view.js';
import { lookOf } from '/src/view-styles.js';

const STYLE = { studio: 'studio', evening: 'studio', paper: 'blueprint', clay: 'clay', clear: 'clear', cut: 'cutaway', explode: 'exploded', above: 'studio' };
const QUALITY = 0.56;

// `only` can name the sets to take again, for example ['build'].
export async function takePictures(save, only = null) {
  const wanted = (set) => !only || only.includes(set);
  const canvas = document.createElement('canvas');
  const view = await MiniatureView.open(canvas);
  Object.assign(view, { fit: PICTURE.fit, room: false });
  const take = async (name, { width = PICTURE.width, height = PICTURE.height, quality = QUALITY } = {}) => {
    view.setSize(width, height, 1);
    // Drawn at twice the size and made smaller, so thin lines are smooth.
    view.setSize(width, height, 2);
    view.draw(0);
    const small = new OffscreenCanvas(width, height);
    const c = small.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(canvas, 0, 0, width, height);
    await save(name, await small.convertToBlob({ type: 'image/webp', quality }));
  };
  const lit = (name) => { view.light = { ...LIGHTS[name].light }; };
  for (const [set, turns] of Object.entries(SETS).filter(([name]) => wanted(name))) {
    view.look = lookOf(STYLE[set]);
    lit(set === 'evening' ? 'evening' : 'morning');
    for (const i of turns.keys()) { Object.assign(view, poseOf(set, i)); await take(nameOf(set, i)); }
  }
  view.look = lookOf('studio');
  lit('morning');
  for (let i = 0; wanted('build') && i < BUILD_STEPS; i++) { Object.assign(view, poseOf('build', i)); await take(nameOf('build', i)); }
  if (only) return;
  Object.assign(view, poseOf('studio', 0));
  await take(SHARP.name, { width: PICTURE.width * SHARP.scale, height: PICTURE.height * SHARP.scale, quality: 0.6 });
  Object.assign(view, { room: true, hidden: true });
  for (const light of ['morning', 'evening']) { lit(light); await take(`room-${light}`, { width: 800, height: 500, quality: 0.6 }); }
  // The still picture that is on the page before anything else has loaded. It stands
  // where the home page's model will be, so nothing jumps when that arrives.
  Object.assign(view, { hidden: false, turn: -0.12, frame: [0.32, -0.02], fit: [0.64, 0.9], tilt: 0.21 });
  lit('morning');
  await take('poster', { width: 1920, height: 1080, quality: 0.8 });
}
