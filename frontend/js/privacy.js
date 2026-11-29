// Legal pages: Privacy Policy (#maxfiylik, privacy-text.js) and Terms of Use (#shartlar, terms-text.js).
// Both share one layout: title, a short "in short" card, a sticky contents list that follows the reader,
// and a way back to the sign-up form when the reader came from it. Element ids differ by prefix (pp / tu).
import { getLang, onLangChange } from './i18n.js';
import { EMAIL, POLICY, UPDATED as PP_UPDATED, VERSION as PP_VERSION } from './privacy-text.js';
import { TERMS, UPDATED as TU_UPDATED, VERSION as TU_VERSION } from './terms-text.js';
import { RM } from './motion.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// **bold**, [text](https://…) or [text](#page) and {email}, on escaped text only.
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\((#[a-z]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\{email\}/g, `<a class="pp-mail" href="mailto:${EMAIL}">${EMAIL}</a>`);
}

function block(b) {
  if (typeof b === 'string') return `<p>${inline(b)}</p>`;
  if (b.h3) return `<h3>${inline(b.h3)}</h3>`;
  if (b.list) return `<ul class="pp-list">${b.list.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`;
  if (b.rows) return `<dl class="pp-rows">${b.rows.map(([k, v]) => `<div><dt>${inline(k)}</dt><dd>${inline(v)}</dd></div>`).join('')}</dl>`;
  return '';
}

const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function fmtDate(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  // Browsers format uz-UZ dates unevenly ("2026 M11 28"), so Uzbek is written by hand.
  if (lang === 'uz') return `${y}-yil ${d}-${UZ_MONTHS[m - 1]}`;
  try { return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { return iso; }
}

// view: the route name; x: id prefix in index.html; DOC: { uz, ru, en } texts; updated/version: shown under the title.
function initLegal(view, x, DOC, updated, version) {
  const $ = s => document.getElementById(`${x}-${s}`);
  const root = document.querySelector(`[data-view=${view}]`);
  let spy = null, atEnd = () => {};

  function render() {
    const lang = getLang(), P = DOC[lang] || DOC.uz;
    $('title').textContent = P.title;
    $('lead').textContent = P.lead;
    $('meta').innerHTML = `<span>${esc(P.updated)} <time datetime="${updated}">${esc(fmtDate(updated, lang))}</time></span><span>${esc(P.version)} ${version}</span>`;
    $('back-t').textContent = P.back;
    $('glance-t').textContent = P.glanceT;
    $('glance').innerHTML = P.glance.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('');
    $('toc-t').textContent = P.toc;
    $('toc').innerHTML = P.sections.map(s => `<li><a href="#${view}" data-pp="${s.id}">${esc(s.h)}</a></li>`).join('');
    $('body').innerHTML = P.sections.map(s => `<section class="pp-sec" id="${x}-${s.id}" aria-labelledby="${x}-h-${s.id}"><h2 id="${x}-h-${s.id}" tabindex="-1">${esc(s.h)}</h2>${s.body.map(block).join('')}</section>`).join('');
    watch();
  }

  // Highlight the section being read in the contents list.
  function watch() {
    spy?.disconnect();
    const links = new Map([...$('toc').querySelectorAll('a')].map(a => [a.dataset.pp, a]));
    const secs = [...root.querySelectorAll('.pp-sec')], seen = new Set();
    const mark = id => links.forEach((a, k) => a.toggleAttribute('aria-current', `${x}-${k}` === id));
    spy = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)));
      const first = secs.find(s => seen.has(s.id));
      if (first) mark(first.id);
    }, { rootMargin: '-20% 0px -60% 0px' });
    secs.forEach(s => spy.observe(s));
    // The last short sections never reach the reading band: at the very bottom, the last one is current.
    atEnd = () => { if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) mark(secs.at(-1)?.id); };
  }

  render();
  onLangChange(render);
  addEventListener('scroll', () => { if (!root.hidden) atEnd(); }, { passive: true });
  // Contents links scroll inside the page; the hash stays on the view so the router keeps it.
  $('toc').addEventListener('click', e => {
    const a = e.target.closest('a[data-pp]'); if (!a) return;
    e.preventDefault();
    const sec = document.getElementById(`${x}-${a.dataset.pp}`);
    sec?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    sec?.querySelector('h2')?.focus({ preventScroll: true });
  });
  return {
    enter() {
      let from = null; try { from = sessionStorage.getItem('phoenix_pp_from'); } catch (e) {}
      $('back').hidden = from !== 'signup';
    },
    leave() { /* keep phoenix_pp_from: the reader may hop between the two documents before going back */ }
  };
}

export const initPrivacy = () => initLegal('maxfiylik', 'pp', POLICY, PP_UPDATED, PP_VERSION);
export const initTerms = () => initLegal('shartlar', 'tu', TERMS, TU_UPDATED, TU_VERSION);
