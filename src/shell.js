// The header and footer every page shares. This is a plain script, not a module,
// so they are there before the first paint and pages never flash without them.
(() => {
  const root = document.documentElement;
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is off */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  if (recall('clearpath-motion') === 'still') root.dataset.motion = 'still';
  if (recall('clearpath-sound') === 'on') root.dataset.sound = 'on';

  const PAGES = [['home', 'index.html', 'Home'], ['workspace', 'workspace.html', 'Workspace'],
    ['simulator', 'simulator.html', 'Simulator'], ['learn', 'learn.html', 'Learn'], ['reports', 'report.html', 'Reports']];
  const INSIDE = {
    learn: [['lessons', 'learn.html', 'Drill lab'], ['compare', 'compare.html', 'Compare'],
      ['access', 'access.html', 'Accessibility'], ['how', 'how-it-works.html', 'How it works']],
    reports: [['report', 'report.html', 'Drill report'], ['worksheet', 'worksheet.html', 'Worksheet'],
      ['posters', 'posters.html', 'Practice posters']],
  };
  const link = ([id, href, text], current) => `<a href="${href}"${id === current ? ' aria-current="page"' : ''}>${text}</a>`;

  const SYMBOLS = `<svg class="visually-hidden" aria-hidden="true">
    <symbol id="runner" viewBox="0 0 24 24"><circle cx="14.8" cy="4.6" r="2.1" fill="currentColor"/><path d="M13.4 8.2 11 13.6l3.7 2.6-1 4.6M11 13.6 9 17.4l-4.6.5M13.4 8.2l3.4 3.2 3.4-1M13.4 8.2 9 8.6 7.4 12.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="cross" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></symbol>
    <symbol id="arrow" viewBox="0 0 24 24"><path d="M4 12h15M13 5.5 19.5 12 13 18.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="square"/></symbol>
    <symbol id="check" viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></symbol>
  </svg>`;

  customElements.define('site-header', class extends HTMLElement {
    connectedCallback() {
      const page = this.getAttribute('page');
      const inside = INSIDE[page];
      this.innerHTML = `${SYMBOLS}<a class="skip" href="#content">Skip to the page</a>
        <header><a class="home-link" href="index.html" aria-label="ClearPath home"><svg class="logo" aria-hidden="true"><use href="#runner"/></svg><span class="wordmark">ClearPath</span></a>
        <nav aria-label="Main">${PAGES.map((item) => link(item, page)).join('')}</nav></header>
        ${inside ? `<nav class="inside" aria-label="In this section">${inside.map((item) => link(item, this.getAttribute('tab'))).join('')}</nav>` : ''}`;
    }
  });

  customElements.define('site-footer', class extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `<footer><p>ClearPath is for learning with made-up practice buildings. It doesn’t certify a building or promise anyone’s safety. In a real emergency, follow your school’s plan.</p>
        <nav aria-label="More"><a href="about.html">About and privacy</a><a href="how-it-works.html">How it works</a><a href="https://github.com/Keerthanbanda/clearpath">Source code</a></nav>
        <div class="settings"><button type="button" data-setting="motion"></button><button type="button" data-setting="sound"></button></div>
        <p class="built">Built for Cosmo Hacks 2026</p></footer>`;
      const show = () => {
        this.querySelector('[data-setting="motion"]').textContent = root.dataset.motion === 'still' ? 'Motion: off' : 'Motion: on';
        this.querySelector('[data-setting="sound"]').textContent = root.dataset.sound === 'on' ? 'Sound: on' : 'Sound: off';
      };
      this.addEventListener('click', ({ target }) => {
        const { setting } = target.dataset;
        if (!setting) return;
        const next = setting === 'motion' ? (root.dataset.motion === 'still' ? 'full' : 'still')
          : (root.dataset.sound === 'on' ? 'off' : 'on');
        root.dataset[setting] = next;
        remember(`clearpath-${setting}`, next);
        show();
      });
      show();
    }
  });
})();
