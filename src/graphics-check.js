// Finds out what this browser can really draw, by drawing it. Settings shows the result.
import { buildSchool } from './blueprint.js';
import { graphicsKind, timeDrawing } from './gl.js';
import { MiniatureStage } from './miniature-stage.js';
import { isStill, quality, settings } from './motion-setting.js';
import { openRenderer3D } from './renderer3d-soft.js';
import { Simulation } from './simulation.js';
import { TEMPLATES } from './templates.js';

const SECOND = 1000;
const PRACTICE = { width: 640, height: 420 };

// What the browser says when it's asked for WebGL 2, the feature live 3D needs.
export function askBrowser() {
  const known = 'WebGL2RenderingContext' in globalThis;
  const canvas = document.createElement('canvas');
  let reason = '';
  canvas.addEventListener('webglcontextcreationerror', (event) => { reason = event.statusMessage; });
  const gl = known ? canvas.getContext('webgl2') : null;
  const older = !gl && Boolean(document.createElement('canvas').getContext('webgl'));
  if (!gl) return { known, works: false, older, reason };
  const read = (name) => gl.getParameter(gl[name]);
  const card = gl.getExtension('WEBGL_debug_renderer_info');
  const found = { known, works: true, older: true, reason, card: String(gl.getParameter(card?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)), texture: read('MAX_TEXTURE_SIZE'), smoothing: read('MAX_SAMPLES') };
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return found;
}

// How many pictures a second this computer manages while the campus turns.
function countPictures(stage) {
  return new Promise((done) => {
    const from = performance.now();
    let count = 0;
    stage.orbiting = true;
    const next = (now) => {
      count += 1;
      if (now - from < SECOND) { requestAnimationFrame(next); return; }
      stage.orbiting = false;
      done(Math.round((count * SECOND) / (now - from)));
    };
    requestAnimationFrame(next);
    stage.wake();
  });
}

async function tryPractice() {
  const { school } = buildSchool(TEMPLATES[0].create().blueprint);
  const view = openRenderer3D(document.createElement('canvas'), document.createElement('canvas'), school, { showNames: false, signs: false });
  view.setSize(PRACTICE.width, PRACTICE.height, 1);
  const drill = new Simulation({ school });
  const draw = () => view.draw(drill, new Set(), 0, 0);
  draw(); // the first one also prepares everything
  if (!view.soft) {
    const milliseconds = await timeDrawing(view.gl, draw);
    view.gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { card: true, milliseconds };
  }
  const from = performance.now();
  draw();
  return { card: false, milliseconds: performance.now() - from };
}

// `canvas` shows the campus while it's being tested, so visitors see what was measured.
export async function checkGraphics(canvas) {
  const kind = graphicsKind({ again: true });
  const browser = askBrowser();
  const practice = await tryPractice().catch((error) => ({ problem: error.message }));
  const stage = await MiniatureStage.open(canvas).catch((error) => ({ problem: error.message }));
  const { view } = stage;
  const campus = view ? { live: !view.isPictures, why: view.why ?? null, milliseconds: view.milliseconds ?? null, problem: view.problem ?? null }
    : { live: false, why: 'still', milliseconds: null, problem: stage.problem };
  const pictures = campus.live && !isStill() ? await countPictures(stage) : null;
  return { kind, browser, practice, campus: { ...campus, pictures }, quality: quality(), automatic: settings().quality === 'auto', still: isStill() };
}
