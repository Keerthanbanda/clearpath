// The home page: the turning school, the scroll story, the demo and the previews.
import { startBecoming } from './home-becoming.js';
import { startDemo } from './home-demo.js';
import { startHero } from './home-hero.js';
import { showPreviews } from './home-previews.js';

// Heavy sections start just before they scroll into view.
function whenNear(id, start) {
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    try {
      start();
    } catch (error) {
      console.warn(error.message); // no WebGL2: the words still work
      document.getElementById(id).classList.add('no-3d');
    }
  }, { rootMargin: '500px' });
  seen.observe(document.getElementById(id));
}

whenNear('hero', startHero);
whenNear('becoming', startBecoming);
whenNear('demo', startDemo);
whenNear('features', showPreviews);
