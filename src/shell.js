// The header, breadcrumbs, tool menu and footer every page shares. This is a plain script,
// not a module, so they are there before the first paint and nothing flashes.
(() => {
  const root = document.documentElement;
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is off */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const effects = (() => { try { return JSON.parse(recall('clearpath-effects')) ?? {}; } catch { return {}; } })();
  if (recall('clearpath-motion') === 'still') root.dataset.motion = 'still';
  if (recall('clearpath-sound') === 'on') root.dataset.sound = 'on';
  if (effects.pages === false) root.dataset.pages = 'plain';
  if (effects.contrast === true) root.toggleAttribute('data-contrast', true);
  // Which page the visitor just came from, if it was one of ours. The curtain and the line
  // under the header links use it. Neither can hold up a link: both play after arriving.
  const FROM = 'clearpath-from';
  const cameFrom = (() => { try { const id = sessionStorage.getItem(FROM); sessionStorage.removeItem(FROM); return id; } catch { return null; } })();
  if (cameFrom && effects.pages !== false) root.dataset.arriving = '';
  setTimeout(() => { delete root.dataset.arriving; }, 1200);
  if ([0.9, 1, 1.12, 1.25].includes(effects.textSize)) root.style.setProperty('--text-size', effects.textSize);

  // The header has five links. Every other page belongs to one of them, shows a
  // breadcrumb back to it, and is listed in the All tools menu.
  const MAIN = [['home', 'index.html', 'Home'], ['models', 'workspace.html', 'Workspace'], ['explore', 'explore.html', 'Explore'], ['lessons', 'learn.html', 'Learn'], ['report', 'report.html', 'Reports']];
  const TOOLS = [
    ['Workspace', 'models', [['models', 'workspace.html', 'Workspace', 'Your saved models and reports', 'grid'], ['gallery', 'gallery.html', 'Model Gallery', 'Made-up buildings to open', 'layers'],
      ['studio', 'studio.html', 'Blueprint Studio', 'Draw a plan or read a picture', 'pencil']]],
    ['Explore', 'explore', [['explore', 'explore.html', 'Model Explorer', 'Take models apart, layer by layer', 'cube'], ['simulator', 'simulator.html', 'Simulation Lab', 'Run a drill and close an exit', 'play'],
      ['compare', 'compare.html', 'TwinView', 'Two drills at the same time', 'twin'], ['report', 'report.html', 'Reports', 'Results to print or export', 'report']]],
    ['Learn', 'lessons', [['lessons', 'learn.html', 'Learning Lab', 'Predict, run, find out', 'cap'], ['access', 'access.html', 'Inclusive Design Lab', 'Who does a building work for?', 'person'],
      ['how', 'how-it-works.html', 'Technology Lab', 'How it’s built, and live checks', 'compass'], ['classroom', 'classroom.html', 'Classroom Hub', 'Lesson plans and handouts', 'book'],
      ['worksheet', 'worksheet.html', 'Worksheet', 'Questions to print', 'pencil'], ['posters', 'posters.html', 'Practice posters', 'Directions to print', 'print']]],
    ['Support', 'home', [['present', 'present.html', 'Presentation', 'ClearPath in 90 seconds', 'expand'], ['help', 'help.html', 'Help Center', 'Shortcuts and fixes', 'help'],
      ['settings', 'settings.html', 'Settings', 'Motion, text and contrast', 'settings'], ['about', 'about.html', 'Privacy and limits', 'What stays on your computer', 'info']]],
  ];

  // All icons share one grid (24 units) and one line width, so they look related.
  const line = (id, path) => `<symbol id="i-${id}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</g></symbol>`;
  const SYMBOLS = `<svg class="visually-hidden" aria-hidden="true">
    <symbol id="logo" viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.6 1.6 8.6V22h6.2v-8.2a4.2 4.2 0 0 1 8.4 0V22h6.2V8.6z"/></symbol>
    <symbol id="runner" viewBox="0 0 24 24"><circle cx="14.8" cy="4.6" r="2.1" fill="currentColor"/><path d="M13.4 8.2 11 13.6l3.7 2.6-1 4.6M11 13.6 9 17.4l-4.6.5M13.4 8.2l3.4 3.2 3.4-1M13.4 8.2 9 8.6 7.4 12.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="cross" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></symbol>
    <symbol id="arrow" viewBox="0 0 24 24"><path d="M4 12h15.5M13.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="check" viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></symbol>
    ${line('arrow', '<path d="M4 12h15.5M13.5 6l6 6-6 6"/>')}${line('back', '<path d="M20 12H4.5M10.5 6l-6 6 6 6"/>')}
    ${line('close', '<path d="M6 6l12 12M18 6L6 18"/>')}
    ${line('search', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>')}
    ${line('settings', '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>')}
    ${line('apps', '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>')}
    ${line('grid', '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M9.5 20v-4.5a2.5 2.5 0 0 1 5 0V20"/>')}
    ${line('pencil', '<path d="M4 20l1-4.6L16.4 4a1.8 1.8 0 0 1 2.6 0l1 1a1.8 1.8 0 0 1 0 2.6L8.6 19z"/><path d="M14.5 6l3.5 3.5"/>')}
    ${line('cube', '<path d="M12 2.8 20.2 7.4v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4 12 12l8.2-4.6M12 12v9.2"/>')}
    ${line('play', '<circle cx="12" cy="12" r="9"/><path d="M10 8.3l5.6 3.7L10 15.7z"/>')}${line('pause', '<path d="M8.5 5.5v13M15.5 5.5v13"/>')}
    ${line('twin', '<path d="M3 6.5 11 4v16l-8-2.5zM21 6.5 13 4v16l8-2.5z"/>')}
    ${line('cap', '<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.6V16c3 2.6 9 2.6 12 0v-4.4M22 9.5V15"/>')}
    ${line('report', '<path d="M6 3h9l4 4v14H6z"/><path d="M9.5 17v-3M12.5 17v-6M15.5 17v-4"/>')}
    ${line('book', '<path d="M12 6c-2.4-1.9-5.4-2-9-1.6V19c3.6-.4 6.6-.3 9 1.6 2.4-1.9 5.4-2 9-1.6V4.4C17.4 4 14.4 4.1 12 6zM12 6v14.6"/>')}
    ${line('compass', '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.300z"/>')}
    ${line('orbit', '<path d="M12 7.5 16 9.700v4.600l-4 2.2-4-2.200V9.700z"/><path d="M5.5 9.200C3.3 10 2 11 2 12c0 2.5 4.5 4 10 4M18.5 9.200C20.7 10 22 11 22 12c0 1.8-2.3 3-5.5 3.6"/><path d="M18.3 13.700l-2 1.9 2.2 1.7"/>')}
    ${line('reset', '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M7.4 2.7 6.3 6.500l3.9.900"/>')}
    ${line('blueprint', '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 11h6M12 4v5h5M13 20v-5h8"/>')}
    ${line('plus', '<path d="M12 5v14M5 12h14"/>')}${line('minus', '<path d="M5 12h14"/>')}
    ${line('more', '<path d="M5.500 12h.1M12 12h.1M18.500 12h.1" stroke-width="3"/>')}
    ${line('expand', '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}
    ${line('layers', '<path d="M12 3l9 4.5-9 4.5-9-4.500z"/><path d="M3 12l9 4.5 9-4.500M3 16.5 12 21l9-4.5"/>')}
    ${line('build', '<path d="M4 20.500h16M6.500 20.500v-7h11v7M8.500 13.500v-5h7v5M12 8.500v-5M9.800 5.500 12 3.300l2.2 2.200"/>')}${line('save', '<path d="M12 4v11M7.500 10.800 12 15.300l4.500-4.500M4.500 19.500h15"/>')}
    ${line('sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.5 12H5M19 12h2.500M5.3 5.3 7 7M17 17l1.7 1.700M18.7 5.3 17 7M7 17l-1.7 1.7"/>')}
    ${line('tag', '<path d="M3.5 12V4h8l9 9-8 8z"/><circle cx="7.8" cy="8.2" r="1.3"/>')}
    ${line('info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>')}
    ${line('star', '<path style="fill:var(--star, none)" d="M12 3.6l2.6 5.300 5.800.850-4.200 4.100 1 5.800L12 16.900l-5.200 2.750 1-5.800-4.200-4.100 5.800-.850z"/>')}
    ${line('help', '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.300a2.7 2.7 0 1 1 4 2.400c-.9.5-1.3 1-1.3 2M12 16.700v.1"/>')}
    ${line('person', '<circle cx="12" cy="6" r="2.7"/><path d="M12 9.500V15M7.5 11.5 12 10.300l4.5 1.200M9 21l3-6 3 6"/>')}
    ${line('print', '<path d="M7 9V3.500h10V9M7 17H4V9h16v8h-3M7 14h10v6.500H7z"/>')}
  </svg>`;
  const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const link = ([id, href, text], current) => `<a href="${href}"${id === current ? ' aria-current="page"' : ''}>${text}</a>`;
  const tool = ([id, href, name, about, picture], page) => `<li><a href="${href}"${id === page ? ' aria-current="page"' : ''}>${icon(picture)}<b>${name}</b><small>${about}</small></a></li>`;

  // Where this page belongs: its place in the header, and the way back to it.
  function placeOf(page) {
    if (MAIN.some(([id]) => id === page)) return { top: page, crumbs: '' };
    const [, top, tools] = TOOLS.find(([, , list]) => list.some(([id]) => id === page)) ?? [null, 'home', []];
    const [, href, text] = MAIN.find(([id]) => id === top);
    const [, , name] = tools.find(([id]) => id === page) ?? [];
    return { top: top === 'home' ? null : top, crumbs: name ? `<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="${href}">${text}</a></li><li aria-current="page">${name}</li></ol></nav>` : '' };
  }

  // The gold line marks the page you're on, and nothing else. It never moves because of a
  // hover or a click: after a page change it slides over from where the last page's was.
  function slideMark(nav) {
    const mark = document.createElement('i');
    mark.className = 'nav-mark';
    nav.append(mark);
    const place = (item) => {
      if (item?.offsetWidth === 0) return; // the links are in the menu on a small screen
      mark.style.opacity = item ? '1' : '0';
      if (item) mark.style.transform = `translateX(${item.offsetLeft}px) scaleX(${item.offsetWidth / 100})`;
    };
    const current = () => place(nav.querySelector('[aria-current]'));
    const before = cameFrom && nav.querySelectorAll('a')[MAIN.findIndex(([id]) => id === placeOf(cameFrom).top)];
    if (before) place(before);
    requestAnimationFrame(() => { mark.classList.add('can-slide'); current(); });
    document.fonts?.ready.then(current);
    window.addEventListener('resize', current);
  }

  // Only the icons, for pages without a header.
  customElements.define('site-symbols', class extends HTMLElement {
    connectedCallback() { this.innerHTML = SYMBOLS; }
  });

  customElements.define('site-header', class extends HTMLElement {
    connectedCallback() {
      const page = this.getAttribute('page');
      const { top, crumbs } = placeOf(page);
      const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
      this.innerHTML = `${SYMBOLS}<a class="skip" href="#content">Skip to the page</a>
        <header><a class="home-link" href="index.html" aria-label="ClearPath home"><svg class="logo" aria-hidden="true"><use href="#logo"/></svg><span class="wordmark">ClearPath</span></a>
        <nav class="main-nav" aria-label="Main">${MAIN.map((item) => link(item, page)).join('')}</nav>
        <div class="head-tools"><p class="offline-sign" role="status" hidden>Offline: using the saved copy</p><button type="button" class="tools-open" aria-haspopup="dialog">${icon('apps')}<span class="on-wide">All tools</span><span class="on-phone">Menu</span></button><button type="button" class="search-open magnetic" aria-label="Search and commands" aria-keyshortcuts="Meta+K Control+K">${icon('search')}<kbd>${shortcut}</kbd></button><a class="round magnetic" href="settings.html" aria-label="Settings"${page === 'settings' ? ' aria-current="page"' : ''}>${icon('settings')}</a></div></header>${crumbs}
        <dialog class="tool-menu" aria-labelledby="tool-menu-title"><header><h2 id="tool-menu-title">All tools</h2><a href="index.html" class="menu-home">Home</a><button type="button" class="menu-close" aria-label="Close">${icon('close')}</button></header><div class="tool-groups">${TOOLS.map(([name, , list]) => `<section><h3>${name}</h3><ul>${list.map((item) => tool(item, page)).join('')}</ul></section>`).join('')}</div></dialog>`;
      this.querySelectorAll('.main-nav a').forEach((node, i) => { if (MAIN[i][0] === top && top !== page) node.setAttribute('aria-current', 'true'); });
      slideMark(this.querySelector('.main-nav'));
      this.openTools(this.querySelector('.tool-menu'), this.querySelector('.tools-open'));
      // Some pages keep the open building or lesson in the address, so this leaves the address alone.
      this.querySelector('.skip').addEventListener('click', (e) => {
        const main = document.querySelector('#content');
        if (!main) return;
        e.preventDefault();
        main.tabIndex = -1;
        main.focus();
      });
      const openPalette = async (trigger) => (await import('./palette.js')).openPalette(trigger);
      this.querySelector('.search-open').addEventListener('click', (e) => openPalette(e.currentTarget));
      window.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        openPalette(this.querySelector('.search-open'));
      });
    }

    openTools(menu, button) {
      const dialogs = () => import('./fx-dialog.js');
      const close = async () => (await dialogs()).closeDialog(menu);
      button.addEventListener('click', async () => (await dialogs()).openDialog(menu, button));
      menu.querySelector('.menu-close').addEventListener('click', close);
      menu.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
      menu.addEventListener('click', (e) => { if (e.target === menu) close(); });
    }
  });

  // Following a link is the browser's job, and nothing here can stop or delay it. The page
  // only shows that the click worked, stops its own downloads so the next page gets the
  // whole connection, and offers help if that page still hasn't come.
  const SLOW = 3500; // milliseconds
  const pageId = () => document.querySelector('site-header')?.getAttribute('page') ?? 'present';
  let help = null;
  const stay = () => {
    clearTimeout(help?.timer);
    help?.box?.remove();
    help = null;
    if (!('leaving' in root.dataset)) return;
    delete root.dataset.leaving;
    window.dispatchEvent(new Event('clearpath-staying'));
  };
  function offerHelp(href) {
    const box = document.createElement('div');
    box.className = 'slow-page';
    box.setAttribute('role', 'status');
    box.innerHTML = '<p>The next page is slow to open.</p><a>Try again</a><button type="button">Stay here</button>';
    box.querySelector('a').href = href;
    box.querySelector('button').addEventListener('click', () => { window.stop(); stay(); });
    document.body.append(box);
    help.box = box;
  }
  window.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (e.defaultPrevented || !link || link.target || link.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const to = new URL(link.href);
    if (to.origin !== location.origin || to.pathname + to.search === location.pathname + location.search) return;
    stay();
    try { sessionStorage.setItem(FROM, pageId()); } catch { /* the next page opens without the curtain */ }
    root.dataset.leaving = '';
    window.dispatchEvent(new Event('clearpath-leaving'));
    help = { timer: setTimeout(offerHelp, SLOW, link.href) };
  });
  window.addEventListener('pageshow', stay); // also after the back button

  // sw.js keeps a copy of the site. It says so when it had to use that copy.
  const showOffline = (offline) => document.querySelectorAll('.offline-sign').forEach((sign) => { sign.hidden = !offline; });
  window.addEventListener('offline', () => showOffline(true));
  window.addEventListener('online', () => showOffline(false));
  window.addEventListener('DOMContentLoaded', () => { if (!navigator.onLine) showOffline(true); });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', ({ data }) => { if (data?.offline) showOffline(true); });
    // Saving the site can wait until this page has everything it needs.
    const save = () => navigator.serviceWorker.register('sw.js').catch((error) => console.warn('No offline copy:', error.message));
    window.addEventListener('load', () => setTimeout(save, 4000));
  }

  // A guided tour carries on from page to page until it's finished or closed.
  const demoIsOn = () => { try { return sessionStorage.getItem('clearpath-demo') !== null; } catch { return false; } };
  window.addEventListener('DOMContentLoaded', async () => {
    const asked = new URLSearchParams(location.search);
    const tour = asked.has('demo') ? 'full' : asked.has('tour') ? 'short' : null;
    if (tour) (await import('./demo.js')).startDemo(tour);
    else if (demoIsOn()) (await import('./demo.js')).openDemo();
  });

  customElements.define('site-footer', class extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `<footer><p>ClearPath is for learning with made-up practice buildings. It doesn’t certify a building or promise anyone’s safety. In a real emergency, follow your school’s plan.</p>
        <nav aria-label="More"><a href="help.html">Help Center</a><a href="about.html">About and privacy</a><a href="https://github.com/Keerthanbanda/clearpath">Source code</a></nav>
        <div class="settings"><button type="button" data-setting="motion"></button><button type="button" data-setting="sound"></button><a href="settings.html">All settings</a></div>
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
        window.dispatchEvent(new CustomEvent('clearpath-settings'));
      });
      window.addEventListener('clearpath-settings', show);
      show();
    }
  });
})();
