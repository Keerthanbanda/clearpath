// The Layers tab of the Model Explorer: one switch for each part of the model.
import { element } from './format.js';
import { LAYERS } from './model-layers.js';

// `onChange` gets every layer as { roof: 1, furniture: 0, ... } after each change.
export function openLayerPanel({ list, reset, onChange }) {
  const switches = new Map(LAYERS.map(({ id, name, about }) => {
    const row = element('label', '', 'layer-row');
    const input = Object.assign(element('input', '', 'toggle'), { type: 'checkbox', role: 'switch' });
    const words = element('span', name);
    const more = element('small', about);
    more.id = `about-${id}`;
    input.setAttribute('aria-describedby', more.id);
    words.append(more);
    row.append(words, input);
    input.addEventListener('change', () => { note(); onChange(read()); });
    list.append(row);
    return [id, input];
  }));
  let usual = {};
  const read = () => Object.fromEntries([...switches].map(([id, input]) => [id, Number(input.checked)]));
  const note = () => { reset.disabled = [...switches].every(([id, input]) => input.checked === Boolean(usual[id])); };
  const show = (layers) => {
    switches.forEach((input, id) => { input.checked = Boolean(layers[id]); });
    note();
  };
  reset.addEventListener('click', () => { show(usual); onChange(read()); });
  return {
    // A new model starts with its own usual layers.
    begin(layers) { usual = layers; show(layers); },
    toggle(id) { const input = switches.get(id); input.checked = !input.checked; note(); onChange(read()); },
    get layers() { return read(); },
  };
}

// Two tabs that share one panel. The arrow keys move between them.
export function listenToTabs(tabs, onOpen = () => {}) {
  const open = (tab) => {
    tabs.forEach((each) => {
      const chosen = each === tab;
      each.setAttribute('aria-selected', String(chosen));
      each.tabIndex = chosen ? 0 : -1;
      document.getElementById(each.getAttribute('aria-controls')).hidden = !chosen;
    });
    onOpen(tab);
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => open(tab));
    tab.addEventListener('keydown', (event) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      event.stopPropagation();
      const next = tabs[(i + by + tabs.length) % tabs.length];
      open(next);
      next.focus();
    });
  });
  return open;
}
