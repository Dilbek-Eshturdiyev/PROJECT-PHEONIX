// Phoenix website entry: page router (#landing, #suhbat, #learn, #history, #resurslar, #sozlamalar, #narxlar, #akkaunt, #tolov, #maxfiylik, #shartlar, #ilovalar), site language,
// entrance animation, landing storyboard, bottom dock.
import { applyTheme, initSettingsView, setThemeSwitcher, settings } from './settings.js';
import { burnTheme } from './theme-fx.js';
import { api, apiBase, getMode, resolveMode } from './api.js';
import { applyI18n, getLang, onLangChange, setLang, t } from './i18n.js';
import { initLearn } from './learn.js';
import { initHistory } from './history.js';
import { RM } from './motion.js';
import './perf.js';   // light mode on slow computers: turns off glass blur (html.lite)
import { initEffects } from './effects.js';
import { initFly, initProgress, replayFly } from './fly.js';
import { initResources } from './resources.js';
import { initPricing } from './pricing.js';
import { initApps } from './apps.js';
import { finishOAuth, handBackToApp, initAccount } from './account.js';
import { appVersion, isApp } from './native.js';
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
  // The apps have no home page (that is the website's introduction): they open on the conversation.
  const home = isApp ? 'suhbat' : 'landing';
  let name = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : home;
  if (isApp && (name === 'landing' || name === 'ilovalar')) name = home;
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

// Entrance: the logo draws itself, the overlay wipes up, then the hero assembles.
function intro() {
  const html = document.documentElement, ov = $('#intro');
  const view = $('section[data-view]:not([hidden])');
  const items = $$('header[data-intro]').concat(view ? $$('[data-intro]', view) : []);
  items.forEach((el, i) => el.style.setProperty('--d', i));
  // an app opens straight on its work screen, no entrance show
  if (RM || !ov || isApp) { ov?.remove(); html.classList.remove('phx-pre'); html.classList.add('phx-ready'); return; }
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    ov.classList.add('out');
    setTimeout(() => { html.classList.remove('phx-pre'); html.classList.add('phx-go', 'phx-ready'); }, 120);
    setTimeout(() => ov.remove(), 900);
    setTimeout(() => html.classList.remove('phx-go'), 2600);
  };
  ov.addEventListener('click', finish);
  setTimeout(finish, 1250);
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

// Home: the ten sign languages. The two that read signs today get big tiles; the other eight are
// smaller tiles marked "coming soon". Every tile opens a conversation or the dictionary in that language.
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
function paintLangs10(lang = getLang()) {
  const ready = $('#l10-ready'), grid = $('#l10-grid'); if (!ready || !grid) return;
  const acts = l => `<span class="l10-acts">
      <a class="l10-act l10-act--go" href="#suhbat" data-sign="${l.code}"><span>${esc(t('l10.talk'))}</span>${ARROW}</a>
      <a class="l10-act" href="#learn" data-sign="${l.code}">${esc(t('l10.dict'))}</a></span>`;
  ready.innerHTML = SIGN_LANGS.filter(l => l.ready).map((l, i) => `
    <article class="l10-big" style="--i:${i}">
      <span class="l10-abbr" aria-hidden="true">${esc(l.abbr)}</span>
      <span class="l10-tag">${esc(t('l10.ready'))}</span>
      <h3 class="l10-name">${esc(langName(l, lang))}</h3>
      <p class="l10-region">${esc(langRegion(l, lang))}</p>
      ${acts(l)}
    </article>`).join('');
  grid.innerHTML = SIGN_LANGS.filter(l => !l.ready).map((l, i) => `
    <li class="l10-card" style="--i:${i}">
      <span class="l10-abbr" aria-hidden="true">${esc(l.abbr)}</span>
      <h3 class="l10-name">${esc(langName(l, lang))}</h3>
      <p class="l10-region">${esc(langRegion(l, lang))}</p>
      ${acts(l)}
    </li>`).join('');
}
function initLangs10() {
  paintLangs10();
  // a tile's link picks that language for the whole site, then the page opens as usual
  $('#tillar')?.addEventListener('click', e => {
    const a = e.target.closest('a[data-sign]'); if (a) settings.set('sign', a.dataset.sign);
  });
  // tiles rise in, one after another, the first time each group comes into view
  const groups = ['#l10-ready', '#l10-grid'].map(s => $(s)).filter(Boolean);
  if (RM || !('IntersectionObserver' in window)) { groups.forEach(g => g.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  groups.forEach(g => { g.classList.add('l10-wait'); io.observe(g); });
}
// Settings > sign language: all ten can be picked; the ones without a model yet say so.
function paintSignSelect(lang = getLang()) {
  const sel = $('#set-sign'); if (!sel) return;
  sel.innerHTML = BY_READY.map(l => `<option value="${l.code}">${esc(langName(l, lang))}${l.ready ? '' : ' · ' + esc(t('l10.soon'))}</option>`).join('');
  sel.value = settings.get('sign');
}

// Hero mark: the big logo leans a little toward the pointer, and the small one in the top bar
// only appears once the big one has scrolled away.
function initHeroMark() {
  const mark = $('#hero-mark'); if (!mark) return;
  const html = document.documentElement;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => html.classList.toggle('past-mark', !e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(mark);
  } else html.classList.add('past-mark');
  if (RM || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0, px = 0, py = 0;
  addEventListener('pointermove', e => {
    if ($('#landing').hidden || scrollY > innerHeight) return;
    px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5;
    raf ||= requestAnimationFrame(() => { raf = 0; mark.style.setProperty('--px', px.toFixed(3)); mark.style.setProperty('--py', py.toFixed(3)); });
  }, { passive: true });
}

// Storyboard: a long scroll drives one continuous position (0..5) through the five scenes.
// Each step is tall, so a scene stays on the stage for a good stretch of scrolling, and the
// position eases toward the scroll instead of jumping, so a fast flick still plays each scene through.
// Inside a scene, --lp (0..1) moves its parts: chips arrive one by one, the sentence writes itself, and so on.
function initStory() {
  const stage = $('#story-stage'), steps = $$('.story-steps .step'), story = $('#how');
  if (!stage || !steps.length || !story) return;
  const chips = $$('.sc-chip', stage);
  const narrow = matchMedia('(max-width: 960px)');
  let target = 0, cur = 0, raf = 0, near = false, shown = -1;

  const measure = () => {
    const line = innerHeight * (narrow.matches ? 0.72 : 0.55);   // the reading line
    let pos = 0;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= line) pos = i + Math.min(1, (line - r.top) / Math.max(1, r.height));
    });
    target = Math.min(steps.length - 0.001, pos);
  };
  const paint = () => {
    const scene = Math.floor(cur) + 1, lp = cur - Math.floor(cur);
    stage.style.setProperty('--lp', lp.toFixed(3));
    if (scene !== shown) {
      shown = scene;
      stage.dataset.scene = scene;
      steps.forEach(s => s.classList.toggle('on', s.dataset.step === String(scene)));
    }
    // scene 2: the three words arrive one after another as the scene is scrolled
    chips.forEach((c, i) => c.classList.toggle('on', scene > 2 || (scene === 2 && lp > 0.08 + i * 0.2)));
  };
  const frame = () => {
    raf = 0;
    measure();
    const d = target - cur;
    cur = RM || Math.abs(d) < 0.0015 ? target : cur + d * 0.075;   // ease toward the scroll position
    paint();
    if (near && cur !== target) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  // only work while the storyboard is on screen
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) wake(); }, { rootMargin: '20% 0px' }).observe(story);
  addEventListener('scroll', () => { if (near) wake(); }, { passive: true });
  addEventListener('resize', wake);
  measure(); cur = target; paint();
  // the frame counter on scene 1 ticks like a live camera
  const fps = $('#story-fps');
  if (fps && !RM) setInterval(() => { if (stage.dataset.scene === '1') fps.textContent = 14 + Math.round(Math.random() * 2); }, 700);
}

// Sections below the hero rise in once, as they first come into view.
function initReveal() {
  const els = $$('[data-reveal]');
  if (RM || !('IntersectionObserver' in window)) return;
  // Content is visible by default. Only once the visitor scrolls do sections still below the fold
  // wait for their entrance; anything already on screen is marked seen and never hidden.
  addEventListener('scroll', () => {
    els.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('seen'); });
    document.documentElement.classList.add('can-reveal');
  }, { once: true, passive: true });
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  els.forEach((el, i) => { el.style.setProperty('--r', i % 5); io.observe(el); });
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
  // A sign-in that started in the computer or phone app came back to this website: hand it to the app first.
  safe(handBackToApp);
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
  // inside the phone or computer app: no home page, no download buttons (index.html marks html.is-app early)
  if (isApp) {
    document.documentElement.classList.add('is-app');
    $('.dock-item[href="#landing"]')?.remove();   // the conversation already has its own dock button
    $$('a[href="#landing"]').forEach(a => { a.href = '#suhbat'; });
    const ver = $('#app-version');
    const paintVer = v => { if (ver && v) ver.textContent = t('app.ver', { v }); };
    appVersion().then(v => { paintVer(v); onLangChange(() => paintVer(v)); });
  } else {
    safe(initLangs10);
    safe(initHeroMark);
    safe(initStory);
    safe(initEffects);
    safe(initReveal);
  }
  safe(intro);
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

// The explainer videos (Settings, homepage) stop when you change page, so its sound doesn't follow you around the site.
window.addEventListener('hashchange', () => {
  document.querySelectorAll('#set-explainer, #video-slot video').forEach(v => { if (!v.paused) v.pause(); });
});
