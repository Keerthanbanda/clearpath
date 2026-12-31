// Turns the graphics check's findings into words anyone can use. It never calls a picture live.
import { TOO_SLOW } from './gl.js';

const OFF = /disabled|policy|switch/i; // what a browser says when live 3D was turned off on purpose
const HELP = 'In your browser’s settings, turn on “hardware acceleration” or “graphics acceleration”, then restart the browser.';

// The answer in plain words: what you see, whose limit it is, and what you can do.
export function explain({ kind, browser, campus }) {
  if (campus.live && kind === 'software') return { title: 'Live 3D is on, but slow', cause: 'Your choice', text: 'This browser has no graphics card to use, so the computer draws every picture by itself. Pictures would be smoother.' };
  if (campus.live) return { title: 'Live 3D works here', cause: null, text: 'Every model is drawn by this computer’s graphics card while you move it.' };
  const causes = {
    chosen: { cause: 'Your choice', text: 'You asked for pictures of the campus, above. Pick “Whatever works” to try live 3D again.' },
    none: browser.known
      ? { cause: OFF.test(browser.reason) ? 'Browser setting' : 'Browser setting or graphics hardware', text: `${OFF.test(browser.reason) ? 'This browser can draw live 3D, but it’s switched off here.' : 'This browser knows live 3D, but couldn’t start it. It may be switched off, or it may not trust this computer’s graphics driver.'} ${HELP}` }
      : { cause: 'Browser', text: 'This browser is too old for live 3D. A newer Chrome, Edge, Firefox or Safari should have it.' },
    slow: kind === 'software'
      ? { cause: 'Browser setting or graphics hardware', text: `The browser isn’t using a graphics card, so live 3D would crawl. ${HELP}` }
      : { cause: 'Graphics hardware', text: `Live 3D works, but one small test picture took longer than ${TOO_SLOW} milliseconds. It would feel stuck.` },
    failed: { cause: 'ClearPath', text: 'The browser and graphics card are fine, but our campus model couldn’t start. The message below says why. Trying again sometimes helps.' },
    still: { cause: 'Connection or ClearPath', text: 'Neither the live model nor its pictures could be loaded. Check the connection and try again.' },
  };
  return { title: campus.why === 'still' ? 'The campus couldn’t be shown' : 'You’re seeing preview pictures', ...causes[campus.why] };
}

const time = (ms) => (ms === null || ms === undefined ? 'Not measured' : ms === Infinity ? 'Gave up after 6 seconds' : `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`);

// Every row of the report: what was checked, and what was found.
export function reportRows({ kind, browser, practice, campus, quality: level, automatic, still }) {
  const cards = { card: 'Yes', software: 'No. The browser imitates one', none: 'None available to this browser' };
  return [
    ['ClearPath campus', campus.live ? 'Live 3D' : campus.why === 'still' ? 'Couldn’t be shown' : 'Preview pictures of the same model'],
    ['Practice buildings', practice.problem ? 'Couldn’t be drawn' : practice.card ? 'Live 3D, on the graphics card' : 'Live 3D, drawn without a graphics card. Shadows and textures are simpler'],
    ['WebGL 2, needed for live 3D', browser.works ? 'Available' : browser.older ? 'Missing. Only the older WebGL works' : 'Missing'],
    ['Graphics card in use', cards[kind]],
    ['Its name', browser.card ?? 'Not given'],
    ['One small picture of the campus', time(campus.milliseconds)],
    ['One picture of a practice building', time(practice.milliseconds)],
    ['Pictures a second while turning', campus.pictures ?? (campus.live && still ? 'Not measured, because motion is off' : 'Not measured')],
    ['Quality', `${level[0].toUpperCase()}${level.slice(1)}${automatic ? ', picked automatically' : ', your choice'}`],
    ['Largest texture', browser.texture ? `${browser.texture} pixels` : 'Not given'],
    ['Edge smoothing', browser.smoothing ? `Up to ${browser.smoothing} samples` : 'Not given'],
    ['Messages', [browser.reason, practice.problem, campus.problem].filter(Boolean).join(' ') || 'None'],
  ].map(([name, found]) => [name, String(found)]);
}
