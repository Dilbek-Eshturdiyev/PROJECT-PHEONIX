// Runs without Electron: node --test test/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { newer, checkForUpdate } = require('../src/update');
const { startAuthReturn } = require('../src/auth');

test('newer compares versions by number, not by text', () => {
  assert.equal(newer('1.1.10', '1.1.9'), true);
  assert.equal(newer('1.2.0', '1.1.99'), true);
  assert.equal(newer('1.1.9', '1.1.9'), false);
  assert.equal(newer('1.0.5', '1.1.0'), false);
  assert.equal(newer('garbage', '1.0.0'), false);
  assert.equal(newer('1.1.40\n', '1.1.3'), true);
});

test('checkForUpdate never throws and answers only for a newer version', async () => {
  const fake = (status, body) => ({ fetch: async () => ({ ok: status === 200, text: async () => body }) });
  assert.deepEqual(await checkForUpdate(fake(200, '1.1.50\n'), '1.1.3'), { current: '1.1.3', latest: '1.1.50' });
  assert.equal(await checkForUpdate(fake(200, '1.1.3'), '1.1.3'), null);
  assert.equal(await checkForUpdate(fake(404, ''), '1.1.3'), null);
  assert.equal(await checkForUpdate({ fetch: async () => { throw new Error('offline'); } }, '1.1.3'), null);
});

test('the sign-in listener hands ?code&state to the app once, then stops', async () => {
  let got = null;
  const base = await startAuthReturn(search => { got = search; });
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);

  const wrong = await fetch(base + '/other?state=a&code=b');
  assert.equal(wrong.status, 404);
  const noCode = await fetch(base + '/auth?state=a');
  assert.equal(noCode.status, 404);
  assert.equal(got, null);

  const ok = await fetch(base + '/auth?code=abc&state=xyz.b.QQ');
  assert.equal(ok.status, 200);
  assert.match(await ok.text(), /Phoenix/);
  assert.equal(got, '?code=abc&state=xyz.b.QQ');

  await assert.rejects(fetch(base + '/auth?code=abc&state=xyz'));   // closed after the first answer
});
