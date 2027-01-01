# L'ombre à deux têtes

Court métrage 3D vertical de 60 s (1440×2560), rendu avec HyperFrames et three.js.

    npm install && npm run build && npm run render

- `src/kit.js` : personnages, visages, et le duo des deux frères
- `src/sets.js` : décors (place, façade, chambre, plage) et silhouettes invisibles qui projettent les ombres
- `src/surfaces.js` : matières procédurales (laine, peau, cheveux, enduit, pavés, bois, sable)
- `src/post.js` : rendu « caméra » (occlusion ambiante, halos, rayons, profondeur de champ, étalonnage) et lumière d'environnement
- `src/film.js` : les 18 plans, avec leurs temps, caméras et jeux d'acteur
- `build.py` : placement de la voix, sous-titres et titre
- `mix.py` : mixage voix, musique et bruitages (ffmpeg requis)

Sans carte graphique, le rendu prend plus d'une heure. `capture.cjs` va plus vite et reprend où il s'est arrêté (Playwright et ffmpeg requis) :

    node capture.cjs segments 2
    for f in segments/seg????.mp4; do echo "file '$f'"; done > liste.txt
    ffmpeg -f concat -i liste.txt -i dist/assets/mix.wav -c:v libx264 -preset slow -crf 18 -maxrate 11M -bufsize 22M -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart ombre-a-deux-tetes.mp4

Voix, musique et bruitages : ElevenLabs (offre gratuite, vérifier la licence avant un usage commercial).
