// Looks at a page the way assistive technology does. Everything here runs in the browser.
const CONTROLS = new Set(['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'switch', 'slider', 'combobox', 'listbox', 'menuitem', 'option', 'spinbutton', 'tab', 'image', 'img', 'dialog', 'region', 'group', 'radiogroup', 'toolbar', 'canvas']);
const MAY_BE_PLAIN = new Set(['group', 'region', 'canvas']);

// Every control a screen reader would meet, from the browser's own accessibility tree.
export async function unnamedControls(page) {
  const { nodes } = await page.send('Accessibility.getFullAXTree');
  const nameless = nodes.filter(({ ignored, role, name }) => !ignored && CONTROLS.has(role?.value) && !MAY_BE_PLAIN.has(role.value) && !name?.value?.trim());
  return Promise.all(nameless.map(async ({ role, backendDOMNodeId }) => {
    const { object } = await page.send('DOM.resolveNode', { backendNodeId: backendDOMNodeId }).catch(() => ({}));
    if (!object) return role.value;
    const { result } = await page.send('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: 'function () { return (this.outerHTML ?? this.nodeName).slice(0, 140); }' });
    return `${role.value}: ${result.value}`;
  }));
}

// Structure, contrast and sizes. The code is sent to the page as text.
export const pageProblems = (page) => page.run(`
  const problems = [];
  const shown = (node) => node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && node.getClientRects().length > 0;
  const say = (kind, node, more = '') => problems.push(kind + ': ' + node.outerHTML.slice(0, 110).replaceAll('\\n', ' ') + ' ' + more);

  // Structure
  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => problems.push('two parts share the id ' + id));
  const open = document.querySelector('dialog:modal'); // while one is open, the page behind it can't be reached
  const headings = [...(open ?? document).querySelectorAll('h1, h2, h3, h4')].filter(shown);
  if (!open && headings.filter(({ tagName }) => tagName === 'H1').length !== 1) problems.push('visible h1 headings: ' + headings.filter(({ tagName }) => tagName === 'H1').length);
  headings.reduce((before, node) => { const level = Number(node.tagName[1]); if (level > before + 1) say('heading level skipped', node); return level; }, open ? 1 : 0);
  document.querySelectorAll('img:not([alt])').forEach((node) => say('picture without alt', node));
  document.querySelectorAll('[tabindex]').forEach((node) => { if (node.tabIndex > 0) say('forced tab order', node); });
  ['aria-controls', 'aria-labelledby', 'aria-describedby'].forEach((name) => document.querySelectorAll('[' + name + ']').forEach((node) => node.getAttribute(name).split(/\\s+/).filter((id) => id && !document.getElementById(id)).forEach((id) => say(name + ' points at nothing (' + id + ')', node))));
  if (!document.documentElement.lang) problems.push('the page has no language');
  if (document.documentElement.scrollWidth > innerWidth) problems.push('scrolls sideways by ' + (document.documentElement.scrollWidth - innerWidth));

  // Contrast of text on a plain background
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = color; probe.fillRect(0, 0, 1, 1); const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const behind = (node) => {
    const layers = [];
    for (let at = node; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.backgroundImage !== 'none') return null; // a picture or gradient, checked by eye
      const color = rgba(style.backgroundColor);
      if (color[3] > 0) layers.push(color);
      if (color[3] === 1) break;
      if (['fixed', 'absolute', 'sticky'].includes(style.position) && color[3] < 1 && at !== document.body) return null;
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255]);
  };
  const seen = new Set();
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const node = words.currentNode.parentElement;
    if (!words.currentNode.textContent.trim() || seen.has(node) || !shown(node) || node.closest('svg, :disabled, [aria-disabled=true], .visually-hidden')) continue;
    seen.add(node);
    const back = behind(node);
    if (!back) continue;
    const style = getComputedStyle(node);
    const text = over(rgba(style.color), back);
    const [a, b] = [light(text), light(back)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5) - 0.01) say('contrast ' + ratio.toFixed(2), node);
  }

  // Anything to press is at least 24 pixels each way, unless it's a link inside a sentence
  document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary').forEach((node) => {
    if (!shown(node) || node.closest('.visually-hidden, p, li p, dd') || getComputedStyle(node).display === 'inline' || node.classList.contains('skip')) return;
    const target = node.matches('input') ? node.closest('label') ?? node : node;
    const { width, height } = target.getBoundingClientRect();
    if (width > 1 && (width < 24 || height < 24)) say('small target ' + Math.round(width) + 'x' + Math.round(height), node);
  });

  // The words on a button stay inside the button
  document.querySelectorAll('button, a.button, summary').forEach((node) => {
    if (!shown(node)) return;
    const box = node.getBoundingClientRect();
    const range = document.createRange();
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      const holder = text.currentNode.parentElement;
      if (!text.currentNode.textContent.trim() || holder.closest('svg') || holder.offsetWidth <= 1 || !shown(holder)) continue;
      const { position, clipPath } = getComputedStyle(holder);
      if (position === 'absolute' || clipPath !== 'none') continue; // the names of a model's dots hang below them, and some words are only for screen readers
      range.selectNodeContents(text.currentNode);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      if (left < box.left - 1 || right > box.right + 1 || top < box.top - 4 || bottom > box.bottom + 4) { say('words cut off', node); break; }
    }
  });
  return problems;
`);
