// Conversation page (#suhbat): two people, each on their own device.
// One person is in sign mode (camera -> WS /ws/sign -> recognized words), the other in voice mode
// (microphone -> POST /api/stt -> subtitles). WS /ws/chat pairs them, by a random queue or a room code,
// and relays each side's text to the other. Typing works for both, so a conversation never stalls.
// The two also see each other: a WebRTC video call runs browser to browser, and /ws/chat only carries
// its setup messages (offer, answer, network candidates, camera on/off).
// Protocol: docs/API.md §10.
import { api, clientId, getAuth, isOffline, onAuthChange, onModeChange, openSignSocket, resolveMode, setAuth, wsUrl } from './api.js';
import { settings } from './settings.js';
import { getLang, onLangChange, t } from './i18n.js';
import { whenOnboarded } from './onboard.js';
import { RM } from './motion.js';
import { left, onPlanChange, paintFrame, paintTag, serverPlan, takeAttempt, who } from './plan.js';
import { replayFly } from './fly.js';
import { BY_READY, findLang, isKnown, isReady, langName } from './signlangs.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FRAME_W = 384, FRAME_H = 288, JPEG_Q = 0.7, MAX_BUFFERED = 512 * 1024, CHUNK_MS = 4000;
const TTS = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const ICON = {
  sign: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="13" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 10.5l6-3.5v10l-6-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  voice: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
};

// The home page buttons pick a side before the page opens.
let preRole = null;
export function chooseRole(role) { preRole = role; }

export function initChat() {
  const el = id => document.getElementById(id);
  const view = document.getElementById('suhbat'), html = document.documentElement;
  const st = {
    role: null, phase: 'pick', ws: null, room: null, kind: null, partner: null, userLeft: false,
    retry: 0, retryTimer: 0, statsTimer: 0, waitSpec: null, endedSpec: null, msgs: []
  };
  // a shared link (?xona=CODE#suhbat) fills the code in
  const linkCode = (new URLSearchParams(location.search).get('xona') || '').toUpperCase();

  // ---------- banners ----------
  const banners = new Map();
  function banner(id, status, label, text, action) {
    const box = el('ch-banners');
    let b = box.querySelector(`[data-id="${id}"]`);
    if (!label) { b?.remove(); banners.delete(id); return; }
    banners.set(id, [status, label, text, action]);
    if (!b) { b = document.createElement('div'); b.className = 'ph-banner'; b.dataset.id = id; box.appendChild(b); }
    b.dataset.status = status;
    b.setAttribute('role', status === 'danger' ? 'alert' : 'status');
    b.innerHTML = `<svg class="ph-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 5.5v5.5M10 13.5V15" stroke="currentColor" stroke-width="2"/></svg><div><span class="ph-banner__label">${esc(t(label))}</span>${text ? `<p>${esc(t(text))}</p>` : ''}</div>`;
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'ph-btn ph-btn--quiet'; btn.textContent = t(action.label);
      btn.addEventListener('click', action.run);
      b.querySelector('div').appendChild(btn);
    }
  }
  async function serverUp() {
    if (isOffline()) await resolveMode();
    if (!isOffline()) { banner('off'); return true; }
    banner('off', 'danger', 'ch.offL', 'ch.offT', { label: 'b.recheck', run: () => resolveMode() });
    return false;
  }
  onModeChange(() => { if (!isOffline()) banner('off'); });

  // ---------- phases: pick -> wait -> talk ----------
  function show(phase) {
    st.phase = phase;
    el('ch-pick').hidden = phase !== 'pick';
    el('ch-wait').hidden = phase !== 'wait';
    el('ch-talk').hidden = phase !== 'talk';
    view.dataset.phase = phase;
    if (phase !== 'wait') clearInterval(st.statsTimer);
    if (!RM) { const box = el('ch-' + phase); box.classList.remove('ch-in'); void box.offsetWidth; box.classList.add('ch-in'); }
  }

  function pickRole(role) {
    st.role = role;
    view.dataset.role = role;
    view.querySelectorAll('.ch-role').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
    el('ch-lang').hidden = role !== 'sign';
    const how = el('ch-how');
    const first = how.hidden;
    how.hidden = false;
    if (first && !RM) { how.classList.remove('ch-in'); void how.offsetWidth; how.classList.add('ch-in'); }
    if (first) how.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' });
  }
  view.querySelectorAll('.ch-role').forEach(b => b.addEventListener('click', () => pickRole(b.dataset.role)));

  // ---------- signing side: which sign language, which text language ----------
  // All ten can be picked. Ready ones translate signs; for the rest the call and typing work,
  // and a line under the grid says the camera-to-text part is coming.
  function paintLangPick() {
    const grid = el('ch-lang-grid'), lang = getLang();
    let cur = settings.get('sign');
    if (!isKnown(cur)) { cur = 'rsl'; settings.set('sign', cur); }
    grid.innerHTML = BY_READY.map((l, i) => `<button type="button" role="radio" class="ch-lang-opt${l.ready ? '' : ' is-soon'}" data-code="${l.code}" style="--i:${i}" aria-checked="${l.code === cur}" tabindex="${l.code === cur ? 0 : -1}"><b>${esc(langName(l, lang))}</b><small>${esc(l.ready ? l.abbr : l.abbr + ' · ' + t('l10.soon'))}</small></button>`).join('');
    const note = el('ch-lang-soon'), picked = findLang(cur);
    note.hidden = picked.ready;
    note.textContent = picked.ready ? '' : t('ch.langSoon', { name: langName(picked, lang) });
    view.querySelectorAll('input[name=ch-tgt]').forEach(r => { r.checked = r.value === settings.get('target'); });
  }
  el('ch-lang-grid').addEventListener('click', e => {
    const b = e.target.closest('[role=radio]'); if (!b) return;
    settings.set('sign', b.dataset.code); paintLangPick();
    el('ch-lang-grid').querySelector(`[data-code="${b.dataset.code}"]`)?.focus();
  });
  el('ch-lang-grid').addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const codes = BY_READY.map(l => l.code);
    const i = codes.indexOf(settings.get('sign')), step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    settings.set('sign', codes[(i + step + codes.length) % codes.length]); paintLangPick();
    el('ch-lang-grid').querySelector('[aria-checked=true]')?.focus();
  });
  view.querySelectorAll('input[name=ch-tgt]').forEach(r => r.addEventListener('change', () => settings.set('target', r.value)));
  settings.onChange(k => { if (k === 'sign' || k === 'target') paintLangPick(); });
  paintLangPick();

  // ---------- who is talking: always the signed-in account, never a typed name ----------
  const myName = () => { const u = who(); return u ? (u.name || (u.email || '').split('@')[0] || t('ac.noname')) : ''; };
  function paintMe() {
    const u = who();
    el('ch-acct').dataset.in = String(!!u);
    el('ch-acct-name').textContent = myName();
    const img = el('ch-acct-img'), ini = el('ch-acct-ini');
    img.hidden = !u?.avatar_url; if (u?.avatar_url) img.src = u.avatar_url;
    ini.hidden = !u || !!u.avatar_url; ini.textContent = myName().trim().charAt(0).toUpperCase();
    const plan = u ? serverPlan() : 'free';
    paintFrame(el('ch-acct-av'), plan);
    paintTag(el('ch-acct-pro'), plan);
    const mode = u?.profile?.mode, mt = el('ch-acct-mode');
    mt.hidden = !mode; if (mode) { mt.dataset.mode = mode; mt.textContent = t('mode.' + mode); }
  }
  onPlanChange(paintMe); onAuthChange(paintMe); paintMe();

  // Before the first conversation the person signs in (Google/GitHub when this server has them, so the
  // name is real). We remember what they were about to do and come back to it after sign-in.
  const RESUME = 'phoenix_chat';
  function toSignIn(real, room) {
    try {
      sessionStorage.setItem('phoenix_next', 'suhbat');
      sessionStorage.setItem('phoenix_why', real ? 'chatReal' : 'chat');
      sessionStorage.setItem(RESUME, JSON.stringify({ role: st.role, room: room ?? '' }));
    } catch (e) {}
    location.hash = '#akkaunt';
  }
  async function signedIn(room) {
    let real = false;
    if (!isOffline()) { try { real = !!(await api.authProviders())?.chat_login; } catch (e) { real = false; } }
    if (who() && (!real || getAuth())) return true;
    toSignIn(real, room);
    return false;
  }
  el('ch-acct-link').addEventListener('click', e => { e.preventDefault(); toSignIn(false, null); });
  if (linkCode) el('ch-code').value = linkCode;

  // ---------- waiting screen ----------
  function paintWait() {
    const w = st.waitSpec; if (!w) return;
    el('ch-me-ic').innerHTML = ICON[st.role] || '';
    el('ch-them-ic').innerHTML = ICON[st.role === 'sign' ? 'voice' : 'sign'];
    el('ch-wait-t').textContent = t(w.title);
    el('ch-wait-p').textContent = w.stats ? t('ch.seekP', w.stats) : w.text ? t(w.text) : '';
    el('ch-code-box').hidden = !w.code;
    if (w.code) el('ch-code-v').innerHTML = [...w.code].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
    el('ch-wait').dataset.mode = w.code ? 'room' : 'random';
  }
  function waitRandom(stats) {
    st.waitSpec = { title: 'ch.seekT', stats: stats || { sign: 0, voice: 0 } };
    show('wait'); paintWait();
    clearInterval(st.statsTimer);
    st.statsTimer = setInterval(async () => {
      try { const s = await api.chatStats(); if (st.phase === 'wait' && st.waitSpec?.stats) { st.waitSpec.stats = s.waiting; paintWait(); } } catch (e) { /* keep the last numbers */ }
    }, 4000);
  }
  function waitRoom(code, back) {
    st.waitSpec = back ? { title: 'ch.backWaitT', text: 'ch.backWaitP', code } : { title: 'ch.roomWaitT', text: 'ch.roomWaitP', code };
    show('wait'); paintWait();
  }

  el('ch-share').addEventListener('click', async () => {
    const code = st.room; if (!code) return;
    const url = `${location.origin}${location.pathname}?xona=${code}#suhbat`;
    const ok = el('ch-share-ok');
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Phoenix', text: t('ch.shareText', { code }), url }); return; }
      await navigator.clipboard.writeText(url);
      ok.textContent = t('ch.copied');
    } catch (e) { ok.textContent = url; }
    setTimeout(() => { ok.textContent = ''; }, 4000);
  });

  // ---------- the chat socket ----------
  function connect(room) {
    clearTimeout(st.retryTimer);
    closeWs();
    st.userLeft = false;
    const ws = new WebSocket(wsUrl('ws/chat', { client_id: clientId(), role: st.role, room, name: myName(), ...(getAuth()?.token && { token: getAuth().token }) }));
    ws.binaryType = 'blob';
    st.ws = ws;
    let fatal = false;
    ws.onopen = () => { st.retry = 0; banner('lost'); };
    ws.onmessage = ev => {
      if (typeof ev.data !== 'string') { onRelayFrame(ev.data); return; }  // partner's camera via the server
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'waiting') {
        st.room = m.room || null; st.kind = m.mode === 'room' ? 'code' : 'random';
        if (m.mode === 'room') waitRoom(m.room, st.phase === 'talk'); else waitRandom(m.waiting);
      } else if (m.type === 'paired') onPaired(m);
      else if (m.type === 'message') addMsg(m);
      else if (m.type === 'draft') paintDraft(m.text);
      else if (m.type === 'rtc') onRtc(m);
      else if (m.type === 'partner_left') onPartnerLeft(m);
      else if (m.type === 'error') fatal = onError(m) || fatal;
    };
    ws.onclose = ev => {
      if (st.ws !== ws) return;
      st.ws = null;
      if (st.userLeft || fatal) return;
      if (ev.code === 4408) { ended('ch.timeout'); return; }
      // a room can be re-entered with its code; a random pairing is gone once the line drops
      if (st.kind === 'code' && st.room && st.retry < 6) {
        const wait = Math.min(8000, 800 * 2 ** st.retry++);
        banner('lost', 'warn', 'ch.lost', 'ch.retry');
        st.retryTimer = setTimeout(() => connect(st.room), wait);
        return;
      }
      if (st.phase === 'talk') ended('ch.lost');
      else { show('pick'); banner('lost', 'danger', 'ch.lost', null); }
    };
  }
  function closeWs() {
    const ws = st.ws; st.ws = null;
    if (ws && ws.readyState <= 1) { try { ws.send(JSON.stringify({ type: 'leave' })); } catch (e) {} ws.close(1000); }
  }
  const send = obj => { if (st.ws?.readyState === 1) { st.ws.send(JSON.stringify(obj)); return true; } return false; };

  function onError(m) {
    if (m.code === 'login_required' || m.code === 'session_expired') {
      if (m.code === 'session_expired') setAuth(null);
      show('pick');
      toSignIn(true, st.kind === 'code' ? (st.room || 'new') : '');
      return true;
    }
    if (['room_not_found', 'room_full', 'busy', 'bad_role', 'invalid_client_id'].includes(m.code)) {
      st.room = null; st.kind = null;
      show('pick');
      const errEl = el('ch-join-err');
      const key = 'ch.err.' + m.code;
      errEl.dataset.key = t(key) === key ? 'ch.err.other' : key;
      errEl.textContent = t(errEl.dataset.key); errEl.hidden = false;
      return true;
    }
    if (m.code === 'too_fast') banner('fast', 'warn', 'ch.tooFast', null);
    return false;
  }

  async function start(room) {
    if (!st.role) return;
    el('ch-join-err').hidden = true;
    banner('lost');
    if (!(await serverUp())) return;
    if (!(await signedIn(room))) return;
    st.room = room && room !== 'new' ? room : null;
    st.kind = room ? 'code' : 'random';
    st.msgs = []; renderLog();
    if (room) waitRoom(room === 'new' ? '' : room); else waitRandom();
    connect(room);
  }
  el('ch-random').addEventListener('click', () => start(''));
  el('ch-create').addEventListener('click', () => start('new'));
  el('ch-join').addEventListener('submit', e => {
    e.preventDefault();
    const code = el('ch-code').value.trim().toUpperCase();
    if (!CODE_RE.test(code)) { const er = el('ch-join-err'); er.dataset.key = 'ch.err.code'; er.textContent = t('ch.err.code'); er.hidden = false; return; }
    start(code);
  });
  el('ch-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  function leave() {
    st.userLeft = true;
    clearTimeout(st.retryTimer);
    closeWs(); stopInputs(); rtcStop();
    st.room = null; st.kind = null; st.partner = null;
    el('ch-ended').hidden = true;
    show('pick');
  }
  el('ch-cancel').addEventListener('click', leave);
  el('ch-leave').addEventListener('click', leave);
  el('ch-home').addEventListener('click', leave);
  el('ch-again').addEventListener('click', () => { stopInputs(); el('ch-ended').hidden = true; start(''); });

  // ---------- talking ----------
  function onPaired(m) {
    st.partner = m.partner; st.room = m.room; st.kind = m.kind;
    banner('lost');
    show('talk');
    el('ch-ended').hidden = true; st.endedSpec = null;
    view.dataset.live = 'on';
    paintBar();
    el('ch-sign').hidden = st.role !== 'sign';
    el('ch-voicepane').hidden = st.role !== 'voice';
    el('ch-voice').hidden = st.role !== 'voice';
    el('ch-type').hidden = false;
    paintDraft('');
    sysLine('ch.joined');
    rtcStart(!!m.offer);
  }
  const proTag = ultra => `<span class="pro-tag"${ultra ? ' data-ultra' : ''} title="${esc(t(ultra ? 'ultra.title' : 'pro.title'))}">${el('ch-peer-pro').querySelector('svg').outerHTML}${ultra ? 'Ultra' : 'Pro'}</span>`;
  function paintBar() {
    const p = st.partner; if (!p) return;
    // the partner's account mode (sign language user / hearing) comes from their profile on the server
    const modeTag = p.mode === 'sign' || p.mode === 'voice' ? ` <span class="mode-tag" data-mode="${p.mode}">${esc(t('mode.' + p.mode))}</span>` : '';
    el('ch-with').innerHTML = `<b>${esc(p.name || t('ch.anon'))}</b>${p.pro ? ' ' + proTag(!!p.ultra) : ''}${modeTag} · ${esc(t('role.' + p.role))}`;
    el('ch-peer-ic').innerHTML = ICON[p.role] || '';
    const pPlan = p.ultra ? 'ultra' : p.pro ? 'pro' : 'free';
    paintFrame(el('ch-peer-ic'), pPlan);
    el('ch-peer-name').textContent = p.name || t('ch.anon');
    paintTag(el('ch-peer-pro'), pPlan);
    const pm = el('ch-peer-mode'), okMode = p.mode === 'sign' || p.mode === 'voice';
    pm.hidden = !okMode; if (okMode) { pm.dataset.mode = p.mode; pm.textContent = t('mode.' + p.mode); }
    el('ch-room-tag').textContent = st.kind === 'code' && st.room ? t('ch.roomTag', { code: st.room }) : '';
  }
  function onPartnerLeft(m) {
    stopInputs(); rtcStop();
    paintDraft('');
    if (m.room_open && st.room) { waitRoom(st.room, true); return; }
    ended('ch.left');
  }
  function ended(key) {
    stopInputs(); rtcStop();
    view.dataset.live = 'off';
    st.endedSpec = key;
    if (st.phase !== 'talk') show('talk');
    el('ch-ended').hidden = false;
    el('ch-ended-t').textContent = t(key);
    el('ch-type').hidden = true;
    el('ch-sign').hidden = true; el('ch-voicepane').hidden = true;
  }

  // the conversation log: the other person's words big, like subtitles; yours smaller on the other side
  function sysLine(key) { st.msgs.push({ sys: key }); renderLog(); }
  function addMsg(m) {
    if (m.from === 'partner') paintDraft('');
    st.msgs.push(m);
    if (st.msgs.length > 200) st.msgs.splice(0, st.msgs.length - 200);
    renderLog(m);
    if (m.from === 'partner' && st.role === 'voice' && el('ch-voice').getAttribute('aria-pressed') === 'true') speak(m.text, m.lang);
  }
  function msgHtml(m) {
    if (m.sys) return `<li class="ch-sys">${esc(t(m.sys))}</li>`;
    const who = m.from === 'me' ? t('ch.me') : (st.partner?.name || t('ch.anon'));
    const words = m.text.split(/\s+/).map((w, i) => `<span class="sw" style="--i:${Math.min(i, 20)}">${esc(w)}</span>`).join(' ');
    return `<li class="ch-msg ch-msg--${m.from}" data-src="${esc(m.source)}"${m.lang ? ` lang="${esc(m.lang)}"` : ''}><span class="ch-meta caption">${esc(who)} · ${esc(t('ch.src.' + m.source))}</span><p>${words}</p></li>`;
  }
  function renderLog(fresh) {
    const log = el('ch-log');
    if (!st.msgs.length) { log.innerHTML = `<li class="ch-sys ch-sys--empty">${esc(t('ch.empty'))}</li>`; return; }
    if (fresh && log.lastElementChild && !log.querySelector('.ch-sys--empty')) log.insertAdjacentHTML('beforeend', msgHtml(fresh));
    else log.innerHTML = st.msgs.map(msgHtml).join('');
    const last = log.lastElementChild;
    if (last && fresh && !RM) requestAnimationFrame(() => last.classList.add('in')); else log.querySelectorAll('li').forEach(li => li.classList.add('in'));
    log.scrollTop = log.scrollHeight;
  }
  function paintDraft(text) {
    const d = el('ch-draft');
    d.textContent = text || '';
    d.classList.toggle('on', !!text);
  }

  function say(text, source, lang) {
    text = (text || '').trim();
    if (!text) return false;
    return send({ type: 'say', text, source, lang: lang || getLang() });
  }
  el('ch-type').addEventListener('submit', e => {
    e.preventDefault();
    const box = el('ch-text');
    if (say(box.value, 'typed', getLang())) box.value = '';
  });
  el('ch-voice').addEventListener('click', e => {
    const b = e.currentTarget; const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    if (!on) window.speechSynthesis?.cancel?.();
  });

  function speak(text, lang) {
    lang = lang || getLang();
    const native = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.TextToSpeech;
    if (native) { native.stop().catch(() => {}).finally(() => native.speak({ text, lang: TTS[lang] || lang }).catch(() => {})); return; }
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TTS[lang] || lang;
    const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  // ---------- sign side: camera -> /ws/sign -> words -> phrase to the partner ----------
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W; canvas.height = FRAME_H;
  const cctx = canvas.getContext('2d');
  const cam = { stream: null, ws: null, ready: false, timer: 0, encoding: false, words: [], cands: [], quiet: 0 };
  const STUCK_MS = 15000;
  const video = el('ch-cam');

  function paintLive() {
    el('ch-live').textContent = cam.words.join(' ');
    el('ch-send-sign').disabled = !cam.words.length;
  }

  // The model is unsure: show its best guesses as buttons. One tap (or saying the word into the
  // microphone) adds it to the phrase, so a hard sign never blocks the conversation.
  function paintSugg(list) {
    cam.cands = list || [];
    const box = el('ch-sugg'), row = el('ch-sugg-row');
    box.hidden = !cam.cands.length;
    row.innerHTML = cam.cands.map((c, i) => `<button type="button" class="ch-chip" data-text="${esc(c.text)}" style="--i:${i}"><b>${esc(c.text)}</b><small>${Math.round(c.confidence * 100)}%</small></button>`).join('');
    if (cam.cands.length && !RM) { box.classList.remove('ch-in'); void box.offsetWidth; box.classList.add('ch-in'); }
  }
  function pickSign(text, source) {
    if (cam.ws?.readyState === 1 && cam.ready) { cam.ws.send(JSON.stringify({ type: 'pick', text, source })); return true; }
    return false;
  }
  el('ch-sugg-row').addEventListener('click', e => {
    const b = e.target.closest('[data-text]'); if (b) pickSign(b.dataset.text, 'picked');
  });
  el('ch-sugg-x').addEventListener('click', () => paintSugg([]));
  // nothing recognized for a while: offer the microphone so the words still reach the partner
  function armStuck() {
    clearTimeout(cam.quiet);
    if (!cam.ready) return;
    cam.quiet = setTimeout(() => {
      if (cam.ready && !smic.on) banner('stuck', 'warn', 'ch.stuckL', 'ch.stuckT', { label: 'ch.stuckBtn', run: () => { banner('stuck'); micOn(smic); } });
    }, STUCK_MS);
  }
  // The camera itself: a good size first, any camera if that fails. Permission refusals are not retried.
  async function openCam() {
    if (!navigator.mediaDevices?.getUserMedia) { const e = new Error('no camera API'); e.name = window.isSecureContext === false ? 'SecurityError' : 'NotFoundError'; throw e; }
    // Signing is fast hand motion, so frame rate matters more than sharpness: ask for as many frames
    // as the camera gives (most webcams 30, some 60) at a size every computer can handle.
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, max: 60 }, facingMode: 'user' }, audio: false }); }
    catch (e) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') throw e;
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    const track = stream.getVideoTracks()[0];
    if (track && 'contentHint' in track) track.contentHint = 'motion';   // the video call keeps frames, drops detail first
    return stream;
  }
  function camErrKey(e, fallback = 'ch.camErr') {
    const n = e?.name || '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return 'ch.camDenied';
    if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'ch.camBusy';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return 'ch.camNone';
    return fallback;
  }
  async function camOn() {
    banner('cam'); banner('model');
    // The camera always opens for the video call. Recognition comes on top when this language has a
    // model and attempts are left; without them the partner still sees the person and typing works.
    try { cam.stream = await openCam(); }
    catch (e) { console.warn('[phoenix] camera:', e); banner('cam', 'danger', camErrKey(e), null); return; }
    showSelf(cam.stream);
    setCamBtn(true);
    setLocalTrack(cam.stream.getVideoTracks()[0]);
    if (!isReady(settings.get('sign'))) { banner('model', 'warn', 'ch.soonModel', null); return; }
    if (left() <= 0) { banner('cam', 'warn', 'ch.limit', null); return; }
    takeAttempt();
    const ws = openSignSocket(settings.get('sign'));
    cam.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'start', fps: 15, save_history: !!settings.get('saveHistory'), smooth: settings.get('smooth'), target_lang: settings.get('target') }));
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'ready') { cam.ready = true; clearInterval(cam.timer); cam.timer = setInterval(sendFrame, 1000 / (m.recommended_fps || 15)); armStuck(); }
      else if (m.type === 'sign') {
        cam.words.push(m.text); paintLive(); paintSugg([]); banner('stuck'); armStuck();
        send({ type: 'draft', text: cam.words.join(' ') });
      }
      else if (m.type === 'suggest') { paintSugg(m.candidates); armStuck(); }
      else if (m.type === 'final') {
        if (m.sentence) say(m.sentence, 'sign', m.sentence_lang);
        cam.words = []; paintLive(); paintSugg([]); send({ type: 'draft', text: '' });
      } else if (m.type === 'error' && (m.code === 'model_unavailable' || m.code === 'unsupported_language')) {
        // no recognizer for this language right now: keep the camera for the video call, stop sending frames
        banner('model', 'warn', 'ch.noModel', null);
        clearInterval(cam.timer); cam.ready = false; cam.ws = null;
        if (ws.readyState <= 1) ws.close(1000);
      }
    };
    ws.onclose = () => { if (cam.ws === ws) { cam.ws = null; cam.ready = false; clearInterval(cam.timer); clearTimeout(cam.quiet); } };
  }
  function sendFrame() {
    const ws = cam.ws;
    if (!ws || ws.readyState !== 1 || !cam.ready || cam.encoding || ws.bufferedAmount > MAX_BUFFERED || video.readyState < 2) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    const scale = Math.max(FRAME_W / vw, FRAME_H / vh), sw = FRAME_W / scale, sh = FRAME_H / scale;
    cctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, FRAME_W, FRAME_H);
    cam.encoding = true;
    canvas.toBlob(b => { cam.encoding = false; if (b && ws.readyState === 1) ws.send(b); }, 'image/jpeg', JPEG_Q);
  }
  function camOff() {
    clearInterval(cam.timer); clearTimeout(cam.quiet); cam.ready = false;
    banner('stuck'); paintSugg([]);
    const ws = cam.ws; cam.ws = null; if (ws && ws.readyState <= 1) ws.close(1000);
    cam.stream?.getTracks().forEach(x => x.stop()); cam.stream = null;
    showSelf(null);
    cam.words = []; paintLive();
    setCamBtn(false);
    setLocalTrack(null);
  }
  function showSelf(stream) {
    video.srcObject = stream; video.hidden = !stream; el('ch-cam-off').hidden = !!stream;
    if (stream) video.play().catch(() => {});
    el('ch-stage').dataset.self = stream ? 'on' : 'off';
  }
  function setCamBtn(on, id = 'ch-cam-btn') {
    const b = el(id);
    b.dataset.i18n = on ? 'ch.camStop' : 'ch.camOn'; b.textContent = t(b.dataset.i18n);
    b.classList.toggle('ph-btn--quiet', on);
  }
  function sendPhrase() {
    if (cam.ws?.readyState === 1 && cam.ready && cam.words.length) cam.ws.send(JSON.stringify({ type: 'stop' }));
  }
  el('ch-cam-btn').addEventListener('click', () => (cam.stream ? camOff() : camOn()));

  // ---- full screen: the camera picture, live words and buttons fill the screen; Esc or the button leaves ----
  const fsBtn = el('ch-fs'), fsBox = el('ch-stage').closest('.ch-input');
  const fsNative = fsBox.requestFullscreen || fsBox.webkitRequestFullscreen;
  const fsActive = () => document.fullscreenElement === fsBox || document.webkitFullscreenElement === fsBox || fsBox.classList.contains('is-fs');
  function paintFs() {
    const on = fsActive();
    fsBtn.setAttribute('aria-pressed', String(on));
    const key = on ? 'ch.fsExit' : 'ch.fs';
    fsBtn.dataset.i18nAria = key; fsBtn.dataset.i18nTitle = key;
    fsBtn.setAttribute('aria-label', t(key)); fsBtn.title = t(key);
    document.documentElement.classList.toggle('ch-fs-on', on);
  }
  async function fsEnter() {
    try {
      if (fsNative) await (fsBox.requestFullscreen || fsBox.webkitRequestFullscreen).call(fsBox);
      else fsBox.classList.add('is-fs');   // iPhone Safari: no element full screen, so cover the page instead
    } catch (e) { fsBox.classList.add('is-fs'); }
    paintFs();
  }
  async function fsLeave() {
    fsBox.classList.remove('is-fs');
    try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch (e) {}
    paintFs();
  }
  fsBtn.addEventListener('click', () => (fsActive() ? fsLeave() : fsEnter()));
  document.addEventListener('fullscreenchange', paintFs);
  document.addEventListener('webkitfullscreenchange', paintFs);
  addEventListener('keydown', e => { if (e.key === 'Escape' && fsBox.classList.contains('is-fs')) fsLeave(); });
  addEventListener('hashchange', () => { if (fsActive()) fsLeave(); });
  // the button shows once the picture is on (your camera or the other person's video)
  new MutationObserver(() => { fsBtn.hidden = el('ch-stage').dataset.self !== 'on' && el('ch-stage').dataset.peer !== 'on'; })
    .observe(el('ch-stage'), { attributes: true, attributeFilter: ['data-self', 'data-peer'] });
  el('ch-send-sign').addEventListener('click', sendPhrase);
  addEventListener('keydown', e => {
    if (e.code === 'Space' && cam.stream && !view.hidden && !e.target.closest('input,button,select,textarea')) { e.preventDefault(); sendPhrase(); }
  });

  // ---------- microphone -> /api/stt -> subtitles to the partner ----------
  // The voice side has the big mic. The sign side has a small one too: when the camera cannot read a
  // sign, the person can say it, and it still reaches the partner as subtitles.
  function makeMic(ids, onText) {
    return { ids, onText, stream: null, rec: null, on: false, ctx: null, analyser: null, peak: 0, raf: 0, queue: Promise.resolve() };
  }
  const mic = makeMic({ btn: 'ch-mic', lvl: 'ch-lvl', label: 'ch-mic-l', on: 'ch.micOn', stop: 'ch.micStop', banner: 'mic' },
    r => say(r.text, 'speech', r.language));
  const smic = makeMic({ btn: 'ch-smic', lvl: 'ch-smic-lvl', label: 'ch-smic-l', on: 'ch.sMicOn', stop: 'ch.sMicStop', banner: 'smic' },
    r => onSignSideSpeech(r.text, r.language));

  async function micOn(m) {
    banner(m.ids.banner);
    if (m.on) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { banner(m.ids.banner, 'danger', 'ch.micErr', null); return; }
    try { m.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { banner(m.ids.banner, 'danger', 'ch.micErr', null); return; }
    m.on = true; setMic(m, true);
    try {
      m.ctx = new AudioContext();
      m.analyser = m.ctx.createAnalyser(); m.analyser.fftSize = 512;
      m.ctx.createMediaStreamSource(m.stream).connect(m.analyser);
      const buf = new Uint8Array(m.analyser.fftSize), lvl = el(m.ids.lvl);
      const tick = () => {
        if (!m.on) return;
        m.analyser.getByteTimeDomainData(buf);
        let sum = 0; for (const v of buf) sum += (v - 128) ** 2;
        const rms = Math.sqrt(sum / buf.length) / 128;
        m.peak = Math.max(m.peak, rms);
        lvl?.style.setProperty('--lvl', Math.min(1, rms * 8).toFixed(3));
        m.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) { m.peak = 1; }
    chunk(m);
  }
  function chunk(m) {
    if (!m.on) return;
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(x => MediaRecorder.isTypeSupported(x)) || '';
    const rec = new MediaRecorder(m.stream, type ? { mimeType: type } : undefined);
    const parts = [];
    m.peak = m.analyser ? 0 : 1;
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = () => {
      const loud = m.peak > 0.02;
      chunk(m);
      if (!parts.length || !loud) return;
      const blob = new Blob(parts, { type: rec.mimeType || type || 'audio/webm' });
      const req = api.stt(blob, { language: settings.get('speechLang'), saveHistory: false });
      m.queue = m.queue.then(() => req).then(r => {
        if (r?.text?.trim()) m.onText(r);
        const pk = r?.engine === 'gemini' ? 'tx.privacyGemini' : 'tx.privacyWhisper';
        view.querySelectorAll('.ch-privacy').forEach(pv => { pv.dataset.i18n = pk; pv.textContent = t(pk); });
      }, () => banner(m.ids.banner, 'warn', 'ch.sttErr', null));
    };
    rec.start(); m.rec = rec;
    setTimeout(() => rec.state === 'recording' && rec.stop(), CHUNK_MS);
  }
  function micOff(m) {
    m.on = false; cancelAnimationFrame(m.raf);
    if (m.rec?.state === 'recording') m.rec.stop();
    m.stream?.getTracks().forEach(x => x.stop()); m.stream = null;
    m.ctx?.close().catch(() => {}); m.ctx = null; m.analyser = null;
    el(m.ids.lvl)?.style.setProperty('--lvl', 0);
    setMic(m, false);
  }
  function setMic(m, on) {
    el(m.ids.btn).setAttribute('aria-pressed', String(on));
    const l = el(m.ids.label); l.dataset.i18n = on ? m.ids.stop : m.ids.on; l.textContent = t(l.dataset.i18n);
  }
  el('ch-mic').addEventListener('click', () => (mic.on ? micOff(mic) : micOn(mic)));
  el('ch-smic').addEventListener('click', () => (smic.on ? micOff(smic) : micOn(smic)));
  el('ch-sugg-mic').addEventListener('click', () => micOn(smic));

  // What the signing person said. If it names one of the signs the model was unsure about, that sign
  // goes into the phrase (the voice confirms the sign). Anything else goes to the partner as subtitles.
  const norm = x => String(x).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  function onSignSideSpeech(text, lang) {
    const said = ` ${norm(text)} `;
    const hit = cam.cands.find(c => { const w = norm(c.text); return w && said.includes(` ${w} `); });
    if (hit && pickSign(hit.text, 'speech')) return;
    say(text, 'speech', lang);
  }

  // ---------- voice side: camera only for the call (no recognition, no attempt used) ----------
  const vcam = { stream: null };
  async function vcamOn() {
    banner('vcam');
    try { vcam.stream = await openCam(); }
    catch (e) { console.warn('[phoenix] camera:', e); banner('vcam', 'danger', camErrKey(e, 'ch.vcamErr'), null); return; }
    showSelf(vcam.stream);
    setCamBtn(true, 'ch-vcam-btn');
    setLocalTrack(vcam.stream.getVideoTracks()[0]);
  }
  function vcamOff() {
    vcam.stream?.getTracks().forEach(x => x.stop()); vcam.stream = null;
    showSelf(null);
    setCamBtn(false, 'ch-vcam-btn');
    setLocalTrack(null);
  }
  el('ch-vcam-btn').addEventListener('click', () => (vcam.stream ? vcamOff() : vcamOn()));

  // ---------- video call (WebRTC) ----------
  // The side with "offer": true in `paired` opens one two-way video channel and sends the offer;
  // the other answers. Turning a camera on or off swaps the track on that channel (no new offer)
  // and tells the other side with {kind: "cam"} so it can show a placeholder.
  const peerVideo = el('ch-peer-v');
  const rtc = { pc: null, ready: null, sender: null, local: null, peerCam: false, pending: [], ice: null, gen: 0, failed: false };
  async function iceServers() {
    if (!rtc.ice) {
      try { rtc.ice = (await api.chatIce()).ice_servers; } catch (e) { rtc.ice = [{ urls: ['stun:stun.l.google.com:19302'] }]; }
    }
    return rtc.ice;
  }
  function rtcStart(offerer) {
    rtcStop();
    const gen = ++rtc.gen;
    relay.timer = setInterval(relayTick, 1000 / RELAY_FPS);
    if (!window.RTCPeerConnection) { paintStage('ch.vidNo'); return; }
    rtc.ready = (async () => {
      const servers = await iceServers();
      if (gen !== rtc.gen) return null;
      const pc = new RTCPeerConnection({ iceServers: servers });
      rtc.pc = pc;
      pc.onicecandidate = e => send({ type: 'rtc', kind: 'ice', candidate: e.candidate ? e.candidate.toJSON() : null });
      pc.ontrack = e => { peerVideo.srcObject = e.streams[0] || new MediaStream([e.track]); peerVideo.play().catch(() => {}); paintStage(); };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') rtc.failed = true;
        if (pc.connectionState === 'connected') rtc.failed = false;
        paintStage();
      };
      if (offerer) {
        const tr = pc.addTransceiver('video', { direction: 'sendrecv' });
        rtc.sender = tr.sender;
        if (rtc.local) await tr.sender.replaceTrack(rtc.local);
        await pc.setLocalDescription(await pc.createOffer());
        tuneSender(tr.sender);
        send({ type: 'rtc', kind: 'offer', sdp: pc.localDescription.sdp });
      }
      return pc;
    })().catch(e => { console.warn('[phoenix] video call:', e); paintStage('ch.vidNo'); return null; });
    send({ type: 'rtc', kind: 'cam', on: !!rtc.local });
    paintStage();
  }
  async function flushIce(pc) {
    const list = rtc.pending.splice(0);
    for (const c of list) { try { await pc.addIceCandidate(c); } catch (e) { /* a stale candidate */ } }
  }
  async function onRtc(m) {
    if (m.kind === 'cam') { rtc.peerCam = !!m.on; paintStage(); return; }
    const pc = await rtc.ready; if (!pc || pc !== rtc.pc) return;
    try {
      if (m.kind === 'offer') {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        const tr = pc.getTransceivers().find(x => x.receiver.track?.kind === 'video') || pc.getTransceivers()[0];
        if (tr) { tr.direction = 'sendrecv'; rtc.sender = tr.sender; if (rtc.local) await tr.sender.replaceTrack(rtc.local); }
        await pc.setLocalDescription(await pc.createAnswer());
        send({ type: 'rtc', kind: 'answer', sdp: pc.localDescription.sdp });
        tuneSender(rtc.sender);
        await flushIce(pc);
      } else if (m.kind === 'answer') {
        await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        await flushIce(pc);
      } else if (m.kind === 'ice' && m.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(m.candidate); else rtc.pending.push(m.candidate);
      }
    } catch (e) { console.warn('[phoenix] video call:', e); }
  }
  // A weak computer (or a slow link) makes the browser cut the call's frame rate first, and sign
  // language turns into a slideshow. Ask it to lower the picture size instead and keep the motion.
  async function tuneSender(sender) {
    if (!sender?.getParameters) return;
    try {
      const p = sender.getParameters();
      p.degradationPreference = 'maintain-framerate';
      if (p.encodings?.length) p.encodings.forEach(e => { e.maxFramerate = 60; e.maxBitrate = 1_200_000; });
      await sender.setParameters(p);
    } catch (e) { /* an older browser: keep its defaults */ }
  }
  function setLocalTrack(track) {
    rtc.local = track || null;
    rtc.sender?.replaceTrack(rtc.local).then(() => tuneSender(rtc.sender)).catch(() => {});
    send({ type: 'rtc', kind: 'cam', on: !!rtc.local });
  }
  function rtcStop() {
    rtc.gen++;
    clearInterval(relay.timer); relay.timer = 0; relay.since = 0; relay.lastIn = 0; relay.sending = false;
    peerImg.hidden = true; peerImg.removeAttribute('src');
    if (relay.url) { URL.revokeObjectURL(relay.url); relay.url = ''; }
    try { rtc.pc?.close(); } catch (e) {}
    Object.assign(rtc, { pc: null, ready: null, sender: null, peerCam: false, pending: [], failed: false });
    peerVideo.srcObject = null;
    paintStage();
  }
  // ---------- video through the server, when the direct link does not come up ----------
  // Phones on mobile data and many Wi-Fi networks block browser-to-browser video, and there is no TURN
  // relay. Then each side sends a few small camera pictures a second over /ws/chat, and the other side
  // shows them in place of the video. It stops by itself as soon as the direct link connects.
  const peerImg = el('ch-peer-img');
  peerImg.decoding = 'async';   // decode the pictures off the main thread
  // Up to 12 pictures a second (the server passes at most 12): the next one goes only when the last has
  // left this browser, so a slow link gets fewer frames instead of a growing delay.
  const RELAY_W = 320, RELAY_H = 240, RELAY_FPS = 12, RELAY_GRACE_MS = 6000, RELAY_Q = 0.55, RELAY_FRESH_MS = 2500, RELAY_QUEUE = 48 * 1024;
  const rcanvas = document.createElement('canvas'); rcanvas.width = RELAY_W; rcanvas.height = RELAY_H;
  const rctx = rcanvas.getContext('2d');
  const relay = { timer: 0, since: 0, busy: false, lastIn: 0, url: '', sending: false, shown: false };
  const directLive = () => rtc.pc?.connectionState === 'connected';
  function relayWanted() {
    if (!rtc.local || st.ws?.readyState !== 1 || directLive()) { relay.since = 0; return false; }
    const now = performance.now();
    if (!relay.since) relay.since = now;
    // give the direct link a few seconds first, unless it already failed or cannot start at all
    return rtc.failed || !(rtc.pc || rtc.ready) || now - relay.since >= RELAY_GRACE_MS;
  }
  const relayLive = () => !!relay.lastIn && performance.now() - relay.lastIn < RELAY_FRESH_MS;
  function relayTick() {
    const was = relay.sending;
    relay.sending = relayWanted();
    if (relay.shown !== relayLive() || was !== relay.sending) paintStage();
    if (!relay.sending) return;
    const ws = st.ws;
    if (relay.busy || ws.bufferedAmount > RELAY_QUEUE || video.readyState < 2 || !video.videoWidth) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    const scale = Math.max(RELAY_W / vw, RELAY_H / vh), sw = RELAY_W / scale, sh = RELAY_H / scale;
    rctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, RELAY_W, RELAY_H);
    relay.busy = true;
    rcanvas.toBlob(b => { relay.busy = false; if (b && st.ws === ws && ws.readyState === 1) ws.send(b); }, 'image/jpeg', RELAY_Q);
  }
  function onRelayFrame(blob) {
    if (st.phase !== 'talk' || !(blob instanceof Blob) || !blob.size) return;
    const fresh = !relayLive();
    relay.lastIn = performance.now();
    const url = URL.createObjectURL(blob), old = relay.url;
    relay.url = url;
    peerImg.onload = () => { if (old) URL.revokeObjectURL(old); };
    peerImg.src = url;
    if (fresh) paintStage();
  }

  let stageKey = '';
  function paintStage(key) {
    if (key !== undefined) stageKey = key;
    else if (!rtc.pc && !rtc.ready) stageKey = stageKey === 'ch.vidNo' ? stageKey : '';
    const live = directLive();
    const direct = rtc.peerCam && !!peerVideo.srcObject && live;
    const viaServer = !direct && relayLive();
    relay.shown = relayLive();
    peerImg.hidden = !viaServer;
    peerVideo.hidden = viaServer;
    el('ch-stage').dataset.peer = direct || viaServer ? 'on' : 'off';
    let note = stageKey;
    if (viaServer || relay.sending) note = 'ch.vidRelay';
    else if (!note && rtc.peerCam && !live) note = rtc.failed ? 'ch.vidFail' : 'ch.vidWait';
    const out = el('ch-vid-st');
    out.dataset.key = note; out.textContent = note ? t(note) : '';
    el('ch-peer-state').textContent = rtc.peerCam && !live ? (rtc.failed ? '' : t('ch.vidWait')) : t('ch.peerCamOff');
  }

  function stopInputs() {
    if (cam.stream || cam.ws) camOff();
    if (vcam.stream) vcamOff();
    if (mic.on) micOff(mic);
    if (smic.on) micOff(smic);
    window.speechSynthesis?.cancel?.();
  }

  // ---------- language switch: re-render what JS wrote ----------
  onLangChange(() => {
    for (const [id, [s, l, x, a]] of [...banners]) banner(id, s, l, x, a);
    paintWait(); paintBar(); renderLog(); paintLangPick(); paintStage(); paintMe();
    const er = el('ch-join-err'); if (!er.hidden && er.dataset.key) er.textContent = t(er.dataset.key);
    if (st.endedSpec) el('ch-ended-t').textContent = t(st.endedSpec);
  });

  renderLog();
  show('pick');
  return {
    enter() {
      paintMe();
      let resume = null;
      try { resume = JSON.parse(sessionStorage.getItem(RESUME) || 'null'); } catch (e) { resume = null; }
      if (resume && who()) {
        // back from sign-in: carry on with what they were doing
        try { sessionStorage.removeItem(RESUME); } catch (e) {}
        if (resume.role) { pickRole(resume.role); preRole = null; whenOnboarded().then(() => start(resume.room || '')); return; }
      }
      if (preRole) { pickRole(preRole); preRole = null; }
      // a sign language user talks in sign mode, a hearing person in voice mode, unless they pick otherwise
      else if (!st.role && !linkCode && (who()?.profile?.mode === 'sign' || who()?.profile?.mode === 'voice')) pickRole(who().profile.mode);
      else if (linkCode && !st.role) el('ch-code').focus({ preventScroll: true });
      if (st.phase === 'pick') replayFly(view);
      serverUp();
    },
    leave() { if (st.phase !== 'pick') leave(); else stopInputs(); }
  };
}
