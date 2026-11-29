# Google va GitHub bilan kirishni yoqish

Saytdagi "Google bilan kirish" va "GitHub bilan kirish" tugmalari haqiqiy kirish qiladi:
odam Google yoki GitHub sahifasiga o'tadi, akkauntini tanlaydi va saytga kirgan holda qaytadi.
Suhbat (#suhbat) ham shunga bog'langan: kirish yoqilgandan keyin suhbatni faqat Google yoki GitHub bilan kirgan odam boshlay oladi,
suhbatdoshi esa uning haqiqiy ismini ko'radi (o'zi ism yozib bo'lmaydi).

## Tugmalar nega xira turibdi?

Ikki sabab bor, ikkalasini ham tuzatish kerak:

1. **Sayt serverni topa olmayapti.** Vercel'dagi sayt server manzilini `frontend/server.json` dan oladi.
   Kompyuterdagi server (`./deploy/run_local.sh`) har ishga tushganda yangi `trycloudflare.com` manzil oladi, `server.json` esa eskisida qoladi.
   Shunda sayt "server yo'q" deb hamma tugmani o'chiradi. Yechim: 0-bo'lim (bir martalik token).
2. **Google va GitHub'da Phoenix hali ro'yxatdan o'tmagan.** Serverda Client ID va secret yo'q, shuning uchun tugmalar "hali yoqilmagan" deydi. Yechim: 1-4 bo'limlar.

Hammasi taxminan 25 daqiqa. Kompyuterdagi brauzerda qil.

## Manzil o'zgarsa ham kirish buzilmaydi

Google va GitHub'ga **faqat Vercel'dagi sayt manzili** yoziladi. U hech qachon o'zgarmaydi.
Kimdir saytni to'g'ridan-to'g'ri `trycloudflare.com` manzildan ochsa ham ishlaydi: Google odamni Vercel saytiga qaytaradi,
sayt esa uni darhol serverning o'z sahifasiga uzatadi va kirish o'sha yerda tugaydi.
Shuning uchun server manzili har safar o'zgarsa ham Google/GitHub sozlamalariga qayta tegish shart emas.

Quyida `SAYT` deb yozilgan joyga saytning doimiy manzilini qo'y, oxirida `/` bilan.
Uni topish: https://vercel.com/dashboard → loyihang (**project-pheonix**) → yuqorida **Domains** ostidagi manzil.
Masalan: `https://project-pheonix-abc.vercel.app/`

**Diqqat:** `project-pheonix-64jwcoq60-....vercel.app` kabi o'rtasida tasodifiy harflar bor manzil bitta deploy'niki.
U har yangi deploy'da o'zgaradi va boshqa odamlarga Vercel login so'rashi mumkin. Google'ga ham, odamlarga ham faqat **Domains** dagi qisqa manzilni ber.

---

## 0. Sayt server manzilini o'zi kuzatsin (bir marta, 3 daqiqa)

`run_local.sh` yangi manzilni `frontend/server.json` ga o'zi yozadi, agar unga GitHub token bersang. Vercel 1 daqiqada yangilanadi.

1. https://github.com/settings/personal-access-tokens/new ni och.
2. Token name: `phoenix-server`. Expiration: **1 year** (yoki xohlaganingcha).
3. Repository access: **Only select repositories** → `PROJECT-PHEONIX` ni tanla.
4. Permissions → **Repository permissions** → **Contents**: **Read and write**.
5. Pastda **Generate token** → chiqqan `github_pat_...` ni nusxala.
6. Kompyuterda terminal och va yoz (`github_pat_...` o'rniga o'zingnikini qo'y):
   ```bash
   echo 'export GITHUB_TOKEN=github_pat_...' >> ~/.bashrc
   source ~/.bashrc
   ```
   (Fish shell ishlatsang: `set -Ux GITHUB_TOKEN github_pat_...`)
7. Endi serverni qayta ishga tushir: `cd ~/phoenix && ./deploy/run_local.sh`.
   Oxirida `frontend/server.json -> https://....trycloudflare.com` degan qator chiqsa, hammasi joyida.

Bu token ham sir: chatga yoki skrinshotga qo'yma.

## 1. Google (taxminan 10 daqiqa)

### 1.1 Loyiha yaratish
1. https://console.cloud.google.com ni och, Google akkauntingga kir.
2. Tepada, "Google Cloud" yozuvining o'ng tomonidagi loyiha tanlagichni bos.
3. **New project** → Project name: `Phoenix` → **Create**. 10-20 soniya kut.
4. Yana loyiha tanlagichni bosib, **Phoenix** ni tanla.

### 1.2 Kirish oynasi (OAuth consent / Google Auth Platform)
1. Chap menyu (☰) → **APIs & Services → OAuth consent screen** (yangi ko'rinishda **Google Auth Platform**).
2. **Get started**. App name: `Phoenix`. User support email: o'z gmail'ing. **Next**.
3. Audience: **External**. **Next**.
4. Contact information: o'z gmail'ing. **Next**, shartlarga belgi qo'yib **Create**.
5. Chapda **Audience**: hamma kira olishi uchun **Publish app** ni bos.
   (Bosmasang, faqat "Test users" ro'yxatiga qo'shgan gmail'lar kira oladi.)
6. Chapda **Branding** → **App domain** bo'limini to'ldir va **Save** bos:
   - Application home page: `SAYT`
   - Application privacy policy link: `SAYT#maxfiylik`
   - Application terms of service link: `SAYT#shartlar`
   (Authorized domains so'rasa, `SAYT` dagi domenni `https://` va `/` siz yoz, masalan `project-pheonix-abc.vercel.app`.)

### 1.3 Web client (sayt uchun)
1. Chapda **Clients** → **Create client**.
2. Application type: **Web application**. Name: `Phoenix web`.
3. **Authorized JavaScript origins** → **Add URI**: `SAYT` ni oxiridagi `/` siz yoz (masalan `https://project-pheonix-abc.vercel.app`).
4. **Authorized redirect URIs** → **Add URI**: `SAYT` ni aynan, oxiridagi `/` bilan yoz (masalan `https://project-pheonix-abc.vercel.app/`).
5. **Create**.
6. Chiqqan oynadan ikkalasini nusxala:
   - **Client ID** (`123456789-abc...xyz.apps.googleusercontent.com`)
   - **Client secret** (`GOCSPX-...`). Buni faqat bloknotga qo'y, keyin 3-bo'limda serverga yozasan.

### 1.4 Android client (faqat telefon ilovasi uchun, hozircha o'tkazib yuborsang ham bo'ladi)
1. Yana **Create client** → Application type: **Android** → Name: `Phoenix Android`.
2. Package name: `uz.phoenix.signs`
3. SHA-1 certificate fingerprint:
   ```
   40:12:5F:08:06:8B:15:20:65:E7:68:80:7B:09:BC:C8:AF:4B:EE:E4
   ```
4. **Create**. Bu yerdan hech narsa nusxalash shart emas.

---

## 2. GitHub (taxminan 5 daqiqa)

1. https://github.com/settings/developers → **OAuth Apps** → **New OAuth App**.
2. To'ldir:
   - Application name: `Phoenix`
   - Homepage URL: `SAYT`
   - Authorization callback URL: `SAYT` (aynan, oxiridagi `/` bilan)
3. **Register application**.
4. **Enable Device Flow** ga belgi qo'y (telefon ilovasi shu usulda kiradi) va **Update application**.
5. Sahifa tepasidagi **Client ID** ni nusxala (`Ov23li...`).
6. **Generate a new client secret** ni bos va chiqqan secret'ni darhol nusxala (GitHub uni faqat bir marta ko'rsatadi).

---

## 3. Hammasini serverga yozish (kompyuterda)

Endi qo'lingda 4 ta narsa bor: Google Client ID, Google secret, GitHub Client ID, GitHub secret.
Hammasi bitta faylga yoziladi: `~/phoenix/backend/.env`. Bu fayl GitHub'ga yuklanmaydi, shuning uchun secret'lar xavfsiz.

1. Terminal och va faylni ochuvchi buyruqni yoz:
   ```bash
   nano ~/phoenix/backend/.env
   ```
2. Fayl oxiriga shu qatorlarni qo'sh (o'zingnikini qo'y, qo'shtirnoqsiz):
   ```
   GOOGLE_CLIENT_IDS=123456789-abc...xyz.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   GITHUB_CLIENT_ID=Ov23li...
   GITHUB_CLIENT_SECRET=...
   AUTH_REDIRECT_URIS=https://project-pheonix-abc.vercel.app/
   ```
   Oxirgi qatorda `SAYT` aynan, oxiridagi `/` bilan.
3. Saqlash: **Ctrl+O**, keyin **Enter**. Chiqish: **Ctrl+X**.
4. Serverni qayta ishga tushir:
   ```bash
   cd ~/phoenix && ./deploy/run_local.sh
   ```
5. Tekshir: oxirida chiqqan `https://....trycloudflare.com` manzil oxiriga `/api/auth/providers` qo'shib och.
   `"google":{"client_id":"...","redirect":true}` va `"github":{...,"redirect":true}` ko'rinsa, server tayyor.

### Colab'da ishlatsang
Colab `.env` ni o'qimaydi. U yerda:
1. Ikkala ID va `SAYT` ni repodagi `backend/config/auth.json` ga yoz (GitHub'da faylni och → ✏️ → `google_web_client_id`, `github_client_id`, `web_redirect_uris: ["SAYT"]` → **Commit changes**). ID'lar sir emas.
2. Ikkala secret'ni Colab'dagi 🔑 **Secrets** ga `GOOGLE_CLIENT_SECRET` va `GITHUB_CLIENT_SECRET` nomi bilan qo'sh, **Notebook access** ni yoq, keyin **Runtime → Run all**.

## 4. Suhbat uchun kirish
Hech narsa qilish shart emas. 3-bo'limdan keyin suhbat o'zi Google yoki GitHub akkauntini so'raydi.
Hamma kira olsin desang (masalan sinov uchun), `.env` ga `CHAT_REQUIRE_LOGIN=no` qo'sh. Shunda ham suhbat akkauntsiz boshlanmaydi,
lekin email bilan ochilgan akkaunt ham yetadi.

## 5. Tekshirish

1. `SAYT` ni och → yuqoridagi odamcha belgisi (Akkaunt).
2. **Google bilan kirish** → Google akkaunt tanlash sahifasi ochiladi → akkauntni tanla → saytga qaytasan, ismingni ko'rasan.
3. Chiqib, **GitHub bilan kirish** → GitHub'da **Authorize** → yana saytga qaytasan.
   Google va GitHub'dagi email bir xil bo'lsa, ikkalasi bitta akkaunt bo'ladi.

### Muammo bo'lsa
| Nima ko'rinadi | Sababi |
|---|---|
| Tugmalar xira, "server kerak" deyapti | Sayt eski server manziliga qarab turibdi. 0-bo'limni qil, serverni qayta ishga tushir, 1 daqiqa kut |
| Tugmalar xira, "hali yoqilmagan" deyapti | `.env` da ID yoki secret yo'q, yoki server qayta ishga tushirilmagan (3-bo'lim) |
| "Sayt serverning eski manziliga ulangan" | Kirish trycloudflare manzildan boshlangan, lekin Vercel'dagi `server.json` hali eski. 0-bo'lim |
| Google: "Error 400: redirect_uri_mismatch" | 1.3 dagi redirect URI `SAYT` bilan aynan bir xil emas (oxiridagi `/` ni tekshir) |
| Google: "Access blocked" / "app not verified" | 1.2 ning 5-qadami qilinmagan (Publish app), yoki gmail Test users'da yo'q |
| GitHub: "The redirect_uri is not associated with this application" | 2-bo'limdagi callback URL `SAYT` bilan bir xil emas |
| "Kirish kodi eskirgan yoki allaqachon ishlatilgan" | Sahifa yangilangan yoki orqaga qaytilgan. Tugmani qaytadan bos |
| Telefon ilovasi: "Developer console is not set up correctly" | 1.4 dagi package name yoki SHA-1 xato |
