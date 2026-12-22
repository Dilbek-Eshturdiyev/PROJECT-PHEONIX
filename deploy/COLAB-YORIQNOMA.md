# Phoenix'ni Colab T4 GPU'da ishga tushirish (qadamma-qadam)

Birinchi marta 20-25 daqiqa. Keyingi safar 5-10 daqiqa.
Kompyuterdagi server o'rniga ishlaydi: Google/GitHub bilan kirish, suhbat, ishora tarjimasi hammasi Colab serverida.

## 0. Avval kompyuterdagi serverni o'chir (bir marta)

Ikkala server bir vaqtda ishlasa, ikkalasi ham `server.json` ni yozadi va sayt adashadi.
Kompyuterda terminal och:

```
systemctl --user stop phoenix
systemctl --user disable phoenix
```

## 1. GitHub token (2 daqiqa)

1. https://github.com/settings/personal-access-tokens/new
2. Token name: `phoenix-colab`. Expiration: 30 days.
3. Repository access: *Only select repositories* -> **PROJECT-PHEONIX**.
4. Permissions -> Repository permissions -> **Contents: Read and write**.
5. **Generate token**, `github_pat_...` ni nusxala. Hech kimga (chatga ham) tashlama.

## 2. Notebookni Colab'da ochish

1. https://colab.research.google.com -> **File > Open notebook > GitHub**.
2. **Include private repos** ni belgila, GitHub'ga ruxsat ber.
3. Repo `eshturdiyedilbek-max/PROJECT-PHEONIX`, branch `main`, fayl `deploy/phoenix_colab.ipynb`.
   (Bo'lmasa: faylni GitHub'dan yuklab ol, Colab'da **File > Upload notebook**.)
4. **Runtime > Change runtime type > T4 GPU > Save**.

## 3. Secrets (🔑 chap ustunda)

Har biri uchun **+ Add new secret**, nomi aynan shunday, **Notebook access** yoqilgan:

| Nomi | Nima |
|---|---|
| `GITHUB_TOKEN` | 1-qadamdagi token |
| `GEMINI_API_KEY` | Gemini kaliting (kompyuterdagi `~/phoenix/backend/.env` da bor) |
| `GOOGLE_CLIENT_SECRET` | Google web client secret (`GOCSPX-...`) |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app secret |

Google/GitHub secretlari ham, Client ID'lar ham kompyuterdagi `~/phoenix/backend/.env` faylida turibdi (`cat ~/phoenix/backend/.env` bilan ko'r). Secretlarni faqat Colab Secrets'ga qo'y, chatga emas.

## 4. Settings katagi (1-katak, o'ngdagi forma)

- `GOOGLE_CLIENT_ID`: `.env` dagi `GOOGLE_CLIENT_IDS` qiymati (`...apps.googleusercontent.com`).
- `GITHUB_CLIENT_ID`: `.env` dagi `GITHUB_CLIENT_ID` (`Ov23li...`).
- `AUTH_REDIRECT_URIS`: `.env` dagi `AUTH_REDIRECT_URIS` bilan bir xil bo'lsin (oxirida `/` bilan).
- `SITE_URL`: `https://project-pheonix-ruby.vercel.app`.
- `PERSIST_DB`: yoqilgan qolsin (akkaunt va Pro rejalar Google Drive'ga saqlanadi).

Client ID'lar sir emas, shuning uchun formaga yozsang bo'ladi. Faqat secretlar Secrets'da turishi shart.

## 5. Ishga tushirish

1. **Runtime > Run all** (`Ctrl+F9`).
2. "Run anyway", "Grant access to secrets" va Google Drive ruxsatini so'rasa, hammasiga ha de. (Drive ruxsati 7b katakda chiqadi, akkauntlar saqlanishi uchun kerak.)
3. 6b katak (lug'at videolari) birinchi marta ~15 daqiqa. Shoshilsang `DICT_VIDEOS` belgisini ol.
4. Tekshir:
   - **7a**: `FAST ENOUGH for live` chiqishi kerak.
   - **7b**: `sign-in: google ON | github ON` va `PHOENIX IS LIVE`. `off` chiqsa, ID yoki secret yozilmagan.
   - **7c**: `frontend/server.json now says https://....trycloudflare.com`.
   - **8**: `OK` bilan tugashi kerak.

## 6. Sinash

1. 1-2 daqiqa kut (Vercel yangilanadi), `https://project-pheonix-ruby.vercel.app` ni och, F5.
2. Google bilan kirib ko'r. Kirsa, hammasi joyida.

## Google/GitHub sozlamalarini o'zgartirish kerakmi?

Yo'q. Redirect manzil Vercel saytining o'zi, tunnel emas. Tunnel manzili har safar yangi bo'ladi, bunga Google/GitHub'ga tegish shart emas.

## Muhim

- **Colab tabini yopma.** ~90 daqiqa harakatsiz qolsa yoki 12 soatdan keyin o'chadi. O'chsa: **Run all**, manzil yangilanadi, 7c saytni o'zi moslaydi.
- Akkauntlar Drive'dagi `phoenix/phoenix.db` ga har 2 daqiqada nusxalanadi. Eng ko'pi bilan 2 daqiqalik yangi ma'lumot yo'qolishi mumkin.
- Eski PC'dagi akkauntlar Colab'ga ko'chmaydi. Kerak bo'lsa `~/.phoenix/phoenix.db` ni Drive'dagi `MyDrive/phoenix/phoenix.db` ga qo'y (Colab o'chiq paytda) va 7b ni ishga tushir.
- Colab bepul tarifi doimiy hosting uchun emas, Google sessiyani to'xtatishi mumkin. Doimiy yechim keyin GPU bulut.
- Telefon/desktop ilovalar ham `server.json` dan manzil oladi, shuning uchun alohida ish yo'q.

## Muammo bo'lsa

| Nima | Nima qilish |
|---|---|
| "No GPU in this runtime" | 4-qadam (T4), yoki 10-15 daqiqadan keyin qayta urin |
| 7b: `sign-in ... off` | Secret nomi xato yoki Notebook access o'chiq; ID'lar bo'sh |
| Sayt "server yo'q" deydi | 7b, keyin 7c ni qayta ishga tushir, 1-2 daqiqa kut |
| 7c "token can only read" | GitHub token'da *Contents: Read and write* bo'lishi kerak |
| Kirgandan keyin xato | `AUTH_REDIRECT_URIS` Google/GitHub'dagi bilan aynan bir xilmi (oxirgi `/`) |
| Server qulasa | `!tail -50 /content/phoenix_server.log` |
