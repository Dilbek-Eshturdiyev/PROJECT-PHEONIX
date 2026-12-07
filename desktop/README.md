# Phoenix kompyuter ilovasi

Windows, macOS va Linux uchun haqiqiy ilova: sahifalari ilovaning o'zi ichida (`frontend/` nusxasi, `web/` papkasi),
`phoenix://app/` manzilidan ochiladi. Saytni yuklamaydi, internetsiz ham ochiladi va to'g'ridan-to'g'ri suhbat ekraniga
tushadi (bosh sahifa faqat saytda). Imo-ishora va nutqni tanish Phoenix serverida ishlaydi, shuning uchun suhbat uchun
internet kerak; ilova hozirgi server manzilini saytning `server.json` faylidan oladi.

- Google/GitHub bilan kirish odamning o'z brauzerida ochiladi (Google ilova ichidagi oynada kirishni bloklaydi).
  Provayder saytga qaytaradi, sayt javobni `http://127.0.0.1:<port>/auth` ga, ya'ni ilovaga uzatadi (`src/auth.js`).
  PKCE kaliti ilovadan chiqmaydi, shuning uchun kodni ushlab olgan odam undan foydalana olmaydi.
- Yangi versiya chiqsa, ilova bir marta aytadi (`src/update.js`, reliz ichidagi `Phoenix-version.txt`).
- Sayt o'zgarsa, ilovaga avtomatik kirmaydi: Actions > Desktop apps > Run workflow yangi sahifalar bilan yangi versiya chiqaradi.

## Nega Electron

Ichida Chromium bor, shuning uchun kamera, mikrofon, WebRTC video qo'ng'iroq va animatsiyalar Windows, macOS va Linux'da
bir xil ishlaydi. Tauri kichikroq, lekin Linux'da WebKitGTK ishlatadi va u yerda kamera va video qo'ng'iroq ishonchsiz.

## Yuklab olish

Saytdagi "Ilovalar" sahifasi (`#ilovalar`) yoki to'g'ridan-to'g'ri:

- Windows: https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Windows.exe
- macOS: https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-macOS.dmg
- Linux (Ubuntu, Debian, Mint): https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Linux.deb
- Boshqa Linux: https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Linux.AppImage

Fayllarni `.github/workflows/desktop-apps.yml` har safar `main` yangilanganda yig'adi va ochiq `phoenix-releases`
reposining "desktop" relizga qo'yadi (kod reposi yopiq qoladi). Sozlash: `deploy/ILOVALAR-RELIZ.md`.

## O'zingiz ishga tushirish

```bash
cd desktop
npm ci
npm start                        # frontend/ ni web/ ga ko'chirib, ilovani ochadi
npm test                         # yangilanish va kirish qismlari testlari (Electronsiz)
npm run dist:linux               # o'rnatuvchini dist/ ga yig'ish (dist:win, dist:mac ham bor)
```

## Fayllar

- `src/main.js`: oyna, `phoenix://app/` dan sahifalarni berish, kamera/mikrofon ruxsatlari (faqat ilova sahifalari uchun), havolalar (begona saytlar oddiy brauzerda ochiladi), yangilanish xabari.
- `src/preload.js`: sahifalarga `window.phoenixDesktop` beradi: versiya va brauzer orqali kirish. Boshqa hech narsa.
- `src/auth.js`: kirish javobini qabul qiladigan vaqtinchalik mahalliy manzil.
- `src/update.js`: yangi versiya bormi.
- `scripts/copy-web.mjs`: `../frontend` ni `web/` ga ko'chiradi (o'rnatuvchiga shu kiradi).
- `build/icon.png`: ilova belgisi (1024×1024).

## Imzo haqida

Ilova hali pullik sertifikat bilan imzolanmagan. Shuning uchun birinchi ochishda Windows "Windows protected your PC"
(More info → Run anyway), macOS esa ogohlantirish (System Settings → Privacy & Security → Open Anyway) ko'rsatadi.
Sertifikat olingach (Windows: code signing, macOS: Apple Developer, yiliga 99$) bu ogohlantirishlar yo'qoladi.
