// Shared motion flag: true when the page should stay still.
// Settings > Animations decides: 'on' always animates, 'off' never does, 'auto' (default) follows
// the system "reduce motion" switch. On Windows that switch is Settings > Accessibility >
// Visual effects > Animation effects, and it is often off on office or low-end laptops, which
// made the site look frozen there; now the visitor can turn animations back on in Settings.
// ?motion=off is still used for still screenshots and reviews.
function choice() {
  try { return JSON.parse(localStorage.getItem('phoenix_settings') || '{}').motion || 'auto'; } catch (e) { return 'auto'; }
}
export const MOTION = choice();
export const OS_REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const RM = /[?&]motion=off\b/.test(location.search) || MOTION === 'off' || (MOTION !== 'on' && OS_REDUCE);
