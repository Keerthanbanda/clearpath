// Names an icon-only button when you point at it or tab to it. The name is the one
// screen readers already hear, so the tip itself is hidden from them.
const WAIT = 350; // ms before a tip shows for the mouse
const GAP = 8;
const WIDEST_ICON_BUTTON = 64;

export const tipName = (button) => (button.getAttribute('aria-label') || button.textContent || '').trim().replace(/\s+/g, ' ');

// Under the button if there's room, otherwise above it, and always inside the window.
export function tipPlace(button, tip, page) {
  const below = button.bottom + GAP;
  const top = below + tip.height > page.height ? button.top - GAP - tip.height : below;
  const middle = button.left + button.width / 2 - tip.width / 2;
  return { left: Math.max(GAP, Math.min(middle, page.width - tip.width - GAP)), top: Math.max(GAP, top) };
}

const isIconOnly = (button) => button.querySelector('svg') && button.getBoundingClientRect().width <= WIDEST_ICON_BUTTON;

export function startTooltips() {
  if (!HTMLElement.prototype.showPopover) return; // older browsers keep the plain buttons
  const tip = Object.assign(document.createElement('div'), { className: 'tooltip', popover: 'manual' });
  tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  let timer = 0;
  let current = null;

  const hide = () => {
    clearTimeout(timer);
    current = null;
    if (tip.matches(':popover-open')) tip.hidePopover();
  };
  const show = (button) => {
    if (!button.isConnected || !button.checkVisibility()) return;
    tip.textContent = tipName(button);
    if (!tip.textContent) return;
    if (!tip.matches(':popover-open')) tip.showPopover();
    const place = tipPlace(button.getBoundingClientRect(), tip.getBoundingClientRect(), { width: innerWidth, height: innerHeight });
    tip.style.left = `${place.left}px`;
    tip.style.top = `${place.top}px`;
  };
  const start = (target, wait) => {
    const button = target.closest?.('button, a');
    if (button === current) return;
    hide();
    if (!button || !isIconOnly(button)) return;
    current = button;
    timer = setTimeout(() => show(button), wait);
  };

  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') start(e.target, WAIT); });
  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) start(e.target, 0); });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
}
