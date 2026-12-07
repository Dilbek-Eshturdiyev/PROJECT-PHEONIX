# Phoenix video (8,7 s)

Canvas-2D, deterministik: `scene.js` har kadrni `t` vaqtidan chizadi, `render.js` (Playwright) kadrlarni saqlaydi, `build.sh` ffmpeg bilan 1080p120 mp4 yig'adi va `sfx/sfx.wav` ovozini qo'shadi.

    export NODE_PATH=$(npm root -g)
    ./build.sh 4        # 4 ta parallel worker
    node render.js stills /tmp/st 0.6 2.6 5.6   # alohida kadrlarni ko'rish

Natija `out/` papkasida (git'da yo'q). Shrift: Onest (`frontend/fonts`). Ranglar: oq + qizil.
