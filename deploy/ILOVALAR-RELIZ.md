# Ilovalarni hammaga ochiq tarqatish (kod yopiq qoladi)

Kod reposi (PROJECT-PHEONIX) **yopiq** (private). Yopiq repodagi fayllarni faqat repo egasi yuklab oladi,
shuning uchun o'rnatuvchilar (Windows, macOS, Linux, Android) alohida **ochiq** repoga qo'yiladi:
`phoenix-releases`. Unda kod yo'q, faqat relizlar (tayyor fayllar) bo'ladi.

Saytdagi tugmalar shu manzillarga olib boradi:

- https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Windows.exe
- https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-macOS.dmg
- https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Linux.deb
- https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/desktop/Phoenix-Linux.AppImage
- https://github.com/eshturdiyedilbek-max/phoenix-releases/releases/download/android/Phoenix.apk

## Bir martalik sozlash (5 daqiqa)

1. **Kod reposini yopish.** https://github.com/eshturdiyedilbek-max/PROJECT-PHEONIX/settings sahifasining eng pastida
   "Danger Zone" → **Change visibility** → **Make private** → repo nomini yozib tasdiqlang.
2. **Ochiq reliz reposini yaratish.** https://github.com/new → Repository name: `phoenix-releases` →
   **Public** → **Add a README file** belgisini qo'ying → **Create repository**.
3. **Token yaratish.** https://github.com/settings/personal-access-tokens/new
   - Token name: `phoenix-releases`, Expiration: 1 yil
   - Repository access: **Only select repositories** → `phoenix-releases`
   - Permissions → Repository permissions → **Contents: Read and write**
   - **Generate token** → tokenni nusxalang (bir marta ko'rinadi).
4. **Tokenni kod reposiga qo'shish.** https://github.com/eshturdiyedilbek-max/PROJECT-PHEONIX/settings/secrets/actions/new
   - Name: `RELEASES_TOKEN`, Secret: nusxalangan token → **Add secret**.
5. **Birinchi marta yig'ish.** https://github.com/eshturdiyedilbek-max/PROJECT-PHEONIX/actions →
   chapda "Desktop apps" → **Run workflow** → **Run workflow**. Keyin "Android APK" uchun ham shunday.
   ~5 daqiqadan keyin fayllar phoenix-releases relizlarida paydo bo'ladi.

Shundan keyin har safar `main` yangilanganda fayllar o'zi almashadi.

Saytdagi kompyuter ilovasi tugmalari o'zi yoqiladi: sahifa GitHub'dan relizda qaysi fayllar borligini so'raydi
(ochiq API), bor fayl uchun "yuklab olish" (bir bosishda, haqiqiy hajmi bilan), yo'g'i uchun "tez orada" ko'rsatadi.
Kodga qo'l tegizish shart emas.

## Sayt

Vercel yopiq repodan ham saytni yig'adi (Hobby tarifida o'z akkauntingizdagi private repo bepul).
Sayt hammaga ochiq qoladi, faqat kod ko'rinmaydi.
