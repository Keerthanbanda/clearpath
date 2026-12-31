export function formatTime(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const dayOf = (time) => new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const timeOf = (time) => new Date(time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// A picture from the page's symbol list, such as the running man.
export function symbol(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

export function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

// Shows the parts of a page that were waiting for their contents (see [data-filling] in site.css).
export const showFilled = () => document.querySelectorAll('[data-filling]').forEach((part) => part.removeAttribute('data-filling'));
