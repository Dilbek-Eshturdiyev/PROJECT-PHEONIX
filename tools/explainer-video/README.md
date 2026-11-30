# Sayt tushuntiruvchi video (Sozlamalar bo'limida)

Phoenix saytining hamma imkoniyatini ko'rsatadigan 107 soniyalik motion-graphics video. Diktor yo'q: faqat musiqa va ovoz effektlari (whoosh, zarba, riser, bosish, yozish tovushi), har biri harakat bilan bir kadrda. Har bir kadr ham, har bir tovush ham shu papkadagi kodda yaratiladi, tashqi namuna yoki litsenziyali musiqa ishlatilmagan.

Tayyor fayllar: `frontend/assets/explainer/` (sayt Sozlamalar bo'limida ko'rsatadi).

## Fayllar

- `scene.js`: ssenariy. 12 sahna, har bir kadr vaqtning funksiyasi. Shu yerda `CUES` (ovoz effektlari qachon chalinishi) va `MUSIC` (musiqa bo'limlari va kuchi) ham yoziladi, shuning uchun ovoz har doim rasm bilan mos.
- `audio.py`: musiqa (120 BPM, Am F C G) va effektlarni numpy/scipy bilan sintez qiladi, `out/sound.wav`.
- `render.js`: Playwright bilan kadrlarni chizadi (`node render.js stills papka 5 20` tekshirish uchun alohida soniyalar).
- `sheet.sh`: bir nechta soniyani bitta rasmga yig'adi (tez ko'rib chiqish uchun).
- `build.sh`: hammasini yig'adi: 1080p 120 fps MP4 (sayt uchun), 720p 60 fps nusxa va poster.
- Chizish vositalari `../motion-video/engine.js` dan olinadi.

## Ishga tushirish

Kerak: Node.js + Playwright (Chromium), Python 3 + numpy + scipy, ffmpeg.

```bash
cd tools/explainer-video
./build.sh 4        # 4 parallel jarayon; natija out/ papkada
```

To'xtab qolsa, qayta ishga tushiring: tayyor kadrlar `fr/` da qoladi va qaytadan chizilmaydi.

## Ssenariy

1. Logotip va "Imo-ishora tilidan matnga va ovozga. Va orqaga."
2. Muammo: dunyoda 70 mln kar odam, 300 dan ortiq imo-ishora tili (WFD).
3. Kamera imo-ishorani matnga aylantiradi: so'zlar, ishonch foizi, boshqa variantni bosish, gap tuzish, ovoz.
4. Gapingiz subtitr bo'lib boradi (o'zbek, rus, ingliz nutqi).
5. Ikki kishilik video suhbat: rejim tanlash, tasodifiy suhbatdosh yoki xona kodi, suhbat oynasi.
6. 10 ta imo-ishora tili (RSL va ASL tayyor), natija o'zbek, rus, ingliz tilida.
7. Lug'at: qidirish, video, uch qadamda o'rganish.
8. Google yoki GitHub bilan kirish va uchta savol (rejim, yosh, maqsad).
9. Bepul (15 urinish) va Pro (39 000 so'm / oy, 1 000 urinish), voucher, qizil ramka va Pro belgisi.
10. Interfeys uch tilda, yorug' va qorong'i mavzu, tarix.
11. Windows, macOS, Linux va Android ilovalari.
12. Logotip va sayt manzili.

Imo-ishora qilayotgan odam videosi: Slovo to'plamidan (`frontend/assets/res/slovo-demo.mp4`, © SberDevices, CC BY-SA 4.0). Skelet qo'llar chizilmagan.
