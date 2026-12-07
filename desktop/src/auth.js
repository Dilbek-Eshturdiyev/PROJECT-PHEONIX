// Google/GitHub sign-in for the computer app (the way RFC 8252 asks native apps to do it):
// the sign-in page opens in the person's own browser, the provider returns to the Phoenix website
// (the only address registered with Google and GitHub), and the website hands ?code&state on to
// http://127.0.0.1:<port>/auth, where this app listens only while a sign-in is waiting.
// The code alone is useless: the PKCE verifier that redeems it never leaves the app's page.
'use strict';

const http = require('node:http');

const WAIT_MS = 15 * 60 * 1000;   // same limit as the page's own (js/account.js)

const DONE_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Phoenix</title>
<style>body{font:17px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;color:#1a1414;background:#fff}
main{max-width:30rem;padding:24px;text-align:center}b{display:block;font-size:22px;margin-bottom:8px;color:#d4202c}</style></head>
<body><main><b>Phoenix</b>
<p>Kirish Phoenix ilovasida yakunlanmoqda. Bu oynani yopishingiz mumkin.</p>
<p>Вход завершается в приложении Phoenix. Это окно можно закрыть.</p>
<p>The sign-in is finishing in the Phoenix app. You can close this tab.</p></main></body></html>`;

let server = null, port = 0, timer = null, onReturn = null;

function stop() {
  clearTimeout(timer); timer = null;
  if (server) { server.close(); server = null; port = 0; }
}

function handle(req, res) {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (req.method !== 'GET' || u.pathname !== '/auth' || !u.searchParams.has('state') ||
      !(u.searchParams.has('code') || u.searchParams.has('error'))) {
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  res.end(DONE_PAGE);
  const cb = onReturn;
  stop();
  cb?.(u.search);
}

/** Starts listening (or keeps the running listener) and returns its address, e.g. http://127.0.0.1:53124. */
function startAuthReturn(cb) {
  onReturn = cb;
  clearTimeout(timer);
  timer = setTimeout(stop, WAIT_MS);
  if (server && port) return Promise.resolve(`http://127.0.0.1:${port}`);
  return new Promise((resolve, reject) => {
    server = http.createServer(handle);
    server.on('error', err => { stop(); reject(err); });
    server.listen(0, '127.0.0.1', () => { port = server.address().port; resolve(`http://127.0.0.1:${port}`); });
  });
}

module.exports = { startAuthReturn };
