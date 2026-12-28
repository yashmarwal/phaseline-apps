# Spotter OS film

62 s motion-design film (HyperFrames, 1920x1080, 30 fps) for the landing page. Scenes are drawn in HTML in `project/compositions/`; captions are in `captions.html`.
Sounds: `audio.mjs` makes a short original music bed and places effects from SFX Kit (CC0, github.com/wyzowl/sfx-kit; clone it anywhere and pass the path).

    cd project && npx hyperframes check
    npx hyperframes render --fps 30 -w 6 -o ../out/film-raw.mp4          # about 40 min on the dev PC (the encode is the slow part); use --start/--end for a part
    node audio.mjs <sfx-kit clone> out/soundtrack.wav
    ffmpeg -i out/film-raw.mp4 -i out/soundtrack.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -tune animation -movflags +faststart -c:a aac -b:a 160k -af loudnorm=I=-16:TP=-1.5:LRA=11 -shortest ../public/landing/walkthrough.mp4

Sound times follow the scenes: if a scene moves, move its sounds in `audio.mjs`. Prices and figures in the film must match the app (`src/lib/pricing.ts`).
