// Every lesson in ClearPath with the one idea worth keeping from it. The review
// page and the reports both use this list.
import { ACTIVITIES } from './activities.js';
import { TOPICS } from './design-topics.js';
import { LESSONS } from './lessons.js';

export const EVERY_LESSON = [
  ...ACTIVITIES.map((one) => ({ id: one.id, title: one.title, place: 'The basics', idea: one.idea, href: `learn.html#${one.id}` })),
  ...LESSONS.map((one) => ({ id: one.id, title: one.title, place: 'Drill lab', idea: one.idea, href: `learn.html#${one.id}` })),
  ...TOPICS.map((one) => ({ id: one.id, title: one.title, place: 'Inclusive design', idea: one.idea, href: `access.html#${one.id}` })),
];

export const lessonsDone = (finished) => EVERY_LESSON.filter(({ id }) => finished.has(id));
