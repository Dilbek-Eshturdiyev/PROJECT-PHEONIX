// Settings live in this browser only (docs/API.md section 8). One JSON object in localStorage.
const KEY = 'phoenix_settings';
const DEFAULTS = {
  voice: true,          // speak the final sentence with speechSynthesis
  smooth: true,         // ask the server to turn signs into a sentence (Gemini)
  sign: 'rsl',          // which sign language the camera reads
  target: 'uz',         // language of the sentence
  speechLang: 'auto',   // hearing person's language for subtitles
  saveHistory: true,
  motion: 'auto',       // animations: auto (follow the system) | on | off (js/motion.js)
  theme: 'light',       // the site is white by default; dark is available in Settings
  api: '',              // custom server URL, e.g. the Colab tunnel; empty = same server
  uiLang: 'uz',         // site language: uz | ru | en (i18n.js)
  chatName: '',         // name shown to the other person in a conversation (#suhbat), optional
  mascot: true,         // Burgutbek, the 3D eagle in the hero and on the dock (js/mascot.js)
  mascotVoice: true     // its cry when tapped (js/eagle-voice.js)
};

let state = { ...DEFAULTS };
try { state = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* storage blocked */ }

const listeners = new Set();

export const settings = {
  get: k => state[k],
  set(k, v) {
    state[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    listeners.forEach(fn => fn(k, v));
  },
  onChange: fn => listeners.add(fn)
};

// ?api=https://xxxx.trycloudflare.com in the address bar sets the server once (handy for the Colab link).
const fromUrl = new URLSearchParams(location.search).get('api');
if (fromUrl && /^https?:\/\//.test(fromUrl)) settings.set('api', fromUrl);

export function applyTheme() {
  const t = state.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

// The Settings theme select hands its change to the animated switcher in main.js when there is one.
let themeSwitcher = null;
export function setThemeSwitcher(fn) { themeSwitcher = fn; }

/** Wire the Settings page controls (data-set="key") to the store. */
export function initSettingsView() {
  document.querySelectorAll('[data-set]').forEach(el => {
    const k = el.dataset.set;
    if (el.type === 'checkbox') el.checked = !!state[k];
    else el.value = state[k] ?? '';
    el.addEventListener('change', () => {
      if (k === 'theme' && themeSwitcher) { themeSwitcher(el.value, el); return; }
      settings.set(k, el.type === 'checkbox' ? el.checked : el.value.trim());
      if (k === 'theme') applyTheme();
      if (k === 'motion') location.reload();   // motion is read once at start
    });
  });
}
