// #ilovalar: download the computer app for Windows, macOS or Linux.
// The files are built by .github/workflows/desktop-apps.yml and kept in the release "desktop" of the
// public repo pheonix_realeas (installers only, no code) under fixed names, so these links always give the newest build.
// The page asks GitHub (public API, CORS allowed) which files that release really holds. A file that is there gets a
// direct one-click download link with its real size; a missing one keeps "coming soon" instead of a GitHub 404 page.
// So the buttons switch on by themselves as soon as the workflow publishes (secret RELEASES_TOKEN, deploy/ILOVALAR-RELIZ.md).
import { onLangChange, t } from './i18n.js';
import { RM } from './motion.js';

const BASE = 'https://github.com/eshturdiyedilbek-max/pheonix_realeas/releases/download/desktop/';
const API = 'https://api.github.com/repos/eshturdiyedilbek-max/pheonix_realeas/releases/tags/desktop';
const CACHE_KEY = 'phoenix.desktopAssets';
const CACHE_MS = 10 * 60 * 1000;   // unauthenticated GitHub API allows 60 calls/hour per visitor IP

/** file name -> size in MB of each installer in the release. */
// The installers are published (public repo pheonix_realeas), so the buttons work even when GitHub's API can't be
// reached (ad blockers, rate limit). The API only refines the sizes.
let assets = { 'Phoenix-Windows.exe': 121, 'Phoenix-macOS.dmg': 223, 'Phoenix-Linux.deb': 102, 'Phoenix-Linux.AppImage': 126 };
let asking = null;
let fetched = false;
function loadAssets() {
  if (fetched) return Promise.resolve(assets);
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (c && Date.now() - c.at < CACHE_MS && c.files) { fetched = true; return Promise.resolve(assets = { ...assets, ...c.files }); }
  } catch { /* storage blocked or bad JSON: ask again */ }
  asking ??= fetch(API, { headers: { Accept: 'application/vnd.github+json' } })
    .then(r => (r.ok ? r.json() : { assets: [] }))
    .then(j => {
      const files = {};
      (j.assets || []).forEach(a => { if (a.state === 'uploaded' && a.size > 0) files[a.name] = Math.max(1, Math.round(a.size / 1048576)); });
      if (!Object.keys(files).length) return assets;
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), files })); } catch { /* ignore */ }
      fetched = true;
      return (assets = { ...assets, ...files });
    })
    .catch(() => assets)   // offline or rate-limited: keep the built-in sizes
    .finally(() => { asking = null; });
  return asking;
}
const OS = {
  win: { name: 'Windows', file: 'Phoenix-Windows.exe' },
  mac: { name: 'macOS', file: 'Phoenix-macOS.dmg' },
  linux: { name: 'Linux', file: 'Phoenix-Linux.deb', alt: { file: 'Phoenix-Linux.AppImage' } }
};

/** The visitor's system, best guess; phones and unknown systems get Windows (the most common). */
function detect() {
  const p = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
  const ua = navigator.userAgent.toLowerCase();
  if (/android|iphone|ipad/.test(ua)) return null;
  if (p.includes('mac') || ua.includes('mac os')) return 'mac';
  if (p.includes('linux') || ua.includes('linux') || ua.includes('cros')) return 'linux';
  if (p.includes('win') || ua.includes('windows')) return 'win';
  return null;
}

export function initApps() {
  const $ = s => document.querySelector(s);
  const mine = detect();
  let cur = mine || 'win';

  function paint(animate) {
    const o = OS[cur];
    document.querySelectorAll('[data-os]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.os === cur)));
    const name = $('#ap-name');
    name.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = o.name;
    name.append(span);
    if (animate && !RM) { name.classList.remove('swap'); void name.offsetWidth; name.classList.add('swap'); }
    $('#ap-yours').hidden = cur !== mine;
    $('#ap-req').textContent = t('apps.' + cur + '.req');
    const main = $('#ap-main');
    const have = assets || {};
    if (have[o.file]) {
      main.href = BASE + o.file;
      main.removeAttribute('aria-disabled');
      $('#ap-main-t').textContent = t('apps.dl', { os: o.name });
      $('#ap-file').textContent = o.file + ' · ' + have[o.file] + ' MB';
    } else {
      main.removeAttribute('href');
      main.setAttribute('aria-disabled', 'true');
      $('#ap-main-t').textContent = t('apps.soon', { os: o.name });
      $('#ap-file').textContent = t('apps.soonHint');
    }
    const alt = $('#ap-alt');
    alt.hidden = !o.alt || !have[o.alt.file];
    if (o.alt && have[o.alt.file]) { alt.href = BASE + o.alt.file; alt.textContent = t('apps.linux.alt', { mb: have[o.alt.file] }); }
    const list = $('#ap-steps');
    list.innerHTML = '';
    [1, 2, 3].forEach(i => {
      const li = document.createElement('li');
      li.textContent = t('apps.' + cur + '.s' + i);
      list.append(li);
    });
  }

  document.querySelectorAll('[data-os]').forEach(b => b.addEventListener('click', () => { cur = b.dataset.os; paint(true); }));
  // arrow keys move between the three system tabs
  $('.ap-os')?.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const keys = Object.keys(OS), i = keys.indexOf(cur);
    cur = keys[(i + (e.key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length];
    paint(true);
    document.querySelector(`[data-os="${cur}"]`)?.focus();
  });
  onLangChange(() => paint(false));
  const refresh = () => { paint(false); loadAssets().then(() => paint(false)); };
  refresh();
  return { enter: refresh };
}
