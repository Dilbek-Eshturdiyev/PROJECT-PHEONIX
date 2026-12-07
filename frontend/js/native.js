// The same pages also run inside the Phoenix apps, carried inside them (not loaded from the website):
// - the computer app (desktop/, Electron): window.phoenixDesktop comes from its preload script;
// - the phone app (app/, Capacitor): window.Capacitor.
// Here live the few things that differ there: sign-in goes through the system browser and comes back
// to the app, instead of leaving the page.
const cap = window.Capacitor;
export const onAndroid = !!cap?.isNativePlatform?.();
export const onDesktop = !!window.phoenixDesktop;
export const isApp = onAndroid || onDesktop;

// The phone app's own address (AndroidManifest.xml intent-filter).
export const ANDROID_RETURN = 'uz.phoenix.signs://auth';
// The computer app listens on a random local port only while a sign-in is waiting (desktop/src/auth.js).
const DESKTOP_RETURN = /^http:\/\/127\.0\.0\.1:\d{2,5}$/;

/** Is this a place the website may hand a Google/GitHub answer on to? Only the person's own app. */
export const isAppReturn = target => target === ANDROID_RETURN || DESKTOP_RETURN.test(target);

/** The link that gives ?code&state to the app. On an Android phone an intent:// link opens it most reliably. */
export function appReturnLink(target, search) {
  if (DESKTOP_RETURN.test(target)) return target + '/auth' + search;
  if (/Android/i.test(navigator.userAgent)) return 'intent://auth' + search + '#Intent;scheme=uz.phoenix.signs;package=uz.phoenix.signs;end';
  return target + search;
}

/** Inside an app: where the answer should come back to. Null on the website. */
export async function appReturn() {
  if (onDesktop) return window.phoenixDesktop.authReturn();
  if (onAndroid) return ANDROID_RETURN;
  return null;
}

/** Inside an app: open the Google/GitHub page in the system browser (Google refuses sign-in inside apps). */
export async function openInBrowser(url) {
  if (onDesktop) return window.phoenixDesktop.openAuth(url);
  if (onAndroid) return cap.Plugins.Browser.open({ url });
}

// Phone: the browser opened the app's address. Close the browser and finish the sign-in on this page.
// (The computer app reloads the page with ?code&state itself.)
if (onAndroid && cap.Plugins?.App) {
  const back = url => {
    if (!url || !url.startsWith(ANDROID_RETURN)) return;
    try { if (sessionStorage.getItem('phoenix_app_back') === url) return; sessionStorage.setItem('phoenix_app_back', url); } catch (e) {}
    cap.Plugins.Browser?.close?.().catch?.(() => {});
    location.replace(location.pathname + new URL(url).search);
  };
  cap.Plugins.App.addListener('appUrlOpen', e => back(e.url));
  // the app was closed while the person was in the browser: it starts from that address
  cap.Plugins.App.getLaunchUrl?.().then(r => back(r?.url)).catch(() => {});
}

/** The installed app's version ("1.2.40"), or '' on the website. */
export async function appVersion() {
  try {
    if (onDesktop) return window.phoenixDesktop.version || '';
    if (onAndroid) return (await cap.Plugins.App.getInfo()).version || '';
  } catch (e) { /* not known */ }
  return '';
}
