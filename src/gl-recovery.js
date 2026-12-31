// A graphics card can drop a page's 3D view, for example when a laptop wakes up or
// the card runs out of memory. Without this the model would stay blank.
const PATIENCE = 4000; // milliseconds before offering to reload

function showNotice(canvas) {
  const box = canvas.parentElement;
  if (!box) return { offerReload() {}, remove() {} }; // thumbnails are never on the page
  const notice = Object.assign(document.createElement('div'), { className: 'graphics-notice' });
  const text = Object.assign(document.createElement('p'), { textContent: 'The 3D view stopped. Bringing it back.' });
  text.setAttribute('role', 'status');
  notice.append(text);
  box.append(notice);
  return {
    offerReload() {
      if (notice.childElementCount > 1) return;
      text.textContent = 'The 3D view stopped. Your work is saved.';
      notice.append(Object.assign(document.createElement('button'), { type: 'button', textContent: 'Reload the page', onclick: () => location.reload() }));
    },
    remove: () => notice.remove(),
  };
}

// `rebuild` makes every program, texture and shape again. The browser threw them away.
// `quiet` is for decoration nobody would miss for a moment.
export function recoverGraphics(canvas, rebuild, { quiet = false } = {}) {
  let notice = null;
  let timer = null;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault(); // without this the browser never gives the view back
    if (!quiet) notice ??= showNotice(canvas);
    clearTimeout(timer);
    timer = setTimeout(() => notice?.offerReload(), PATIENCE);
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    clearTimeout(timer);
    try {
      await rebuild();
      notice?.remove();
      notice = null;
      canvas.dispatchEvent(new Event('recovered'));
      window.dispatchEvent(new CustomEvent('clearpath-settings')); // every view draws again
    } catch (error) {
      console.warn(error.message);
      notice?.offerReload();
    }
  });
}
