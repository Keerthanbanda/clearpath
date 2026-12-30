// Runs the planner in the background so the page stays smooth.
import { createSampleSchool } from './school.js';
import { findPlan } from './planner.js';

const PROGRESS_EVERY = 5;

self.onmessage = ({ data }) => {
  const found = findPlan({
    school: createSampleSchool(),
    ...data,
    onProgress: (simulations) => {
      if (simulations % PROGRESS_EVERY === 0) self.postMessage({ simulations });
    },
  });
  self.postMessage({ found });
};
