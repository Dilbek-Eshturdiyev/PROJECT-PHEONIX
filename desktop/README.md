# Phoenix kompyuter ilovasi

Windows, macOS va Linux uchun. Ilova Phoenix saytini (https://project-pheonix-ruby.vercel.app/) o'z oynasida ochadi:
sayt yangilansa ilova ham o'zi yangilanadi, qayta o'rnatish shart emas.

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
npm start                        # ilovani ochadi
PHOENIX_URL=http://localhost:8000/ npm start   # boshqa manzilni ochish (masalan, mahalliy server)
npm run dist:linux               # o'rnatuvchini dist/ ga yig'ish (dist:win, dist:mac ham bor)
```

## Fayllar

- `src/main.js`: oyna, kamera/mikrofon ruxsatlari (faqat Phoenix sahifalari uchun), havolalar (begona saytlar oddiy brauzerda ochiladi), oflayn sahifa.
- `src/preload.js`: saytga faqat "kompyuter ilovasidaman" belgisini beradi (`window.phoenixDesktop`), sayt shunda yuklab olish tugmalarini yashiradi.
- `src/offline.html`: internet bo'lmaganda.
- `build/icon.png`: ilova belgisi (1024×1024).

## Imzo haqida

Ilova hali pullik sertifikat bilan imzolanmagan. Shuning uchun birinchi ochishda Windows "Windows protected your PC"
(More info → Run anyway), macOS esa ogohlantirish (System Settings → Privacy & Security → Open Anyway) ko'rsatadi.
Sertifikat olingach (Windows: code signing, macOS: Apple Developer, yiliga 99$) bu ogohlantirishlar yo'qoladi.
