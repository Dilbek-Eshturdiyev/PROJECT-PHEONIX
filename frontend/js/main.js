// Phoenix website entry: page router (#landing, #suhbat, #learn, #history, #resurslar, #sozlamalar, #narxlar, #akkaunt, #tolov, #maxfiylik, #shartlar, #ilovalar), site language,
// a soft fade-in on load and on scroll, bottom dock.
import { applyTheme, initSettingsView, setThemeSwitcher, settings } from './settings.js';
import { burnTheme } from './theme-fx.js';
import { api, apiBase, getMode, resolveMode } from './api.js';
import { applyI18n, getLang, onLangChange, setLang, t } from './i18n.js';
import { initLearn } from './learn.js';
import { initHistory } from './history.js';
import { RM } from './motion.js';
import './perf.js';   // light mode on slow computers: turns off glass blur (html.lite)
import { initFly, initProgress, replayFly } from './fly.js';
import { initResources } from './resources.js';
import { initPricing } from './pricing.js';
import { initApps } from './apps.js';
import { finishOAuth, initAccount } from './account.js';
import { initPrivacy, initTerms } from './privacy.js';
import { initCheckout } from './checkout.js';
import { initCelebrate } from './celebrate.js';
import { initOnboarding } from './onboard.js';
import { chooseRole, initChat } from './chat.js';
import { isPro, isUltra, left, onPlanChange } from './plan.js';
import { BY_READY, SIGN_LANGS, langName, langRegion } from './signlangs.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const VIEWS = ['landing', 'suhbat', 'learn', 'history', 'resurslar', 'sozlamalar', 'narxlar', 'akkaunt', 'tolov', 'maxfiylik', 'shartlar', 'ilovalar'];
const pages = {};   // view name -> { enter(), leave() }
let routed = false;  // the first view arrives with the intro, later ones fade in

function route() {
  // the old one-screen translator became the conversation page; old links still land somewhere useful
  if (location.hash === '#translate') { history.replaceState(null, '', '#suhbat'); }
  const name = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'landing';
  $$('section[data-view]').forEach(v => {
    const on = v.dataset.view === name;
    if (!on && !v.hidden) pages[v.dataset.view]?.leave?.();
    v.hidden = !on;
    if (on && routed && !RM) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); replayFly(v); }
  });
  routed = true;
  $$('.dock-item, .top-link, .top-acct').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + name));
  document.documentElement.dataset.view = name;
  pages[name]?.enter?.();
  if (location.hash && location.hash !== '#landing') scrollTo(0, 0);
}

// The big button's second line: attempts left on this plan.
function paintLaunch() {
  const out = $('#launch-left'); if (!out) return;
  const n = left(), pro = isPro();
  out.textContent = n <= 0 && !pro ? t('launch.none') : t(isUltra() ? 'launch.leftUltra' : pro ? 'launch.leftPro' : 'launch.left', { n: n.toLocaleString('ru-RU') });
}

// Entrance: the top bar and the hero fade in once, one after another. Nothing moves, nothing covers the page.
function intro() {
  const html = document.documentElement;
  const view = $('section[data-view]:not([hidden])');
  const items = $$('header[data-intro]').concat(view ? $$('[data-intro]', view) : []);
  items.forEach((el, i) => el.style.setProperty('--d', i));
  html.classList.remove('phx-pre');
  if (RM) { html.classList.add('phx-ready'); return; }
  html.classList.add('phx-go', 'phx-ready');
  setTimeout(() => html.classList.remove('phx-go'), 1600);
}

// Site language: UZ / RU / EN buttons in the top bar and the select in Settings.
// Theme button: light <-> dark. The page burns into the dark theme from the button, or rises back into the light (js/theme-fx.js).
function effectiveTheme() {
  const d = document.documentElement.dataset.theme;
  return d || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function initThemeToggle() {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const paint = () => {
    const dark = effectiveTheme() === 'dark';
    btn.setAttribute('aria-label', t(dark ? 'theme.toLight' : 'theme.toDark'));
    btn.dataset.now = dark ? 'dark' : 'light';
  };
  // value: 'light' | 'dark' | 'auto'. origin: the control that was used, the fire starts there.
  const switchTo = (value, origin) => {
    const sel = $('[data-set=theme]');
    const commit = () => { settings.set('theme', value); applyTheme(); paint(); if (sel) sel.value = value; };
    const before = effectiveTheme();
    const after = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
    if (before === after) { commit(); return; }
    if (!burnTheme({ toDark: after === 'dark', origin, commit })) { if (sel) sel.value = settings.get('theme'); }
  };
  btn.addEventListener('click', () => {
    btn.classList.remove('lit'); void btn.offsetWidth; btn.classList.add('lit');
    switchTo(effectiveTheme() === 'dark' ? 'light' : 'dark', btn);
  });
  setThemeSwitcher(switchTo);
  settings.onChange(k => { if (k === 'theme') paint(); });
  onLangChange(paint);
  paint();
}

function initLanguage() {
  applyI18n();
  $$('[data-ui-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.uiLang)));
  const sel = $('#ui-lang');
  if (sel) { sel.value = getLang(); sel.addEventListener('change', () => setLang(sel.value)); }
  onLangChange(lang => {
    if (sel) sel.value = lang;
    paintLangs10(lang);
    paintSignSelect(lang);
    checkApi();
  });
}

// Home: the ten sign languages. The two that translate today are rows with "Talk" and "Dictionary";
// the other eight are one line of names. Every link picks that language for the whole site.
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function paintLangs10(lang = getLang()) {
  const ready = $('#l10-ready'), soon = $('#l10-soon'); if (!ready || !soon) return;
  ready.innerHTML = SIGN_LANGS.filter(l => l.ready).map(l => `
    <li class="home-lang">
      <span class="home-lang-abbr" aria-hidden="true">${esc(l.abbr)}</span>
      <span class="home-lang-t"><b>${esc(langName(l, lang))}</b><span>${esc(langRegion(l, lang))}</span></span>
      <span class="home-lang-acts">
        <a href="#suhbat" data-sign="${l.code}">${esc(t('l10.talk'))}</a>
        <a href="#learn" data-sign="${l.code}">${esc(t('l10.dict'))}</a>
      </span>
    </li>`).join('');
  soon.textContent = SIGN_LANGS.filter(l => !l.ready).map(l => langName(l, lang)).join(', ') + '.';
}
function initLangs10() {
  paintLangs10();
  $('#tillar')?.addEventListener('click', e => {
    const a = e.target.closest('a[data-sign]'); if (a) settings.set('sign', a.dataset.sign);
  });
}
// Settings > sign language: all ten can be picked; the ones without a model yet say so.
function paintSignSelect(lang = getLang()) {
  const sel = $('#set-sign'); if (!sel) return;
  sel.innerHTML = BY_READY.map(l => `<option value="${l.code}">${esc(langName(l, lang))}${l.ready ? '' : ' · ' + esc(t('l10.soon'))}</option>`).join('');
  sel.value = settings.get('sign');
}

// Dock: icons grow under the pointer like a desktop dock (pointer devices only).
function initDock() {
  const dock = $('.dock'); if (!dock) return;
  const items = $$('.dock-item', dock);
  if (RM || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const RANGE = 150, GROW = .55;
  let raf = 0, x = null;
  const paint = () => {
    raf = 0;
    items.forEach(it => {
      if (x === null) { it.style.setProperty('--m', 0); return; }
      const r = it.getBoundingClientRect();
      const d = Math.abs(x - (r.left + r.width / 2));
      const k = Math.max(0, 1 - d / RANGE);
      it.style.setProperty('--m', (Math.cos((1 - k) * Math.PI) + 1) / 2 * GROW);
    });
  };
  dock.addEventListener('pointermove', e => { x = e.clientX; dock.classList.add('magnify'); raf ||= requestAnimationFrame(paint); });
  dock.addEventListener('pointerleave', () => { x = null; dock.classList.remove('magnify'); raf ||= requestAnimationFrame(paint); });
}

// Settings > Server: show whether the chosen server answers.
async function checkApi() {
  const out = $('#api-status'); if (!out || $('[data-view=sozlamalar]').hidden) return;
  out.textContent = t('set.checking');
  await resolveMode();
  if (getMode() === 'offline') { out.textContent = t('set.failed', { url: apiBase() }); return; }
  try { const h = await api.health(); out.textContent = t('set.connected', { url: apiBase(), v: h.version }); }
  catch (e) { out.textContent = t('set.failed', { url: apiBase() }); }
}

// One broken part (an old browser missing a feature, blocked storage) must not stop the rest of
// the site from starting: each start-up step runs on its own and only logs its error.
function safe(fn) {
  try { return fn(); } catch (e) { console.error('[phoenix] start-up step failed:', fn.name, e); return undefined; }
}

async function init() {
  safe(applyTheme);
  safe(initLanguage);
  safe(initThemeToggle);
  safe(paintSignSelect);
  safe(initSettingsView);
  pages.learn = safe(initLearn);
  pages.history = safe(initHistory);
  pages.sozlamalar = { enter: checkApi };
  pages.resurslar = safe(initResources);
  pages.narxlar = safe(initPricing);
  pages.ilovalar = safe(initApps);
  pages.akkaunt = safe(initAccount);
  pages.maxfiylik = safe(initPrivacy);
  pages.shartlar = safe(initTerms);
  pages.tolov = safe(initCheckout);
  pages.suhbat = safe(initChat);
  // home page: the two mode buttons open the conversation page with that side already picked
  $$('.meet-btn').forEach(a => a.addEventListener('click', () => chooseRole(a.dataset.role)));
  safe(initCelebrate);
  safe(initOnboarding);
  paintLaunch(); onPlanChange(paintLaunch); onLangChange(paintLaunch);
  // the page uses the hash for routing, so the "How it works" link scrolls instead of changing it
  $('#to-how')?.addEventListener('click', e => { e.preventDefault(); $('#how').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); });
  safe(initLangs10);
  safe(intro);
  // inside the Android app or the computer app: hide the download buttons (they are for the website)
  if (window.Capacitor?.isNativePlatform?.() || window.phoenixDesktop) document.documentElement.classList.add('is-app');
  safe(initFly);
  safe(initProgress);
  safe(initDock);
  const onScroll = () => document.documentElement.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  await resolveMode();   // live if a server answers, else offline (the site still opens)
  finishOAuth();         // back from Google/GitHub? cleans the address bar now, signs in in the background
  addEventListener('hashchange', route);
  route();
  settings.onChange((k, v) => {
    if (k === 'api') checkApi();
    // a choice made elsewhere (the conversation page) shows up in Settings too
    const el = $(`[data-set="${k}"]`);
    if (el && el.type !== 'checkbox' && typeof v === 'string' && el.value !== v) el.value = v;
  });
}

init();

// The explainer video in Settings stops when you change page, so its sound doesn't follow you around the site.
window.addEventListener('hashchange', () => {
  const v = document.querySelector('#set-explainer'); if (v && !v.paused) v.pause();
});
