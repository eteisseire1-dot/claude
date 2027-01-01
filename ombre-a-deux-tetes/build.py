# segments de voix : (entrée, sortie dans l'audio brut, début dans le film)
import json
SEG=[(0.05, 3.7, 0.3), (3.84, 5.75, 4.05), (5.86, 8.62, 6.2), (8.72, 11.34, 9.13), (12.06, 16.1, 12.46), (16.26, 21.0, 16.93), (21.27, 25.6, 22.04), (25.74, 31.3, 26.62), (31.43, 34.1, 32.64), (34.54, 37.3, 35.66), (37.61, 39.2, 38.68), (39.32, 41.2, 40.52), (41.26, 44.9, 42.76), (45.34, 46.6, 46.82), (46.66, 48.1, 48.24), (48.47, 53.5, 49.97), (53.48, 54.96, 55.46)]
# sous-titres : (texte, début, fin dans l'audio brut)
CAP=[("Dans ce monde,",.16,1.0),("ton ombre montre",1.2,2.08),("ce que tu caches",2.12,3.6),("Le boulanger",3.9,4.4),("cache un loup",4.48,5.7),("La maîtresse,",5.9,6.68),("une petite fille<br>qui danse",6.8,8.6),("Et la mienne…",8.78,9.95),("elle a deux têtes",10.03,11.34),("Alors les gens",12.16,12.74),("ferment leurs volets",12.8,14.1),("On m’appelle",14.21,14.66),("le monstre",14.72,16.1),("Moi, j’ai trouvé un truc",16.32,18.15),("La nuit…",18.32,19.06),("personne n’a d’ombre",19.12,21.0),("J’ai vécu comme ça<br>longtemps",21.36,23.0),("Sans lumière",23.04,24.04),("Sans personne",24.08,25.6),("Et puis un soir,",25.83,26.72),("c’était l’anniversaire<br>de mon frère",26.76,28.42),("Alors j’ai allumé<br>une bougie",28.48,30.02),("Une seule",30.08,31.3),("Et mon ombre…",31.51,32.48),("je l’ai regardée<br>en face",32.52,34.1),("La deuxième tête…",34.71,36.0),("je la connaissais",36.04,37.3),("C’était pas un monstre",37.75,39.2),("C’était mon frère",39.42,41.2),("Avant, il me portait",41.43,42.42),("sur ses épaules",42.48,43.4),("Pour que je voie la mer",43.44,44.9),("Il est parti",45.43,46.6),("Mais pas son ombre",46.85,48.1),("Maintenant, je marche<br>en plein soleil",48.56,50.66),("Et quand on me demande",50.68,51.42),("pourquoi mon ombre<br>est si grande…",51.48,53.5),("je dis qu’il me porte encore",53.66,54.96)]
def film(x):
    for a,b,s in SEG:
        if a-.02<=x<=b+.02: return round(s+x-a,3)
    raise ValueError(x)
caps=[(t,film(a),film(b)) for t,a,b in CAP]
for (x,a,b),(y,c,e) in zip(caps,caps[1:]): assert a<b<=c+.001,(x,b,c)
assert caps[-1][2]<57.3
if __name__=="__main__":
    divs="\n".join(f'      <div class="cap" id="c{i}"><span>{t}</span></div>' for i,(t,_,_) in enumerate(caps))
    html=f'''<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>L'ombre à deux têtes</title>
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="assets/gsap.min.js"></script>
    <script src="scene.bundle.js"></script>
    <style>
      @font-face {{ font-family: "Baloo 2"; font-weight: 700; src: url(assets/baloo-2-latin-700-normal.woff2) format("woff2"); font-display: block; }}
      @font-face {{ font-family: "Baloo 2"; font-weight: 800; src: url(assets/baloo-2-latin-800-normal.woff2) format("woff2"); font-display: block; }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: #05060d; }}
      #root {{ position: relative; width: 1080px; height: 1920px; overflow: hidden; font-family: "Baloo 2", sans-serif; }}
      #gl, .full {{ position: absolute; inset: 0; width: 1080px; height: 1920px; }}
      #vig {{ background: radial-gradient(ellipse 95% 85% at 50% 48%, rgba(8,4,14,0) 35%, rgba(8,4,14,.05) 55%, rgba(8,4,14,.16) 75%, rgba(8,4,14,.34) 100%); }}
      #flash {{ background: #ffe2b0; opacity: 0; }} #black {{ background: #05060d; opacity: 0; }}
      .cap {{ position: absolute; left: 90px; width: 900px; top: 1265px; height: 200px; display: flex; align-items: center; justify-content: center; text-align: center; visibility: hidden; opacity: 0; }}
      .cap span {{ font-weight: 700; font-size: 74px; line-height: 1.04; color: #fffdf6; -webkit-text-stroke: 12px rgba(24,14,20,.9); paint-order: stroke fill; text-shadow: 0 6px 18px rgba(0,0,0,.45); }}
      #title {{ position: absolute; left: 60px; width: 960px; top: 525px; text-align: center; font-weight: 800; color: #4a2c22; line-height: .92; visibility: hidden; }}
      #title .a {{ font-size: 92px; display: block; }} #title .b {{ font-size: 138px; display: block; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="60" data-width="1080" data-height="1920">
      <canvas id="gl" width="1080" height="1920"></canvas>
      <div class="full" id="vig"></div>
      <div class="full" id="flash"></div>
      <div class="full" id="black"></div>
      <div id="caps" class="clip" data-track-kind="captions" data-start="0" data-duration="60" data-track-index="2">
{divs}
      </div>
      <div id="title"><span class="a">L’ombre</span><span class="b">à deux têtes</span></div>
      <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="60" data-track-index="5" data-volume="1"></audio>
    </div>
    <script>
      const film = createFilm(document.getElementById("gl"), 1080, 1920);
      window.addEventListener("hf-seek", (e) => film.render(e.detail.time));
      film.render(0);
      const tl = gsap.timeline({{ paused: true }});
      const caps = {json.dumps([[a,b] for _,a,b in caps])};
      caps.forEach(([a, b], i) => {{
        const el = "#c" + i;
        tl.set(el, {{ visibility: "visible", opacity: 1 }}, a);
        tl.fromTo(el + " span", {{ scale: 0.86, y: 14 }}, {{ scale: 1, y: 0, duration: 0.2, ease: "back.out(2)" }}, a);
        tl.set(el, {{ opacity: 0, visibility: "hidden" }}, b);
      }});
      tl.fromTo("#black", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.18, ease: "power1.in" }}, 16.67).to("#black", {{ opacity: 0, duration: 0.3 }}, 16.85);
      tl.to("#black", {{ opacity: 1, duration: 0.2 }}, 26.4).to("#black", {{ opacity: 0, duration: 0.35 }}, 26.6);
      tl.to("#flash", {{ opacity: 1, duration: 0.25, ease: "power2.in" }}, 42.55).to("#flash", {{ opacity: 0, duration: 0.6, ease: "power1.out" }}, 42.8);
      tl.to("#flash", {{ opacity: 1, duration: 0.15, ease: "power2.in" }}, 49.75).to("#flash", {{ opacity: 0, duration: 0.4, ease: "power1.out" }}, 49.9);
      tl.set("#title", {{ visibility: "visible" }}, 57.3);
      tl.fromTo("#title .a", {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }}, 57.3);
      tl.fromTo("#title .b", {{ opacity: 0, y: 50 }}, {{ opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }}, 57.5);
      tl.set({{}}, {{}}, 60);
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
'''
    open('index.html','w').write(html)
