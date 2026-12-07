// Phoenix for Windows, macOS and Linux.
// The app carries its own pages (a copy of frontend/, packed into web/ at build time) and shows them
// from phoenix://app/, so it opens at once, with or without internet, and never shows the website.
// Only the recognition itself needs the Phoenix server (camera frames, speech): the pages find the
// current server through the website's server.json, like the phone app.
// Runs on Chromium everywhere: camera, microphone, video calls and animations behave the same on every computer.
'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, session, shell, systemPreferences } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { startAuthReturn } = require('./auth');
const { checkForUpdate } = require('./update');

const WEB = path.join(__dirname, '..', 'web');   // filled by scripts/copy-web.mjs
const ORIGIN = 'phoenix://app';
const HOME = ORIGIN + '/index.html';
const SITE = 'https://project-pheonix-ruby.vercel.app/';

// phoenix://app behaves like a normal secure website: modules, fetch, storage, camera, microphone.
protocol.registerSchemesAsPrivileged([{
  scheme: 'phoenix',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true }
}]);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};

async function serve(request) {
  let u;
  try { u = new URL(request.url); } catch (e) { return new Response('bad address', { status: 400 }); }
  if (u.host !== 'app') return new Response('not found', { status: 404 });
  let rel;
  try { rel = decodeURIComponent(u.pathname); } catch (e) { return new Response('bad address', { status: 400 }); }
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(WEB, rel));
  if (!file.startsWith(WEB + path.sep)) return new Response('forbidden', { status: 403 });   // no ../ out of web/
  try {
    const body = await fs.promises.readFile(file);
    return new Response(body, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' } });
  } catch (e) {
    return new Response('not found', { status: 404 });
  }
}

// Camera, microphone and the like: only for the app's own pages.
// (Node's URL gives origin "null" for custom schemes, so compare scheme and host.)
const trusted = raw => { try { const u = new URL(raw); return u.protocol === 'phoenix:' && u.host === 'app'; } catch (e) { return false; } };
const ALLOWED = new Set(['media', 'notifications', 'fullscreen', 'clipboard-sanitized-write', 'speaker-selection']);

// Smooth animations and video: use the graphics card wherever the driver allows it.
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
// Voice output may start without a click (the spoken translation).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

let win = null;

// ---------- window size and place, remembered between launches ----------
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const area = screen.getDisplayMatching(b).workArea;
    const visible = b.x < area.x + area.width && b.x + b.width > area.x && b.y < area.y + area.height && b.y + b.height > area.y;
    return visible ? b : { width: b.width, height: b.height, maximized: b.maximized };
  } catch (e) { return null; }
}
function saveBounds() {
  if (!win || win.isDestroyed()) return;
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) {}
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow() {
  const saved = loadBounds();
  const work = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: saved?.width || Math.min(1440, Math.round(work.width * 0.86)),
    height: saved?.height || Math.min(940, Math.round(work.height * 0.9)),
    x: saved?.x, y: saved?.y,
    minWidth: 380, minHeight: 560,
    title: 'Phoenix',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#ffffff',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false   // the camera and a call keep running while the window is in the background
    }
  });
  if (saved?.maximized) win.maximize();

  win.once('ready-to-show', () => win.show());
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) win.show(); }, 3000);

  for (const ev of ['resize', 'move', 'close']) win.on(ev, saveBounds);
  win.on('closed', () => { win = null; });

  const wc = win.webContents;
  // The window only ever shows the app's own pages; any other link opens in the normal browser.
  wc.on('will-navigate', (e, url) => { if (!trusted(url)) { e.preventDefault(); openOutside(url); } });
  wc.on('will-redirect', (e, url) => { if (!trusted(url)) { e.preventDefault(); openOutside(url); } });
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  wc.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') setTimeout(() => wc.loadURL(HOME), 800); });

  wc.loadURL(HOME);
}

function openOutside(url) {
  if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url).catch(() => {});
}

// ---------- camera and microphone ----------
async function askSystem(types) {
  if (process.platform !== 'darwin') return true;   // Windows and Linux ask inside the page itself
  for (const t of types) {
    const kind = t === 'video' ? 'camera' : 'microphone';
    if (systemPreferences.getMediaAccessStatus(kind) !== 'granted' && !(await systemPreferences.askForMediaAccess(kind))) return false;
  }
  return true;
}

function setupPermissions() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, permission, done, details) => {
    const url = details.requestingUrl || wc.getURL();
    if (!ALLOWED.has(permission) || !trusted(url)) return done(false);
    if (permission === 'media') {
      askSystem(details.mediaTypes?.length ? details.mediaTypes : ['video', 'audio']).then(done, () => done(false));
      return;
    }
    done(true);
  });
  ses.setPermissionCheckHandler((wc, permission, origin) => ALLOWED.has(permission) && trusted(origin));
}

// ---------- what the pages may ask the app (desktop/src/preload.js) ----------
const fromApp = e => trusted(e.senderFrame?.url || '');
function setupBridge() {
  ipcMain.on('phoenix:version', e => { e.returnValue = app.getVersion(); });
  // Sign-in: the system browser returns through the website to a local address the app listens on.
  ipcMain.handle('phoenix:auth-return', e => {
    if (!fromApp(e)) throw new Error('not allowed');
    return startAuthReturn(search => {
      if (!win) createWindow();
      win.webContents.loadURL(HOME + search);
      showWindow();
    });
  });
  // Only the Google and GitHub sign-in pages, over https.
  ipcMain.handle('phoenix:open-auth', async (e, raw) => {
    if (!fromApp(e)) throw new Error('not allowed');
    const u = new URL(String(raw));
    const ok = u.protocol === 'https:' && ((u.hostname === 'accounts.google.com' && u.pathname.startsWith('/o/oauth2/')) ||
      (u.hostname === 'github.com' && u.pathname === '/login/oauth/authorize'));
    if (!ok) throw new Error('not a sign-in page');
    await shell.openExternal(u.href);
  });
}

// ---------- menu: keyboard shortcuts (copy, paste, zoom, reload, full screen) ----------
function setupMenu() {
  const mac = process.platform === 'darwin';
  const template = [
    ...(mac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        // Cmd+H hides the app on a Mac, so Home gets Cmd+Shift+H there
        { label: 'Home', accelerator: mac ? 'Cmd+Shift+H' : 'Ctrl+H', click: () => win?.webContents.loadURL(HOME) },
        { role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    { role: 'windowMenu' }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- a newer version: say so once, in the language of the app ----------
const UPDATE_TEXT = {
  uz: { msg: 'Phoenix\'ning yangi versiyasi chiqdi', detail: v => `Sizda ${v.current}, yangisi ${v.latest}. Yuklab olib, ustidan o'rnating: hisobingiz va sozlamalaringiz saqlanib qoladi.`, get: 'Yuklab olish', later: 'Keyinroq' },
  ru: { msg: 'Вышла новая версия Phoenix', detail: v => `У вас ${v.current}, новая ${v.latest}. Скачайте и установите поверх: аккаунт и настройки сохранятся.`, get: 'Скачать', later: 'Позже' },
  en: { msg: 'A new version of Phoenix is out', detail: v => `You have ${v.current}, the new one is ${v.latest}. Download it and install over this one: your account and settings stay.`, get: 'Download', later: 'Later' }
};
async function offerUpdate() {
  const v = await checkForUpdate(net, app.getVersion());
  if (!v || !win) return;
  const seen = path.join(app.getPath('userData'), 'update-seen.txt');
  try { if (fs.readFileSync(seen, 'utf8').trim() === v.latest) return; } catch (e) {}
  let lang = 'uz';
  try { lang = await win.webContents.executeJavaScript('document.documentElement.lang'); } catch (e) {}
  const tx = UPDATE_TEXT[lang] || UPDATE_TEXT.uz;
  const r = await dialog.showMessageBox(win, { type: 'info', message: tx.msg, detail: tx.detail(v), buttons: [tx.get, tx.later], defaultId: 0, cancelId: 1 });
  try { fs.writeFileSync(seen, v.latest); } catch (e) {}
  if (r.response === 0) shell.openExternal(SITE + '#ilovalar').catch(() => {});
}

app.on('second-instance', showWindow);

app.whenReady().then(() => {
  protocol.handle('phoenix', serve);
  setupPermissions();
  setupBridge();
  setupMenu();
  createWindow();
  setTimeout(() => offerUpdate().catch(() => {}), 8000);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
