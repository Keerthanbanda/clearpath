// One place that decides whether things should move. The visitor can turn motion
// off in the footer, and the computer's own "reduce motion" setting always counts.
const systemSetting = window.matchMedia('(prefers-reduced-motion: reduce)');

export const isStill = () => systemSetting.matches || document.documentElement.dataset.motion === 'still';
export const hasFinePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
