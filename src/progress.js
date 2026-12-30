// Which lessons have been finished, saved in this browser.
const KEY = 'clearpath-lessons';

export function finishedLessons() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

export function finishLesson(id) {
  const finished = new Set([...finishedLessons(), id]);
  try {
    localStorage.setItem(KEY, JSON.stringify([...finished]));
  } catch { /* storage is off, so the check marks last until the page closes */ }
  return finished;
}
