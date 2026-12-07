# Sayt tushuntiruvchi video (Sozlamalar va bosh sahifadagi #demo)

44 soniyalik motion-graphics video, 1080p 120 fps, **ovozsiz**. Sayt bilan bir xil ko'rinish: Playfair Display + Manrope shriftlari, kobalt / krem / olov palitrasi, yangi Phoenix belgisi (olov va olti qanot). Har bir kadr vaqtning funksiyasi (`scene.js`), shuning uchun kadrlarni istalgan tartibda chizish mumkin.

Tayyor fayllar: `frontend/assets/explainer/` (sayt Sozlamalar bo'limida va bosh sahifada ko'rsatadi).

## Sahnalar

0. Kobalt parda ochiladi, belgi o'zini chizadi (0-3 s)
1. "Qo'l gapiradi. Phoenix o'qiydi." Kamera, haqiqiy imo-ishora qiluvchi (Slovo, CC BY-SA 4.0), so'z chiplari
2. Qanday ishlaydi: kamera, so'z, gap, ovoz
3. Ikki kishilik suhbat, subtitrlar ikki tomonga
4. 10 ta imo-ishora tili (RSL va ASL tayyor), natija uch tilda
5. Logo va sayt manzili

## Ovoz (SFX) qo'shish

Videoda ovoz yo'q. Har bir harakat uchun tovush joyi `SFX-CUES.md` va `out/cues.json` da (soniya, tur, nima bo'layapti). Tovush tayyor bo'lgach:

```bash
./mux-sfx.sh sound.wav        # out/phoenix-explainer-sound.mp4
```

## Qayta yig'ish

Kerak: Node.js + Playwright (Chromium), ffmpeg.

```bash
cd tools/explainer-video
./build.sh 4        # 4 parallel jarayon; natija out/ papkada
node render.js stills papka 3 12 20   # alohida soniyalarni tekshirish
./sheet.sh sheet.jpg 3 12 20 28       # kontakt varaq
```

To'xtab qolsa qayta ishga tushiring: tayyor kadrlar `fr/` da qoladi. Chizish vositalari `../motion-video/engine.js` dan olinadi. Skelet qo'llar chizilmagan.
