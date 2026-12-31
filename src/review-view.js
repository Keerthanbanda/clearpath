// The finished lessons, each with the idea to remember.
import { element } from './format.js';
import { EVERY_LESSON, lessonsDone } from './lesson-list.js';
import { finishedLessons } from './progress.js';

export function showReview(box) {
  const done = lessonsDone(finishedLessons());
  const list = element('ul', '', 'review-list');
  list.append(...done.map(({ title, idea, href }) => {
    const item = element('li');
    const again = Object.assign(element('a', 'Do it again'), { href });
    again.setAttribute('aria-label', `Do ${title} again`);
    item.append(element('h3', title), again, element('p', idea));
    return item;
  }));
  const start = Object.assign(element('a', 'Start the first lesson', 'button go'), { href: '#symbols' });
  box.replaceChildren(
    element('h2', done.length > 0 ? 'What you’ve learned' : 'Nothing to review yet'),
    element('p', done.length > 0 ? `${done.length} of ${EVERY_LESSON.length} finished, counting the Inclusive Design Lab.` : 'Finish a lesson and its main idea will be kept here.', 'lead'),
    done.length > 0 ? list : start,
    element('p', 'ClearPath explains ideas. Your school’s own plan and drills led by staff teach you what to do.', 'hint'),
  );
}
