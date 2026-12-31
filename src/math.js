// Small number helpers used by everything that moves.
export const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
// How far a value is on the way between two others, from 0 to 1.
export const portion = (value, from, to) => clamp((value - from) / (to - from));
export const mix = (a, b, share) => a + (b - a) * share;
export const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
