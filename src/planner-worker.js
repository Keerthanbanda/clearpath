// Runs the planner in the background so the page stays smooth.
import { findPlan } from './planner.js';

const PROGRESS_EVERY = 5;

self.onmessage = ({ data }) => {
  const found = findPlan({
    ...data,
    onProgress: (simulations) => {
      if (simulations % PROGRESS_EVERY === 0) self.postMessage({ simulations });
    },
  });
  self.postMessage({ found });
};
