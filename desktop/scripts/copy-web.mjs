// Copies the Phoenix pages (../frontend) into web/, which electron-builder packs into the app.
// The app shows them from inside itself (phoenix://app/), so it never loads the website.
import { cpSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', 'frontend');
const out = join(here, '..', 'web');
if (existsSync(out)) rmSync(out, { recursive: true });
// Skip docs, the large demo videos and downloads/ (the phone APK does not belong in the computer app).
const skip = /(\/README\.md|\/assets\/demo\/.*\.mp4|\/downloads(\/.*)?)$/;
cpSync(src, out, { recursive: true, filter: p => !skip.test(p.replaceAll('\\', '/')) });
console.log('web/ <- frontend/');
