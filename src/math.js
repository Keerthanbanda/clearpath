// Small number helpers used by everything that moves.
export const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
export const mix = (a, b, share) => a + (b - a) * share;
export const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
