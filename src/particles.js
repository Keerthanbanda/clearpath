// Breaks a picture into dots that drift apart and then heal back into place.
import { isStill } from './motion-setting.js';

const STEP = 3; // pixels between dots
const SECONDS = 0.95;
const easeOut = (t) => 1 - (1 - t) ** 3;

// Find the dots by drawing the picture small and looking at which pixels are filled.
async function dotsOf(svg, width, height) {
  const picture = document.querySelector(svg.querySelector('use').getAttribute('href'));
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${width}" height="${height}" color="#000">${picture.innerHTML}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(markup)}`;
  await image.decode();
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  c.drawImage(image, 0, 0);
  const { data } = c.getImageData(0, 0, width, height);
  const dots = [];
  for (let y = 0; y < height; y += STEP) {
    for (let x = 0; x < width; x += STEP) if (data[(y * width + x) * 4 + 3] > 120) dots.push({ x, y });
  }
  return dots;
}

export async function heal(svg, { spread = 26 } = {}) {
  if (isStill() || svg.dataset.healing) return;
  svg.dataset.healing = 'yes';
  const box = svg.getBoundingClientRect();
  const style = getComputedStyle(svg);
  const pad = parseFloat(style.paddingLeft);
  const [width, height] = [Math.round(box.width - pad * 2), Math.round(box.height - pad * 2)];
  const canvas = Object.assign(document.createElement('canvas'), { className: 'healing', width: width + spread * 2, height: height + spread * 2 });
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `left:${box.left + window.scrollX + pad - spread}px;top:${box.top + window.scrollY + pad - spread}px`;
  try {
    const dots = (await dotsOf(svg, width, height)).map((dot) => {
      const turn = Math.random() * Math.PI * 2;
      const far = (0.3 + Math.random() * 0.7) * spread;
      return { ...dot, fromX: dot.x + Math.cos(turn) * far, fromY: dot.y + Math.sin(turn) * far, late: Math.random() * 0.3 };
    });
    document.body.append(canvas);
    svg.classList.add('is-dots');
    const c = canvas.getContext('2d');
    c.fillStyle = style.color;
    const start = performance.now();
    await new Promise((finish) => {
      const frame = (now) => {
        const t = (now - start) / 1000 / SECONDS;
        c.clearRect(0, 0, canvas.width, canvas.height);
        dots.forEach((dot) => {
          const share = easeOut(Math.min(Math.max((t - dot.late) / 0.7, 0), 1));
          c.fillRect(spread + dot.fromX + (dot.x - dot.fromX) * share, spread + dot.fromY + (dot.y - dot.fromY) * share, STEP - 0.6, STEP - 0.6);
        });
        if (t < 1) requestAnimationFrame(frame);
        else finish();
      };
      requestAnimationFrame(frame);
    });
  } finally {
    canvas.remove();
    svg.classList.remove('is-dots');
    delete svg.dataset.healing;
  }
}
