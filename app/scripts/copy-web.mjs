// Copies the website (../frontend) into www/, which Capacitor packs into the APK.
// The site itself is unchanged: the app is the same pages, served from inside the phone.
import { cpSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', 'frontend');
const out = join(here, '..', 'www');
if (existsSync(out)) rmSync(out, { recursive: true });
// Skip docs, the large demo videos and downloads/ (the APK itself must not end up inside the APK).
const skip = /(\/README\.md|\/assets\/demo\/.*\.mp4|\/downloads(\/.*)?)$/;
cpSync(src, out, { recursive: true, filter: p => !skip.test(p.replaceAll('\\', '/')) });
console.log('www/ <- frontend/');
