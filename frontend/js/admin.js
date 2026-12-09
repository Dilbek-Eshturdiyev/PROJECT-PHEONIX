// Admin panel (#admin): the owner's page. Money summary, who is online, all users with Pro/Ultra buttons,
// and announcements. The server decides who is admin on every request; this page only asks it.
// Interface is Uzbek only (it is the owner's tool). Every server value goes in with textContent.
import { api, getAuth, onAuthChange } from './api.js';

const REFRESH_MS = 5000;
const PLAN_NAME = { free: 'Bepul', pro: 'Pro', ultra: 'Ultra' };
const DOING = { sign: 'imo-ishora tarjima', chat: 'suhbatda' };
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');

function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  kids.flat().forEach(c => n.append(c instanceof Node ? c : document.createTextNode(c ?? '')));
  return n;
}

function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function ago(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return 'hozirgina';
  if (s < 3600) return Math.round(s / 60) + ' daqiqa oldin';
  if (s < 86400) return Math.round(s / 3600) + ' soat oldin';
  return Math.round(s / 86400) + ' kun oldin';
}
function left(iso) {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  return days > 0 ? `${when(iso)} (${days} kun qoldi)` : 'tugagan';
}

export function initAdmin() {
  const root = document.getElementById('adm-root');
  let timer = null, busy = false;
  const st = { q: '', plan: '', onlineOnly: false, days: '30' };
  let built = false;
  const $ = id => root.querySelector('#' + id);

  const isAdmin = () => !!getAuth()?.user?.is_admin;

  function build() {
    if (built) return; built = true;
    root.replaceChildren(
      h('h1', { class: 'title' }, 'Admin panel'),
      h('p', { class: 'intro' }, "Faqat sizga ko'rinadi. Ma'lumotlar har 5 soniyada yangilanadi."),
      h('p', { class: 'adm-err', id: 'adm-err', role: 'alert', hidden: true }),

      h('section', { class: 'adm-block' },
        h('h2', {}, 'Hozir saytda'),
        h('div', { class: 'adm-stats', id: 'adm-online' })),

      h('section', { class: 'adm-block' },
        h('h2', {}, 'Pul tushumlari'),
        h('p', { class: 'adm-warn', id: 'adm-warn' }),
        h('div', { class: 'adm-stats', id: 'adm-money' }),
        h('div', { class: 'adm-tablewrap' }, h('table', { class: 'adm-table', id: 'adm-src' }))),

      h('section', { class: 'adm-block' },
        h('h2', {}, 'Foydalanuvchilar ', h('span', { class: 'adm-count', id: 'adm-total' })),
        h('div', { class: 'adm-filters' },
          h('input', { type: 'search', id: 'adm-q', placeholder: 'Email yoki ism bo‘yicha qidirish', 'aria-label': 'Qidirish', maxlength: '100' }),
          h('select', { id: 'adm-plan', 'aria-label': 'Reja bo‘yicha' },
            h('option', { value: '' }, 'Barcha rejalar'), h('option', { value: 'free' }, 'Bepul'),
            h('option', { value: 'pro' }, 'Pro'), h('option', { value: 'ultra' }, 'Ultra')),
          h('label', { class: 'adm-check' }, h('input', { type: 'checkbox', id: 'adm-onl' }), ' Faqat onlayn'),
          h('label', { class: 'adm-days' }, 'Berish muddati: ',
            h('select', { id: 'adm-d', 'aria-label': 'Berilgan reja muddati' },
              h('option', { value: '30' }, '30 kun (oylik)'), h('option', { value: '7' }, '7 kun'),
              h('option', { value: '90' }, '90 kun'), h('option', { value: '365' }, '365 kun'),
              h('option', { value: '' }, 'cheksiz')))),
        h('div', { class: 'adm-tablewrap' }, h('table', { class: 'adm-table adm-users', id: 'adm-users' }))),

      h('section', { class: 'adm-block' },
        h('h2', {}, "E'lon (announcement)"),
        h('p', { class: 'caption muted' }, "Faol e'lon barcha foydalanuvchiga sayt yoki ilova ochilganda chiqadi. Har kim uni bir marta yopadi."),
        h('form', { class: 'adm-ann', id: 'adm-form' },
          h('select', { name: 'kind', 'aria-label': "E'lon turi" },
            h('option', { value: 'news' }, 'Muhim yangilik'), h('option', { value: 'notice' }, 'Xabar')),
          h('input', { name: 'title', maxlength: '100', placeholder: 'Sarlavha (ixtiyoriy)', 'aria-label': 'Sarlavha' }),
          h('textarea', { name: 'text', maxlength: '1000', rows: '3', required: true, placeholder: 'Xabar matni…', 'aria-label': 'Matn' }),
          h('button', { class: 'ph-btn', type: 'submit' }, 'Yuborish va yoqish')),
        h('div', { id: 'adm-anns', class: 'adm-anns' })));

    let t0;
    $('adm-q').addEventListener('input', e => { clearTimeout(t0); t0 = setTimeout(() => { st.q = e.target.value; loadUsers(); }, 250); });
    $('adm-plan').addEventListener('change', e => { st.plan = e.target.value; loadUsers(); });
    $('adm-onl').addEventListener('change', e => { st.onlineOnly = e.target.checked; loadUsers(); });
    $('adm-d').addEventListener('change', e => { st.days = e.target.value; });
    $('adm-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.currentTarget, d = Object.fromEntries(new FormData(f));
      try { await api.adminAnnounce({ kind: d.kind, title: d.title || '', text: d.text, active: true }); f.reset(); await loadAnns(); }
      catch (er) { fail(er); }
    });
  }

  function fail(e) {
    const el = $('adm-err'); if (!el) return;
    if (e?.status === 401 || e?.status === 403) { location.hash = '#akkaunt'; return; }
    el.textContent = e?.message || 'Xatolik';
    el.hidden = false;
  }
  const ok = () => { const el = $('adm-err'); if (el) el.hidden = true; };

  const stat = (label, value, sub) => h('div', { class: 'adm-stat' }, h('b', {}, String(value)), h('span', {}, label), sub ? h('small', {}, sub) : null);

  async function loadOverview() {
    const o = await api.adminOverview();
    $('adm-online').replaceChildren(
      stat('onlayn', o.online.now), stat('imo-ishora tarjima qilmoqda', o.online.signing),
      stat('suhbatda', o.online.chatting),
      stat("ro'yxatdan o'tgan", o.users.total, `Bepul ${o.users.by_plan.free} · Pro ${o.users.by_plan.pro} · Ultra ${o.users.by_plan.ultra}`),
      stat('7 kun ichida tugaydi', o.users.expiring_7d, 'Reja 30 kundan keyin o\u2018zi Bepulga qaytadi'));
    const m = o.money;
    $('adm-warn').textContent = m.payments_connected ? '' :
      "Haqiqiy to'lov tizimi hali ulanmagan: hozirgacha hech qanday haqiqiy pul tushmagan. Quyida voucher va qo'lda berilgan rejalarning ro'yxat narxi (Pro 39 000, Ultra 89 000 so'm/oy) bo'yicha qiymati.";
    $('adm-money').replaceChildren(
      stat("haqiqiy tushum, so'm", fmt(m.real_received)),
      stat("voucherlar qiymati, so'm", fmt(m.vouchers.worth), `${m.vouchers.count} ta`),
      stat("qo'lda berilgan qiymati, so'm", fmt(m.manual.worth), `${m.manual.count} ta`));
    const rows = m.by_source.map(r => h('tr', {}, h('td', {}, sourceName(r.source)), h('td', {}, String(r.count)), h('td', {}, fmt(r.worth))));
    $('adm-src').replaceChildren(
      h('thead', {}, h('tr', {}, h('th', {}, 'Manba'), h('th', {}, 'Soni'), h('th', {}, "Qiymati, so'm"))),
      h('tbody', {}, rows.length ? rows : h('tr', {}, h('td', { colspan: '3' }, "Hali hech narsa yo'q"))));
  }
  const sourceName = s => s.startsWith('voucher:') ? 'Voucher ' + s.slice(8) : s === 'admin' ? 'Admin panel' : s === 'script' ? 'set_plan skripti' : s;

  function planBtn(u, plan) {
    const cur = u.plan === plan;
    return h('button', {
      type: 'button', class: 'ph-btn ph-btn--quiet adm-pb', 'data-plan': plan, 'aria-pressed': String(cur), disabled: cur,
      onclick: async e => {
        const b = e.currentTarget; b.disabled = true;
        try { await api.adminSetPlan(u.id, plan, plan === 'free' ? null : (st.days ? +st.days : null)); await loadUsers(); }
        catch (er) { fail(er); b.disabled = false; }
      }
    }, plan === 'free' ? 'Bepulga qaytarish' : PLAN_NAME[plan] + ' berish');
  }

  async function loadUsers() {
    const r = await api.adminUsers({ q: st.q.trim(), plan: st.plan, online_only: st.onlineOnly ? 'true' : '' });
    $('adm-total').textContent = `(${r.total})`;
    const body = r.users.map(u => h('tr', { class: u.online ? 'is-online' : '' },
      h('td', {}, h('span', { class: 'adm-dot', title: u.online ? 'onlayn' : 'oflayn', 'data-on': String(u.online) }),
        h('b', {}, u.name || '—'), u.is_admin ? h('em', { class: 'adm-tag' }, 'admin') : null,
        h('br'), h('small', {}, u.email || '(email yo‘q)'),
        u.doing.length ? h('br') : null, u.doing.length ? h('small', { class: 'adm-doing' }, u.doing.map(d => DOING[d]).join(', ')) : null),
      h('td', {}, h('span', { class: 'adm-plan', 'data-plan': u.plan }, PLAN_NAME[u.plan] || u.plan)),
      h('td', {}, u.plan === 'free' ? '—' : u.plan_until ? left(u.plan_until) : 'cheksiz'),
      h('td', {}, u.online ? 'hozir' : ago(u.last_login_at), h('br'), h('small', {}, when(u.last_login_at))),
      h('td', { class: 'adm-act' }, planBtn(u, 'pro'), planBtn(u, 'ultra'), u.plan !== 'free' ? planBtn(u, 'free') : null)));
    $('adm-users').replaceChildren(
      h('thead', {}, h('tr', {}, ['Foydalanuvchi', 'Reja', 'Tugash muddati', 'Oxirgi kirish', 'Amal'].map(x => h('th', {}, x)))),
      h('tbody', {}, body.length ? body : h('tr', {}, h('td', { colspan: '5' }, 'Hech kim topilmadi'))));
  }

  async function loadAnns() {
    const r = await api.adminAnnouncements();
    $('adm-anns').replaceChildren(...(r.announcements.length ? r.announcements.map(a => h('article', { class: 'adm-a', 'data-on': String(a.active) },
      h('div', {}, h('span', { class: 'adm-tag' }, a.kind === 'news' ? 'Muhim yangilik' : 'Xabar'), ' ', h('small', {}, when(a.created_at))),
      a.title ? h('b', {}, a.title) : null, h('p', {}, a.text),
      h('div', { class: 'adm-act' },
        h('button', { type: 'button', class: 'ph-btn ph-btn--quiet', onclick: async () => { try { await api.adminAnnounceToggle(a.id, !a.active); await loadAnns(); } catch (e) { fail(e); } } }, a.active ? "O'chirish (yashirish)" : 'Yoqish'),
        h('button', { type: 'button', class: 'ph-btn ph-btn--quiet', onclick: async () => { try { await api.adminAnnounceDelete(a.id); await loadAnns(); } catch (e) { fail(e); } } }, "Butunlay o'chirish"))))
      : [h('p', { class: 'muted' }, "Hali e'lon yo'q")]));
  }

  async function refresh(all) {
    if (busy || !isAdmin()) return;
    busy = true;
    try { await Promise.all([loadOverview(), loadUsers(), all ? loadAnns() : null]); ok(); }
    catch (e) { fail(e); } finally { busy = false; }
  }

  function stop() { clearInterval(timer); timer = null; }
  onAuthChange(() => { if (!isAdmin()) stop(); });

  return {
    enter() {
      if (!isAdmin()) { location.hash = getAuth() ? '#akkaunt' : '#landing'; return; }
      build(); refresh(true);
      stop(); timer = setInterval(() => { if (!document.hidden) refresh(false); }, REFRESH_MS);
    },
    leave: stop,
  };
}
