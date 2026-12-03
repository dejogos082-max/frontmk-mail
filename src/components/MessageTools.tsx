export function animateElement(el: HTMLElement) {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  el.animate(
    [
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
}

export function pulseFeedback(el: HTMLElement | null) {
  if (!el) return;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  el.animate(
    [
      { transform: 'scale(0.96)' },
      { transform: 'scale(1.02)' },
      { transform: 'scale(1)' },
    ],
    { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
}