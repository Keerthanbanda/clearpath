// Words that arrive one at a time, numbers that roll to their value, and
// sections that change as they scroll through the page (and change back).
import { clamp, ease, over, start } from './fx.js';
import { allows, isStill } from './motion-setting.js';

// Wraps each word so it can rise from behind a mask. The text itself is unchanged.
export function splitWords(node) {
  if (node.dataset.split) return;
  node.dataset.split = 'yes';
  let count = 0;
  const walk = (parent) => [...parent.childNodes].forEach((child) => {
    if (child.nodeType !== Node.TEXT_NODE) {
      if (child.nodeName !== 'BR') walk(child);
      return;
    }
    const pieces = child.textContent.split(/(\s+)/).filter(Boolean).map((text) => {
      if (!text.trim()) return document.createTextNode(' ');
      const mask = document.createElement('span');
      mask.className = 'word';
      const word = document.createElement('span');
      word.textContent = text;
      word.style.setProperty('--i', count++);
      mask.append(word);
      return mask;
    });
    child.replaceWith(...pieces);
  });
  walk(node);
}

// Count up to a real number. Still mode gets the answer right away.
export function countTo(node, value, format = Math.round, seconds = 0.9) {
  if (isStill()) {
    node.textContent = format(value);
    return;
  }
  over(seconds, (t) => { node.textContent = format(value * ease(t)); });
}

// Anything marked data-arrive comes in the first time it's seen.
export function watchArrivals(area = document) {
  const seen = new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach((e) => {
    e.target.classList.add('arrived');
    seen.unobserve(e.target);
  }), { threshold: 0.12 });
  area.querySelectorAll('[data-words]').forEach(splitWords);
  area.querySelectorAll('[data-arrive]:not(.arrived), [data-words]:not(.arrived)').forEach((item) => seen.observe(item));
}

// Sets --seen on [data-scroll] items: 0 below the page, 1 once well inside it.
// It follows the scroll position, so scrolling back up plays it in reverse.
export function startScrolling() {
  const visible = new Set();
  const frame = () => {
    visible.forEach((item) => {
      const box = item.getBoundingClientRect();
      const share = allows('scroll') ? clamp((innerHeight - box.top) / (innerHeight * 0.55)) : 1;
      item.style.setProperty('--seen', share.toFixed(3));
    });
    return false;
  };
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    start(frame);
  }, { rootMargin: '20% 0px' });
  document.querySelectorAll('[data-scroll]').forEach((item) => watcher.observe(item));
  window.addEventListener('scroll', () => start(frame), { passive: true });
  window.addEventListener('clearpath-settings', () => start(frame));
}
