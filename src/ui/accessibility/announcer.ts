export const politeAnnouncerId = 'a11y-announcer-polite';
export const assertiveAnnouncerId = 'a11y-announcer-assertive';

export function announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const id = priority === 'assertive' ? assertiveAnnouncerId : politeAnnouncerId;
  const region = document.getElementById(id);
  if (!region) return;
  region.textContent = '';
  window.requestAnimationFrame(() => {
    region.textContent = message;
  });
}
