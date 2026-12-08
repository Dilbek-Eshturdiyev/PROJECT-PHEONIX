// Two small jobs that run on every page:
// 1. Heartbeat: a signed-in person's open page asks the server who they are every 30 s. That is what the
//    admin panel's "online" counts, and it is how a plan given by the owner shows up without a refresh.
// 2. The owner's announcement: when the site opens (and about once a minute after) the active message,
//    "Muhim yangilik" or "Xabar", shows once per person until they close it.
import { api, getAuth, getMode, setAuth } from './api.js';
import { t } from './i18n.js';

const SEEN = 'phoenix_ann_seen';
const BEAT_MS = 30000;
const ANN_MS = 60000;

const seen = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN) || '[]')); } catch (e) { return new Set(); } };
const remember = id => { try { const s = seen(); s.add(id); localStorage.setItem(SEEN, JSON.stringify([...s].slice(-50))); } catch (e) {} };

let open = null;

function show(a) {
  if (open) return;
  const box = document.createElement('div');
  box.className = 'ann'; box.dataset.kind = a.kind;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const card = document.createElement('div'); card.className = 'ann-card';
  const tag = document.createElement('span'); tag.className = 'ann-tag';
  tag.dataset.i18n = a.kind === 'news' ? 'ann.news' : 'ann.notice'; tag.textContent = t(tag.dataset.i18n);
  card.append(tag);
  box.setAttribute('aria-label', tag.textContent);
  if (a.title) { const h = document.createElement('h2'); h.textContent = a.title; card.append(h); }
  const p = document.createElement('p'); p.textContent = a.text;   // text only: never HTML
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ph-btn';
  btn.dataset.i18n = 'ann.ok'; btn.textContent = t('ann.ok');
  const close = () => { remember(a.id); box.remove(); open = null; removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  btn.addEventListener('click', close);
  box.addEventListener('click', e => { if (e.target === box) close(); });
  addEventListener('keydown', onKey);
  card.append(p, btn); box.append(card);
  document.body.append(box); open = box;
  btn.focus();
}

async function checkAnnouncements() {
  if (getMode() !== 'live' || open) return;
  try {
    const { announcements } = await api.announcements();
    const done = seen();
    const next = announcements.find(a => !done.has(a.id));
    if (next) show(next);
  } catch (e) { /* server busy: next round */ }
}

async function beat() {
  if (document.hidden || getMode() !== 'live' || !getAuth()?.token) return;
  try {
    const { user } = await api.me();
    const old = getAuth()?.user;
    // only touch the stored account when something changed (a new plan, admin on/off), so nothing repaints for nothing
    if (old && ['plan', 'plan_until', 'is_admin'].some(k => old[k] !== user[k])) setAuth({ ...getAuth(), user });
  } catch (e) { /* offline or signed out: api.js already handled a 401 */ }
}

export function initAnnouncements() {
  checkAnnouncements(); beat();
  setInterval(beat, BEAT_MS);
  setInterval(checkAnnouncements, ANN_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { beat(); checkAnnouncements(); } });
}
