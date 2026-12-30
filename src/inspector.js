// The settings panel beside a model can slide away to give the model more room.
const $ = (id) => document.getElementById(id);

export function listenForInspector() {
  const toggle = $('inspector-toggle');
  toggle.addEventListener('click', () => {
    const wide = $('content').classList.toggle('wide');
    toggle.setAttribute('aria-expanded', String(!wide));
    toggle.querySelector('span').textContent = wide ? 'Show the settings' : 'Hide the settings';
  });
}
