// usage: node render.js fps outdir start end   |  node render.js stills outdir t1 t2 ...  |  node render.js cues file.json
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('[err]', e.message));
  await page.goto('file://' + path.resolve(__dirname, 'index.html'));
  await page.waitForFunction('window.READY === true');
  const cvs = await page.$('canvas');
  const shot = async (t, file) => { await page.evaluate(t => renderFrame(t), t); await cvs.screenshot({ path: file, type: 'jpeg', quality: 95 }); };
  if (mode === 'cues') {
    fs.writeFileSync(out, JSON.stringify(await page.evaluate('({duration: DURATION, cues: CUES, music: MUSIC})'), null, 1));
  } else if (mode === 'stills') {
    fs.mkdirSync(out, { recursive: true });
    for (const t of rest) await shot(+t, path.join(out, 't' + t + '.jpg'));
  } else {
    const fps = +mode; fs.mkdirSync(out, { recursive: true });
    const N = Math.round((await page.evaluate('DURATION')) * fps);
    const i0 = +rest[0] || 0, i1 = Math.min(rest[1] ? +rest[1] : N, N);
    for (let i = i0; i < i1; i++) { const f = path.join(out, 'f' + String(i).padStart(6, '0') + '.jpg'); if (!fs.existsSync(f)) await shot(i / fps, f); } // existing frames are kept, so a stopped render resumes
  }
  await browser.close();
})();
