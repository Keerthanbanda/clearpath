// Runs the report's tests in the background so the page stays smooth.
import { testEveryExit } from './exit-test.js';
import { findPlan } from './planner.js';

self.onmessage = ({ data }) => {
  const exits = testEveryExit({
    ...data, onProgress: (done, total) => self.postMessage({ step: 'exits', done, total }),
  });
  self.postMessage({ exits });
  const plan = findPlan({
    ...data, onProgress: (done) => self.postMessage({ step: 'plan', done }),
  });
  self.postMessage({ plan });
};
