// After the first Google/GitHub sign-in: three short questions, saved on the server with the account.
//  1. how the person talks: "sign" (sign language user) or "voice" (hearing person)
//  2. age (only they see it)
//  3. what they want Phoenix for
// Asked once: when the account's profile is complete we never open it again on our own. The Account
// page reopens it (filled in) to change the answers. The partner in a conversation sees only the mode.
import { api, getAuth, getMode, onAuthChange, onModeChange, setAuth } from './api.js';
import { onLangChange, t } from './i18n.js';
import { RM } from './motion.js';

const $ = s => document.querySelector(s);
const LATER = 'phoenix_ob_later';   // "Later" waits until the next visit, not forever
const STEPS = 3;

let dlg, form, step = 1, editing = false;

const profileOf = () => getAuth()?.user?.profile || null;
const needsIt = () => !!getAuth()?.user && !profileOf()?.done;

function ageValue() {
  const raw = form.age.value.trim();
  if (!/^\d{1,3}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 5 && n <= 120 ? n : null;
}

function stepValid(n = step) {
  if (n === 1) return !!form.querySelector('input[name=mode]:checked');
  if (n === 2) return ageValue() !== null;
  return !!form.querySelector('input[name=purpose]:checked');
}

function paintAgeNote() {
  const note = $('#ob-age-note'), raw = form.age.value.trim(), n = ageValue();
  let key = '';
  if (raw && n === null) key = 'ob.ageBad';
  else if (n !== null && n < 13) key = 'ob.ageKid';
  note.dataset.key = key;
  note.dataset.tone = key === 'ob.ageBad' ? 'bad' : '';
  note.textContent = key ? t(key) : '';
  form.age.toggleAttribute('aria-invalid', key === 'ob.ageBad');
}

function paint() {
  dlg.querySelectorAll('.ob-step').forEach(s => { s.hidden = Number(s.dataset.step) !== step; });
  dlg.style.setProperty('--ob-k', String(step));
  dlg.dataset.step = String(step);
  $('#ob-n').textContent = String(step);
  $('#ob-back').hidden = step === 1;
  // "Later" only the first time round; while editing, closing keeps the saved answers
  const later = $('#ob-later');
  later.dataset.i18n = editing ? 'ob.cancel' : 'ob.later';
  later.textContent = t(later.dataset.i18n);
  later.hidden = step !== 1;
  const last = step === STEPS, nt = $('#ob-next-t');
  nt.dataset.i18n = last ? 'ob.save' : 'ob.next';
  nt.textContent = t(nt.dataset.i18n);
  $('#ob-next').disabled = !stepValid();
}

function go(n) {
  step = Math.min(STEPS, Math.max(1, n));
  err('');
  paint();
  const box = dlg.querySelector(`.ob-step[data-step="${step}"]`);
  if (!RM) { box.classList.remove('ob-enter'); void box.offsetWidth; box.classList.add('ob-enter'); }
  // step 2 goes straight to the number; the others start at the question, so nothing looks picked yet
  const target = step === 2 ? form.age : box.querySelector('.ob-h');
  setTimeout(() => target?.focus({ preventScroll: true }), RM ? 0 : 60);
}

function err(msg) { const e = $('#ob-err'); e.textContent = msg || ''; }

function fill() {
  const p = profileOf() || {};
  form.querySelectorAll('input[name=mode]').forEach(i => { i.checked = i.value === p.mode; });
  form.querySelectorAll('input[name=purpose]').forEach(i => { i.checked = i.value === p.purpose; });
  form.age.value = p.age ?? '';
  paintAgeNote();
}

/** Resolves once the questions are answered or put off (at once when they are not needed). The
 *  conversation page waits on it so a sign-in that returns there does not start searching behind them. */
const waiters = [];
export function whenOnboarded() {
  let later = false;
  try { later = !!sessionStorage.getItem(LATER); } catch (e) {}
  if (!dlg || !needsIt() || later || getMode() === 'offline') return Promise.resolve();
  return new Promise(res => waiters.push(res));
}
const release = () => waiters.splice(0).forEach(fn => fn());

/** Open the questions. edit=true from the Account page: filled in with the saved answers. */
export function openOnboarding(edit = false) {
  if (!dlg || !getAuth()?.user || dlg.open) return;
  editing = edit;
  fill();
  step = 1;
  paint();
  dlg.showModal();
  document.documentElement.classList.add('ob-open');
  go(1);
}

function close() {
  if (dlg.open) dlg.close();
  document.documentElement.classList.remove('ob-open');
}

function maybeAsk() {
  if (!needsIt() || getMode() === 'offline') return;
  try { if (sessionStorage.getItem(LATER)) return; } catch (e) {}
  // give the page (and a sign-in redirect) a moment to settle first
  setTimeout(() => { if (needsIt()) openOnboarding(false); }, RM ? 0 : 700);
}

async function save() {
  const mode = form.querySelector('input[name=mode]:checked')?.value;
  const purpose = form.querySelector('input[name=purpose]:checked')?.value;
  const age = ageValue();
  if (!mode) return go(1);
  if (age === null) return go(2);
  if (!purpose) return go(3);
  if (getMode() === 'offline') { err(t('ob.offline')); return; }
  const btn = $('#ob-next'), nt = $('#ob-next-t');
  btn.disabled = true; nt.textContent = t('ob.busy');
  try {
    const r = await api.saveProfile({ mode, age, purpose });
    setAuth({ ...getAuth(), user: r.user });
    close();
  } catch (e) {
    err(t('ob.fail', { msg: e.message || '' }));
    btn.disabled = false; nt.textContent = t('ob.save');
  }
}

export function initOnboarding() {
  dlg = $('#ob'); form = $('#ob-form');
  if (!dlg || typeof dlg.showModal !== 'function') return;

  form.addEventListener('change', e => {
    if (e.target.name === 'mode' && step === 1) { paint(); setTimeout(() => stepValid(1) && step === 1 && go(2), RM ? 0 : 320); return; }
    paint();
  });
  form.age.addEventListener('input', () => { paintAgeNote(); paint(); });
  const bump = d => {
    // empty field: the first tap lands on 18
    const cur = ageValue();
    form.age.value = String(cur === null ? 18 : Math.min(120, Math.max(5, cur + d)));
    paintAgeNote(); paint();
    if (!RM) { form.age.classList.remove('ob-tick-anim'); void form.age.offsetWidth; form.age.classList.add('ob-tick-anim'); }
  };
  $('#ob-minus').addEventListener('click', () => bump(-1));
  $('#ob-plus').addEventListener('click', () => bump(1));

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!stepValid()) return;
    if (step < STEPS) go(step + 1); else save();
  });
  $('#ob-back').addEventListener('click', () => go(step - 1));
  $('#ob-later').addEventListener('click', () => {
    if (!editing) { try { sessionStorage.setItem(LATER, '1'); } catch (e) {} }
    close();
  });
  // Esc: the same as "Later" the first time, a plain close while editing
  dlg.addEventListener('cancel', () => {
    if (!editing) { try { sessionStorage.setItem(LATER, '1'); } catch (e) {} }
    document.documentElement.classList.remove('ob-open');
  });
  dlg.addEventListener('close', () => { document.documentElement.classList.remove('ob-open'); release(); });

  onLangChange(() => { if (dlg.open) { paint(); paintAgeNote(); } });
  onAuthChange(a => { if (!a) { close(); release(); } else maybeAsk(); });
  onModeChange(maybeAsk);
  maybeAsk();
}
