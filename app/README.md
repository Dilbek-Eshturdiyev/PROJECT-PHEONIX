# Phoenix Android ilovasi

`frontend/` sahifalari telefonning o'zi ichida (Capacitor), saytni yuklamaydi. Ilova bosh sahifasiz, to'g'ridan-to'g'ri
suhbat ekraniga ochiladi. Google/GitHub bilan kirish telefon brauzerida (Custom Tab) ochiladi va sayt orqali
`uz.phoenix.signs://auth` manziliga, ya'ni ilovaga qaytadi (`frontend/js/native.js`, `AndroidManifest.xml`). Yuklab olish, o'rnatish va serverga ulash: [`../deploy/SAYT-VA-ILOVA.md`](../deploy/SAYT-VA-ILOVA.md).

| Fayl | Vazifasi |
| --- | --- |
| `capacitor.config.json` | Ilova nomi va identifikatori (`uz.phoenix.signs`) |
| `scripts/copy-web.mjs` | `../frontend` ni `www/` ga ko'chiradi (APK ichiga shu kiradi) |
| `assets/` | Ikonka va ochilish ekrani manbalari (`npx capacitor-assets generate --android`) |
| `android/` | Android loyihasi: kamera va mikrofon ruxsatlari `app/src/main/AndroidManifest.xml` da |

Yig'ish: `npm ci && npm run apk` (Android SDK va JDK 21 kerak) yoki GitHub Actions (`.github/workflows/android-apk.yml`).
