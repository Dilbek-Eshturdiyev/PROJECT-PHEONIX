# Sayt tushuntiruvchi video (Sozlamalar bo'limida)

8,7 soniyalik tez motion-graphics video, 1080p 120 fps, ovozi bilan. Har bir kesish va yozuv zarbasi `sfx/sfx.wav` dagi ovoz zarbalariga mos (0.34, 1.10, 1.30 ... 7.21 soniya). Logotip yo'q. Uslub: Unbounded + Playfair kursiv, uch rang (kobalt, olov, limon) teng ishlatiladi; har bir harf o'z zarbasida kinetik tushadi, RGB-split, 6 kadrli motion blur, bars / iris / slice o'tishlari. Elementlar 80% masshtabda, atrofida bo'sh joy bor.

Tayyor fayllar: `frontend/assets/explainer/` (sayt Sozlamalar bo'limida ko'rsatadi).

## Sahnalar

1. QO'L (0-1.1 s), 2. GAPIRADI + so'z stikerlari, 3. KAMERA KO'RADI (haqiqiy imo-ishora qiluvchi, Slovo, CC BY-SA 4.0), 4. Ikki kishi, bitta suhbat, 5. o'nta til to'lib keladi (riser), 6. 10, 7. SINAB KO'R va sayt manzili.

## Qayta yig'ish

Kerak: Node.js + Playwright (Chromium), ffmpeg.

```bash
cd tools/explainer-video
./build.sh 4        # 4 parallel jarayon; natija out/ papkada
node render.js stills papka 1.7 3 6   # alohida soniyalarni tekshirish
```

Boshqa ovoz uchun `sfx/sfx.wav` ni almashtiring va `scene.js` dagi `HITS` / `CUTS` ro'yxatini yangi zarba vaqtlariga moslang. Chizish vositalari `../motion-video/engine.js` dan olinadi.
