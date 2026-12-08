// Payment page (#tolov): Phoenix Pro or Ultra by card form, or Pro by voucher only.
// Card payments are not connected to any processor: the form checks the details (brand, Luhn, expiry, CVV)
// and then says plainly that nothing was charged. A valid voucher covers the whole price and unlocks Pro.
import { onLangChange, t } from './i18n.js';
import { AuthError, PLANS, activatePro, findVoucher, fmtSum, onPlanChange, planId, who } from './plan.js';
import { BUY_KEY } from './pricing.js';
import { celebrate } from './celebrate.js';
import { RM } from './motion.js';
import { api, getAuth, setAuth } from './api.js';

const $ = (s, r = document) => r.querySelector(s);
const RANK = { free: 0, pro: 1, ultra: 2 };
// what the summary lists under each plan
const GETS = { pro: ['pr.w2t', 'pr.w3t'], ultra: ['pr.u2t', 'pr.u4t'] };

// ---------- card brands ----------
// Ordered: the first prefix that matches wins (Mir 2200-2204 before Mastercard 2221-2720, UzCard/Humo before UnionPay).
const BRANDS = [
  { id: 'uzcard', name: 'UzCard', re: /^(8600|5614)/, len: [16], cvv: 3 },
  { id: 'humo', name: 'Humo', re: /^9860/, len: [16], cvv: 3 },
  { id: 'mir', name: 'Mir', re: /^220[0-4]/, len: [16, 17, 18, 19], cvv: 3 },
  { id: 'visa', name: 'Visa', re: /^4/, len: [13, 16, 19], cvv: 3 },
  { id: 'mastercard', name: 'Mastercard', re: /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/, len: [16], cvv: 3 },
  { id: 'amex', name: 'American Express', re: /^3[47]/, len: [15], cvv: 4 },
  { id: 'unionpay', name: 'UnionPay', re: /^62/, len: [16, 17, 18, 19], cvv: 3 }
];
export const detectBrand = digits => BRANDS.find(b => b.re.test(digits)) || null;

// Drawn marks for each brand (simple wordmarks and shapes, not the official artwork).
const MARK = {
  visa: '<svg viewBox="0 0 60 24"><text x="30" y="19" text-anchor="middle" font-family="Onest,Arial,sans-serif" font-size="21" font-weight="900" font-style="italic" letter-spacing="-.5" fill="currentColor">VISA</text></svg>',
  mastercard: '<svg viewBox="0 0 40 24"><circle cx="15" cy="12" r="10" fill="#eb001b"/><circle cx="25" cy="12" r="10" fill="#f79e1b" fill-opacity=".9"/><path d="M20 3.3a10 10 0 0 1 0 17.4 10 10 0 0 1 0-17.4z" fill="#ff5f00"/></svg>',
  amex: '<svg viewBox="0 0 60 24"><rect x="1" y="2" width="58" height="20" rx="4" fill="#1f72cd"/><text x="30" y="16.5" text-anchor="middle" font-family="Onest,Arial,sans-serif" font-size="11" font-weight="800" fill="#fff" letter-spacing=".5">AMEX</text></svg>',
  uzcard: '<svg viewBox="0 0 84 24"><circle cx="11" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M7 8v4.5a4 4 0 0 0 8 0V8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><text x="24" y="17" font-family="Onest,Arial,sans-serif" font-size="13" font-weight="800" fill="currentColor">UZCARD</text></svg>',
  humo: '<svg viewBox="0 0 60 24"><path d="M4 18c3-9 8-13 12-13-2 4-2 8 1 13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><text x="21" y="17" font-family="Onest,Arial,sans-serif" font-size="14" font-weight="800" fill="currentColor">HUMO</text></svg>',
  mir: '<svg viewBox="0 0 50 24"><text x="25" y="18" text-anchor="middle" font-family="Onest,Arial,sans-serif" font-size="17" font-weight="900" fill="currentColor">МИР</text></svg>',
  unionpay: '<svg viewBox="0 0 60 24"><path d="M6 3h14l-4 18H2z" fill="#e21836"/><path d="M20 3h14l-4 18H16z" fill="#00447c"/><path d="M34 3h14l-4 18H30z" fill="#007b84"/><text x="25" y="16" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.5" font-weight="800" fill="#fff">UnionPay</text></svg>'
};

function luhn(d) {
  let sum = 0, alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = +d[i];
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return d.length > 11 && sum % 10 === 0;
}
const digitsOf = s => String(s || '').replace(/\D/g, '');
function groupCard(d, brand) {
  if (brand?.id === 'amex') return [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(' ');
  return d.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function initCheckout() {
  const root = $('[data-view=tolov]');
  const el = {
    who: $('#co-who'), done: $('#co-done'), forms: $('#co-forms'),
    sub: $('#co-sub'), disc: $('#co-disc'), discName: $('#co-disc-name'), discSum: $('#co-disc-sum'), total: $('#co-total'),
    card: $('#co-card'), vonly: $('#co-voucher'),
    num: $('#co-num'), exp: $('#co-exp'), cvv: $('#co-cvv'), v1: $('#co-v1'), v1apply: $('#co-v1-apply'), v1msg: $('#co-v1-msg'), v2: $('#co-v2'),
    cardErr: $('#co-card-err'), vErr: $('#co-v-err'), cardGo: $('#co-card-go'),
    cc: $('#cc'), ccNum: $('#cc-num'), ccExp: $('#cc-exp'), ccCvv: $('#cc-cvv'), ccBrand: $('#cc-brand'), numBrand: $('#co-num-brand')
  };
  let period = 'm', tab = 'card', voucher = null, brand = null, buy = 'pro';
  // error spec [key, vars] so a language switch re-renders it
  let cardErr = null, vErr = null, v1msg = null;

  const price = () => PLANS[buy].price[period];
  const sum = n => `${fmtSum(n)} ${t('pr.cur')}`;
  function paintBill() {
    root.querySelectorAll('[data-co-period]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.coPeriod === period)));
    root.querySelectorAll('[data-co-plan]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.coPlan === buy)));
    root.dataset.buy = buy;
    $('#co-plan-name').textContent = buy === 'ultra' ? 'Ultra' : 'Pro';
    $('#co-n').textContent = fmtSum(PLANS[buy].limit);
    ['#co-g2', '#co-g3'].forEach((id, i) => { const li = $(id); li.dataset.i18n = GETS[buy][i]; li.textContent = t(li.dataset.i18n); });
    el.sub.textContent = sum(price()) + t(period === 'm' ? 'pr.perM' : 'pr.perY');
    el.disc.hidden = !voucher;
    if (voucher) { el.discName.textContent = voucher.name; el.discSum.textContent = '−' + sum(Math.round(price() * voucher.pct / 100)); }
    const total = voucher ? Math.round(price() * (100 - voucher.pct) / 100) : price();
    el.total.textContent = total ? sum(total) : t('co.free');
    el.total.classList.toggle('zero', !total);
    el.cardGo.textContent = total ? t('co.pay', { sum: fmtSum(total) }) : t(buy === 'ultra' ? 'co.unlockU' : 'co.unlock');
  }
  const msg = (node, spec) => { node.textContent = spec ? t(spec[0], spec[1]) : ''; };
  function paintMsgs() {
    msg(el.cardErr, cardErr); msg(el.vErr, vErr); msg(el.v1msg, v1msg);
    el.v1msg.dataset.ok = String(!!voucher);
    el.cardErr.querySelector('button')?.remove();
    if (cardErr?.[0] === 'co.e.noCharge') {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'linkish'; b.textContent = t('co.toVoucher');
      b.addEventListener('click', () => setTab('voucher', true));
      el.cardErr.append(' ', b);
    }
  }

  // ---------- who is paying ----------
  function paintWho() {
    const u = who(), have = RANK[planId()] >= RANK[buy];
    el.done.hidden = !have;
    el.forms.hidden = have;
    const dt = $('#co-done-t'); dt.dataset.i18n = planId() === 'ultra' ? 'co.alreadyU' : 'co.already'; dt.textContent = t(dt.dataset.i18n);
    if (!u) {
      el.who.innerHTML = '';
      const p = document.createElement('p'); p.textContent = t('co.signin');
      const a = document.createElement('a'); a.className = 'ph-btn'; a.href = '#akkaunt'; a.textContent = t('co.signinBtn');
      a.addEventListener('click', () => { try { sessionStorage.setItem('phoenix_next', 'tolov'); } catch (e) {} });
      el.who.className = 'co-who need'; el.who.append(p, a);
    } else {
      el.who.className = 'co-who';
      el.who.innerHTML = '';
      const ini = document.createElement('span'); ini.className = 'co-ini'; ini.textContent = (u.name || u.email || '?').trim().charAt(0).toUpperCase();
      const s = document.createElement('span'); s.innerHTML = `<small></small><b></b>`;
      s.querySelector('small').textContent = t('co.as'); s.querySelector('b').textContent = u.email || u.name;
      el.who.append(ini, s);
    }
  }

  // ---------- tabs ----------
  function setTab(next, focus) {
    tab = next;
    root.querySelectorAll('[data-co-tab]').forEach(b => {
      const on = b.dataset.coTab === tab;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
    });
    root.querySelector('.co-tabs').dataset.on = tab;
    el.card.hidden = tab !== 'card'; el.vonly.hidden = tab !== 'voucher';
    const shown = tab === 'card' ? el.card : el.vonly;
    if (!RM) { shown.classList.remove('swap'); void shown.offsetWidth; shown.classList.add('swap'); }
    if (tab === 'voucher' && el.v1.value && !el.v2.value) el.v2.value = el.v1.value;
    if (focus) (tab === 'card' ? el.num : el.v2).focus();
  }

  // ---------- card fields ----------
  function onNum() {
    const d = digitsOf(el.num.value).slice(0, 19);
    const prev = brand?.id;
    brand = detectBrand(d);
    const caretAtEnd = el.num.selectionStart === el.num.value.length;
    el.num.value = groupCard(d, brand);
    if (caretAtEnd) el.num.setSelectionRange(el.num.value.length, el.num.value.length);
    el.ccNum.textContent = d ? groupCard(d.padEnd(brand?.id === 'amex' ? 15 : 16, '•'), brand) : '•••• •••• •••• ••••';
    if (prev !== brand?.id) {
      const mark = brand ? MARK[brand.id] : '';
      el.ccBrand.innerHTML = mark; el.numBrand.innerHTML = mark;
      el.numBrand.title = brand?.name || '';
      el.numBrand.setAttribute('aria-label', brand?.name || '');
      el.cc.dataset.brand = brand?.id || '';
      [el.ccBrand, el.numBrand].forEach(n => { if (!RM && brand) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } });
      el.cvv.maxLength = brand?.cvv || 4;
    }
    el.num.setAttribute('aria-invalid', 'false');
  }
  function onExp(e) {
    let d = digitsOf(el.exp.value).slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d;              // "5" -> "05"
    const del = e?.inputType?.startsWith('delete');
    el.exp.value = d.length > 2 || (d.length === 2 && !del) ? d.slice(0, 2) + '/' + d.slice(2) : d;
    el.ccExp.textContent = el.exp.value || 'MM/YY';
    el.exp.setAttribute('aria-invalid', 'false');
  }
  function onCvv() {
    el.cvv.value = digitsOf(el.cvv.value).slice(0, brand?.cvv || 4);
    el.ccCvv.textContent = el.cvv.value.replace(/\d/g, '•').padEnd(brand?.cvv || 3, '•');
    el.cvv.setAttribute('aria-invalid', 'false');
  }
  el.num.addEventListener('input', onNum);
  el.exp.addEventListener('input', onExp);
  el.cvv.addEventListener('input', onCvv);
  el.cvv.addEventListener('focus', () => el.cc.classList.add('flip'));
  el.cvv.addEventListener('blur', () => el.cc.classList.remove('flip'));

  function expOk(v) {
    const m = /^(\d{2})\/(\d{2})$/.exec(v); if (!m) return false;
    const mo = +m[1], yr = 2000 + +m[2]; if (mo < 1 || mo > 12) return false;
    const now = new Date(); const end = new Date(yr, mo, 1);   // first day after the expiry month
    return end > now && yr < now.getFullYear() + 20;
  }

  // ---------- voucher ----------
  function applyVoucher(input, out) {
    const code = input.value.trim();
    if (!code) { voucher = null; return ['co.vEmpty']; }
    const v = findVoucher(code);
    if (v && v.plan !== buy) { voucher = null; return ['co.vPlan']; }
    voucher = v;
    return v ? ['co.vOk', { name: v.name }] : ['co.vBad'];
  }
  el.v1apply.addEventListener('click', () => {
    v1msg = applyVoucher(el.v1); paintBill(); paintMsgs();
    el.v1.setAttribute('aria-invalid', String(!voucher));
    if (voucher && !RM) { el.total.classList.remove('hit'); void el.total.offsetWidth; el.total.classList.add('hit'); }
  });
  el.v1.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.v1apply.click(); } });
  el.v1.addEventListener('input', () => { if (voucher || v1msg) { voucher = null; v1msg = null; paintBill(); paintMsgs(); } });

  function needSignIn() {
    if (who()) return false;
    try { sessionStorage.setItem('phoenix_next', 'tolov'); } catch (e) {}
    location.hash = '#akkaunt';
    return true;
  }

  async function unlock(code) {
    const u = who();
    if (getAuth()?.token) {
      // Signed-in with Google/GitHub: redeem on the server so plan is real and badge appears
      try {
        const r = await api.redeemVoucher(code);
        setAuth({ ...getAuth(), user: r.user });
        if (r.user.is_admin) { location.hash = '#admin'; return true; }   // the owner's code: no celebration, straight to the panel
      } catch (e) {
        vErr = [e?.code === 'voucher_used' ? 'co.vUsed' : e?.code === 'plan_already' ? 'co.vHave' : 'co.vBad'];
        paintMsgs(); return false;
      }
    } else {
      // Local email account or guest: local-only Pro (no badge)
      try { activatePro({ voucher: code, period }); }
      catch (e) {
        if (e instanceof AuthError && e.code === 'signin') { needSignIn(); return false; }
        if (e instanceof AuthError && e.code === 'server') { vErr = ['co.vServer']; paintMsgs(); return false; }
        if (e instanceof AuthError && e.code === 'voucher') { vErr = ['co.vBad']; paintMsgs(); return false; }
        throw e;
      }
    }
    celebrate({ name: u?.name || (u?.email || '').split('@')[0], gift: findVoucher(code)?.name || '', plan: planId() });
    return true;
  }

  el.card.addEventListener('submit', async e => {
    e.preventDefault();
    cardErr = null;
    const d = digitsOf(el.num.value);
    const bad = [];
    if (!(brand ? brand.len.includes(d.length) : d.length >= 12) || !luhn(d)) bad.push([el.num, ['co.e.num']]);
    if (!expOk(el.exp.value)) bad.push([el.exp, ['co.e.exp']]);
    const need = brand?.cvv || 3;
    if (el.cvv.value.length !== need) bad.push([el.cvv, ['co.e.cvv', { n: need }]]);
    bad.forEach(([n]) => n.setAttribute('aria-invalid', 'true'));
    if (bad.length) { cardErr = bad[0][1]; paintMsgs(); bad[0][0].focus(); shake(el.card); return; }
    // voucher typed but not applied yet: apply it now
    if (el.v1.value.trim() && !voucher) { v1msg = applyVoucher(el.v1); paintBill(); }
    if (voucher && voucher.pct >= 100) { if (needSignIn()) return; await unlock(el.v1.value); return; }
    cardErr = ['co.e.noCharge']; paintMsgs();
  });

  el.vonly.addEventListener('submit', async e => {
    e.preventDefault();
    const code = el.v2.value.trim();
    if (!code) { vErr = ['co.vEmpty']; el.v2.setAttribute('aria-invalid', 'true'); paintMsgs(); return; }
    if (getAuth()?.token) {
      // Server sign-in: the server validates (server-only vouchers live there); a known Pro voucher on Ultra is refused here
      const known = findVoucher(code);
      if (known && known.plan !== buy) { vErr = ['co.vPlan']; el.v2.setAttribute('aria-invalid', 'true'); paintMsgs(); shake(el.vonly); return; }
      vErr = null; voucher = null; paintMsgs(); paintBill();
      await unlock(code);
      return;
    }
    vErr = applyVoucher(el.v2);
    if (!voucher) { el.v2.setAttribute('aria-invalid', 'true'); paintMsgs(); paintBill(); shake(el.vonly); el.v2.focus(); return; }
    vErr = null; paintMsgs(); paintBill();
    if (needSignIn()) return;
    await unlock(el.v2.value);
  });
  el.v2.addEventListener('input', () => { el.v2.setAttribute('aria-invalid', 'false'); if (vErr) { vErr = null; paintMsgs(); } });

  function shake(node) { if (RM) return; node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); }

  root.querySelectorAll('[data-co-period]').forEach(b => b.addEventListener('click', () => { period = b.dataset.coPeriod; paintBill(); }));
  function setBuy(next) {
    if (next !== 'pro' && next !== 'ultra') return;
    buy = next;
    // a voucher for the other plan no longer applies
    if (voucher && voucher.plan !== buy) { voucher = null; v1msg = ['co.vPlan']; }
    paintBill(); paintMsgs(); paintWho();
  }
  root.querySelectorAll('[data-co-plan]').forEach(b => b.addEventListener('click', () => setBuy(b.dataset.coPlan)));
  root.querySelectorAll('[data-co-tab]').forEach(b => {
    b.addEventListener('click', () => setTab(b.dataset.coTab));
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      setTab(tab === 'card' ? 'voucher' : 'card', false);
      root.querySelector(`[data-co-tab=${tab}]`).focus();
    });
  });

  onLangChange(() => { paintBill(); paintMsgs(); paintWho(); });
  onPlanChange(paintWho);
  setTab('card'); paintBill(); paintWho();

  return {
    enter() {
      // the period chosen on the pricing page carries over
      const p = document.querySelector('[data-view=narxlar] [data-period][aria-pressed=true]')?.dataset.period;
      if (p) period = p;
      // the plan picked on the pricing page (or the Account page); with nothing picked, the next plan up
      let want = null; try { want = sessionStorage.getItem(BUY_KEY); sessionStorage.removeItem(BUY_KEY); } catch (e) {}
      setBuy(want || (planId() === 'pro' ? 'ultra' : buy));
    }
  };
}
