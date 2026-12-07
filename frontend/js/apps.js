// #ilovalar: download the computer app for Windows, macOS or Linux.
// The files are built by .github/workflows/desktop-apps.yml and kept in the release "desktop" of the
// public repo phoenix-releases (installers only, no code) under fixed names, so these links always give the newest build.
// Until that release really holds the files (secret RELEASES_TOKEN, deploy/ILOVALAR-RELIZ.md), DESKTOP_READY stays
// false and the button says "coming soon" instead of sending people to a GitHub 404 page.
import { onLangChange, t } from './i18n.js';
import { RM } from './motion.js';

const DESKTOP_READY = false;
const BASE = 'https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/';
const OS = {
  win: { name: 'Windows', file: 'Phoenix-Windows.exe', mb: 95 },
  mac: { name: 'macOS', file: 'Phoenix-macOS.dmg', mb: 210 },
  linux: { name: 'Linux', file: 'Phoenix-Linux.deb', mb: 100, alt: { file: 'Phoenix-Linux.AppImage', mb: 125 } }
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
    if (DESKTOP_READY) {
      main.href = BASE + o.file;
      main.removeAttribute('aria-disabled');
      $('#ap-main-t').textContent = t('apps.dl', { os: o.name });
      $('#ap-file').textContent = o.file + ' · ~' + o.mb + ' MB';
    } else {
      main.removeAttribute('href');
      main.setAttribute('aria-disabled', 'true');
      $('#ap-main-t').textContent = t('apps.soon', { os: o.name });
      $('#ap-file').textContent = t('apps.soonHint');
    }
    const alt = $('#ap-alt');
    alt.hidden = !o.alt || !DESKTOP_READY;
    if (o.alt) { alt.href = BASE + o.alt.file; alt.textContent = t('apps.linux.alt', { mb: o.alt.mb }); }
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
  paint(false);
  return { enter: () => paint(false) };
}
