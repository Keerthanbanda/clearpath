// One place that decides which things move. Every effect asks here first. The
// computer's own "reduce motion" setting always wins.
const KEY = 'clearpath-effects';
const systemSetting = window.matchMedia('(prefers-reduced-motion: reduce)');
const NORMAL = Object.freeze({
  cursor: true, trail: true, particles: true, magnetic: true, tilt: true, ripples: true, words: true, scroll: true, pages: true, assembly: true, ambient: true,
  intensity: 1, quality: 'auto', campus: 'auto', textSize: 1, contrast: false,
});

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    // Only keep settings that exist and have the right kind of value.
    return Object.fromEntries(Object.entries(NORMAL).map(([name, usual]) => [name, typeof saved[name] === typeof usual ? saved[name] : usual]));
  } catch {
    return { ...NORMAL };
  }
}

let current = read();
export const settings = () => current;

export function changeSettings(changes) {
  current = { ...current, ...changes };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* storage is off */ }
  document.documentElement.style.setProperty('--text-size', current.textSize);
  document.documentElement.toggleAttribute('data-contrast', current.contrast);
  window.dispatchEvent(new CustomEvent('clearpath-settings'));
}

export const resetSettings = () => changeSettings(NORMAL);
export const isStill = () => systemSetting.matches || document.documentElement.dataset.motion === 'still';
export const hasFinePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
// The glass drop and its trail are for a real mouse on a full-size window only.
export const roomForCursor = () => hasFinePointer() && window.matchMedia('(min-width: 861px)').matches;
// While Settings plays one effect, only that one runs, even if its switch is off.
let trying = null;
export const tryOnly = (effect) => { trying = effect; };
export const allows = (effect) => !isStill() && (trying ? effect === trying : current[effect]);

// How sharp and detailed the 3D should be. "auto" goes easy on phones and small computers.
export function quality() {
  if (current.quality !== 'auto') return current.quality;
  if (!hasFinePointer() || (navigator.hardwareConcurrency ?? 8) <= 4) return 'low';
  return 'high';
}
