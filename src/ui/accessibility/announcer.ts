export const politeAnnouncerId = 'a11y-announcer-polite';
export const assertiveAnnouncerId = 'a11y-announcer-assertive';

export function announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const id = priority === 'assertive' ? assertiveAnnouncerId : politeAnnouncerId;
  const region = document.getElementById(id);
  if (!region) return;
  const language = document.documentElement.lang;
  region.textContent = '';
  window.requestAnimationFrame(() => {
    // Keep one-shot messages in their original language when the interface switches.
    region.lang = language;
    region.textContent = message;
  });
}
