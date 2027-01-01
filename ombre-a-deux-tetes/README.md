# L'ombre à deux têtes

Court métrage 3D vertical de 60 s (1080×1920), rendu avec HyperFrames et three.js.

    npm install && npm run build && npm run render

- `src/kit.js` : personnages, visages, et le duo des deux frères
- `src/sets.js` : décors (place, façade, chambre, plage) et silhouettes invisibles qui projettent les ombres
- `src/film.js` : les 18 plans, avec leurs temps, caméras et jeux d'acteur
- `build.py` : placement de la voix, sous-titres et titre
- `mix.py` : mixage voix, musique et bruitages (ffmpeg requis)

Voix, musique et bruitages : ElevenLabs (offre gratuite, vérifier la licence avant un usage commercial).
