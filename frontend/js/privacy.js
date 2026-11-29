// Legal pages: Privacy Policy (#maxfiylik, privacy-text.js) and Terms of Use (#shartlar, terms-text.js).
// Both render the same way: the text in the site language, a sticky contents list that follows the reader,
// a switch between the two documents, and a way back to the sign-up form when the reader came from it.
import { getLang, onLangChange } from './i18n.js';
import { EMAIL, POLICY, UPDATED, VERSION } from './privacy-text.js';
import { TERMS, TERMS_UPDATED, TERMS_VERSION } from './terms-text.js';
import { RM } from './motion.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// **bold**, [text](https://…), [text](#page) and {email}, on escaped text only.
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

// One legal page: `view` is its route, `p` the prefix of its element ids, `doc` its text per language.
function legalPage({ view, p, doc, version, updated }) {
  const $p = id => $(`#${p}-${id}`);
  let spy = null, atEnd = () => {};

  function render() {
    const lang = getLang(), D = doc[lang] || doc.uz;
    $p('title').textContent = D.title;
    $p('lead').textContent = D.lead;
    $p('meta').innerHTML = `<span>${esc(D.updated)} <time datetime="${updated}">${esc(fmtDate(updated, lang))}</time></span><span>${esc(D.version)} ${version}</span>`;
    $p('back-t').textContent = D.back;
    $p('glance-t').textContent = D.glanceT;
    $p('glance').innerHTML = D.glance.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('');
    $p('toc-t').textContent = D.toc;
    $p('toc').innerHTML = D.sections.map(s => `<li><a href="#${view}" data-sec="${s.id}">${esc(s.h)}</a></li>`).join('');
    $p('body').innerHTML = D.sections.map(s => `<section class="pp-sec" id="${p}-${s.id}" aria-labelledby="${p}-h-${s.id}"><h2 id="${p}-h-${s.id}" tabindex="-1">${esc(s.h)}</h2>${s.body.map(block).join('')}</section>`).join('');
    watch();
  }

  // Highlight the section being read in the contents list.
  function watch() {
    spy?.disconnect();
    const body = $p('body');
    const links = new Map([...$p('toc').querySelectorAll('a')].map(a => [a.dataset.sec, a]));
    const seen = new Set();
    spy = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)));
      const first = [...body.querySelectorAll('.pp-sec')].find(s => seen.has(s.id));
      if (first) mark(first.id);
    }, { rootMargin: '-20% 0px -60% 0px' });
    body.querySelectorAll('.pp-sec').forEach(s => spy.observe(s));
    function mark(id) { links.forEach((a, k) => a.toggleAttribute('aria-current', `${p}-${k}` === id)); }
    // The last short sections never reach the reading band: at the very bottom, the last one is current.
    atEnd = () => { if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) mark(body.querySelector('.pp-sec:last-child')?.id); };
  }

  render();
  onLangChange(render);
  addEventListener('scroll', () => { if (!$(`[data-view=${view}]`).hidden) atEnd(); }, { passive: true });
  // Contents links scroll inside the page; the hash stays on this view so the router keeps it.
  $p('toc').addEventListener('click', e => {
    const a = e.target.closest('a[data-sec]'); if (!a) return;
    e.preventDefault();
    const sec = document.getElementById(`${p}-${a.dataset.sec}`);
    sec?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    sec?.querySelector('h2')?.focus({ preventScroll: true });
  });
  return {
    enter() {
      let from = null; try { from = sessionStorage.getItem('phoenix_pp_from'); } catch (e) {}
      $p('back').hidden = from !== 'signup';
    },
    // Moving between the two legal pages keeps the way back to sign-up; anywhere else forgets it.
    leave() { if (!['#maxfiylik', '#shartlar'].includes(location.hash)) try { sessionStorage.removeItem('phoenix_pp_from'); } catch (e) {} }
  };
}

export const initPrivacy = () => legalPage({ view: 'maxfiylik', p: 'pp', doc: POLICY, version: VERSION, updated: UPDATED });
export const initTerms = () => legalPage({ view: 'shartlar', p: 'tu', doc: TERMS, version: TERMS_VERSION, updated: TERMS_UPDATED });
