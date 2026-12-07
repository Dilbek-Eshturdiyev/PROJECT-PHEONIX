// Is there a newer computer app? The build puts Phoenix-version.txt next to the installers in the
// public release "desktop" of phoenix-releases (.github/workflows/desktop-apps.yml).
'use strict';

const VERSION_URL = 'https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-version.txt';

/** "1.2.40" -> [1, 2, 40]; anything odd -> null */
function parse(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v || '').trim());
  return m ? m.slice(1).map(Number) : null;
}

function newer(a, b) {
  const x = parse(a), y = parse(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** { current, latest } when the release holds a newer version, else null. Never throws. */
async function checkForUpdate(net, current) {
  try {
    const r = await net.fetch(VERSION_URL, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const latest = (await r.text()).trim();
    return newer(latest, current) ? { current, latest } : null;
  } catch (e) {
    return null;
  }
}

module.exports = { checkForUpdate, newer };
