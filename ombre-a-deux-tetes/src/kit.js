import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SF from './surfaces.js';
export { THREE };
/* ---------- réglages du moteur : relief en mètres réels, pénombres plus douces ---------- */
const CH = THREE.ShaderChunk, rep = (k, a, b) => { if (!CH[k].includes(a)) throw new Error('shader three.js modifié : ' + k); CH[k] = CH[k].replace(a, b); };
rep('bumpmap_pars_fragment', 'normalize( dFdx( surf_pos.xyz ) )', 'dFdx( surf_pos.xyz )'); rep('bumpmap_pars_fragment', 'normalize( dFdy( surf_pos.xyz ) )', 'dFdy( surf_pos.xyz )');
{ const k = 'shadowmap_pars_fragment', a = CH[k].indexOf('shadow = (\n'), b = CH[k].indexOf(') * 0.2;', a); if (a < 0 || b < 0) throw new Error('shader three.js modifié : ' + k); CH[k] = CH[k].slice(0, a) + 'shadow = 0.; for (int j = 0; j < 14; j++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(j, 14, phi) * radius, shadowCoord.z)); shadow /= 14.;' + CH[k].slice(b + 8); }
// lumières éteintes ou derrière la surface : on saute le calcul (rendu logiciel, chaque pixel compte)
CH.lights_fragment_begin = CH.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && dot( directLight.color, vec3( 1. ) ) > 0. && dot( geometryNormal, directLight.direction ) > 0. )').replaceAll('RE_Direct( directLight,', 'if ( dot( directLight.color, vec3( 1. ) ) > 0. && dot( geometryNormal, directLight.direction ) > 0. ) RE_Direct( directLight,');
/* Les personnages ne projettent pas leur vraie ombre sur le décor (c'est l'histoire), mais ils doivent s'ombrer eux-mêmes :
   chaque lumière a une jumelle éteinte dont la carte d'ombre ne voit que les personnages (calque 1), et leurs matières lisent celle-là. */
const TWIN = CH.lights_fragment_begin.replace(/(directionalShadowMap|directionalLightShadows|vDirectionalShadowCoord|spotShadowMap|spotLightShadows|vSpotLightCoord)\[ i \]/g, '$1[ 1 ]').replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow .*?\) \? get(?:Point)?Shadow\(.*\) : 1\.0);/g, 'directLight.color *= SHTINT($1);');
if (TWIN.split('SHTINT(').length !== 4) throw new Error('shader three.js modifié : lights_fragment_begin');
export function twin(light, scene, half = 1.6) {
  const l = light.clone(false); l.intensity = 0; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.layers.set(1); light.shadow.camera.layers.set(2); light.shadow.camera.layers.enable(0);
  l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.radius = 3.5; if (l.isDirectionalLight) { const c = l.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 60; } scene.add(l, l.target);
  return { light: l, follow: (x, y, z, k = 1) => { l.position.copy(light.position); l.target.position.copy(light.target.position); if (l.isDirectionalLight) { const d = l.position.clone().sub(l.target.position).normalize(); l.target.position.set(x, y, z); l.position.set(x, y, z).addScaledVector(d, 20); const c = l.shadow.camera; c.left = c.bottom = -half * k; c.right = c.top = half * k; c.updateProjectionMatrix(); } else { l.angle = light.angle; } } };
}
export function charMat(color, rough, kind, surf, bump, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...(surf ? { ...surf, bumpScale: bump } : {}), ...o }), fuzz = { skin: .28, cloth: .75, hair: .35, hard: 0 }[kind];
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvec3 SHTINT(float k){return ${kind === 'skin' ? 'vec3(pow(k,.62),k,pow(k,1.12))' : 'vec3(k)'};}`).replace('#include <lights_fragment_begin>', TWIN)
    .replace('#include <opaque_fragment>', `{float fz=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=fz*${fuzz.toFixed(2)}*(reflectedLight.indirectDiffuse+.5*reflectedLight.directDiffuse)${kind === 'skin' ? '*vec3(1.,.62,.48)' : ''};}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'char-' + kind; return m;
}
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const back = (a, b, x) => { const k = clamp((x - a) / (b - a)) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
export const ghostMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export function mat(color, rough = .62, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, ...o }); }
export function rbox(w, h, d, r = .05, seg = 3) { return SF.boxUV(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01))); }
export function mesh(g, m, x = 0, y = 0, z = 0, p) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p && p.add(o); return o; }
export const grp = (x = 0, y = 0, z = 0, p) => { const g = new THREE.Group(); g.position.set(x, y, z); p && p.add(g); return g; };

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function noiseTex(seed, size = 256, base = 128, amp = 60, blobs = 2600, rmax = 5) {
  return canvasTex(size, size, (g) => {
    const r = rng(seed); g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, size, size);
    for (let i = 0; i < blobs; i++) { const v = base + (r() - .5) * amp * 2 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.arc(r() * size, r() * size, r() * rmax + .5, 0, 7); g.fill(); }
  }, false);
}
export function glowTex() {
  return canvasTex(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.25, 'rgba(255,255,255,.45)'); k.addColorStop(.6, 'rgba(255,255,255,.1)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });
}
let GT; export const softDot = () => GT ||= glowTex(); export function glow(color, size, op = 1, p) { GT ||= glowTex(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GT, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); p && p.add(s); return s; }
let BT; export function blob(p, w = .9, op = .45) { BT ||= glowTex(); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .75), new THREE.MeshBasicMaterial({ map: BT, color: 0x000000, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; p && p.add(m); return m; }

/* ---------- visage ---------- */
function drawFace(g, S, f, o) {
  g.clearRect(0, 0, S, S);
  const ex = S * .235, ey = S * .47, ew = S * .118, eh = S * .15;
  if (f.blush) { for (const s of [-1, 1]) { const k = g.createRadialGradient(S / 2 + s * S * .33, S * .66, 0, S / 2 + s * S * .33, S * .66, S * .13); k.addColorStop(0, `rgba(222,82,66,${.42 * f.blush})`); k.addColorStop(.5, `rgba(222,82,66,${.2 * f.blush})`); k.addColorStop(1, 'rgba(222,82,66,0)'); g.fillStyle = k; g.fillRect(0, 0, S, S); } }
  for (const s of [-1, 1]) { const k = g.createRadialGradient(S / 2 + s * ex, ey, ew * .7, S / 2 + s * ex, ey, ew * 1.75); k.addColorStop(0, 'rgba(96,38,24,.34)'); k.addColorStop(1, 'rgba(96,38,24,0)'); g.fillStyle = k; g.fillRect(0, 0, S, S); } // creux des orbites
  for (const s of [-1, 1]) {
    const cx = S / 2 + s * ex;
    if (f.smileEyes) { g.strokeStyle = '#21140f'; g.lineWidth = S * .026; g.lineCap = 'round'; g.beginPath(); g.arc(cx, ey + S * .05, ew * .85, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
    else {
      const open = 1 - f.lid; if (f.lid > .1) { const lh = ey - eh + eh * 2 * f.lid * .8, lg = g.createLinearGradient(0, ey - eh, 0, lh); lg.addColorStop(0, 'rgba(110,44,28,.42)'); lg.addColorStop(.35, 'rgba(110,44,28,.10)'); lg.addColorStop(1, 'rgba(110,44,28,.24)'); g.save(); g.beginPath(); g.ellipse(cx, ey, ew * 1.04, eh * 1.04, 0, 0, 7); g.clip(); g.fillStyle = lg; g.fillRect(cx - ew * 1.2, ey - eh * 1.1, ew * 2.4, lh - ey + eh * 1.1); g.restore(); } g.save(); g.beginPath(); g.ellipse(cx, ey, ew, eh, 0, 0, 7); g.clip();
      g.beginPath(); g.rect(cx - ew * 1.2, ey - eh + eh * 2 * f.lid * .8, ew * 2.4, eh * 2 * open + 2); g.clip();
      const wh = g.createRadialGradient(cx, ey + eh * .1, ew * .2, cx, ey, eh * 1.05); wh.addColorStop(0, '#f6f1ea'); wh.addColorStop(.7, '#e9e0d8'); wh.addColorStop(1, '#b99e94'); g.fillStyle = wh; g.fillRect(0, 0, S, S);
      const ix = cx + f.lx * ew * .5 - s * ew * .1, iy = ey + f.ly * eh * .45 + eh * .05, iw = ew * .72, ih = ew * .82;
      g.save(); g.beginPath(); g.ellipse(ix, iy, iw, ih, 0, 0, 7); g.clip();
      const k = g.createRadialGradient(ix, iy + ih * .25, 0, ix, iy, ih); k.addColorStop(0, o.iris2 || '#b8743a'); k.addColorStop(.62, o.iris2 || '#a8632e'); k.addColorStop(.86, o.iris || '#4a2513'); k.addColorStop(1, '#1a0d08'); g.fillStyle = k; g.fillRect(ix - iw, iy - ih, iw * 2, ih * 2);
      for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, n = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r0 = .4 + n * .1, r1 = .72 + n * .24; g.strokeStyle = i % 2 ? `rgba(255,214,150,${.1 + n * .22})` : `rgba(30,12,4,${.14 + n * .22})`; g.lineWidth = S * .0026; g.beginPath(); g.moveTo(ix + Math.cos(a) * iw * r0, iy + Math.sin(a) * ih * r0); g.lineTo(ix + Math.cos(a + .05) * iw * r1, iy + Math.sin(a + .05) * ih * r1); g.stroke(); }
      const ca = g.createRadialGradient(ix + iw * .25, iy + ih * .6, 0, ix + iw * .25, iy + ih * .6, iw * .8); ca.addColorStop(0, 'rgba(255,190,110,.55)'); ca.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = ca; g.fillRect(ix - iw, iy - ih, iw * 2, ih * 2); g.restore();
      g.fillStyle = '#080404'; g.beginPath(); g.arc(ix, iy, ew * .38 * (f.pupil || 1), 0, 7); g.fill();
      const top = ey - eh + eh * 2 * f.lid * .8, ls = g.createLinearGradient(0, top, 0, top + eh * .75); ls.addColorStop(0, 'rgba(46,16,12,.62)'); ls.addColorStop(.45, 'rgba(46,16,12,.2)'); ls.addColorStop(1, 'rgba(46,16,12,0)'); g.fillStyle = ls; g.fillRect(cx - ew * 1.2, top, ew * 2.4, eh); // ombre de la paupière
      g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.ellipse(ix - ew * .25, iy - ew * .3, ew * .17, ew * .21, -.3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(ix + ew * .28, iy + ew * .32, ew * .08, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = S * .003; g.beginPath(); g.ellipse(cx, ey, ew * .93, eh * .95, 0, Math.PI * .2, Math.PI * .8); g.stroke(); // liseré humide
      if (f.wet) { g.fillStyle = `rgba(190,225,255,${.75 * f.wet})`; g.beginPath(); g.ellipse(cx, ey + eh * .92, ew * .95, eh * .26, 0, 0, 7); g.fill(); }
      g.restore();
      const ly = ey - eh + eh * 2 * f.lid * .8; g.strokeStyle = '#21140f'; g.lineWidth = S * .022; g.lineCap = 'round'; g.beginPath();
      if (f.lid > .9) { g.arc(cx, ey - eh * .1, ew, Math.PI * .15, Math.PI * .85); } else { const hw = ew * Math.sqrt(Math.max(.15, 1 - Math.pow((ly - ey) / eh, 2))) + S * .004; if (f.lid < .12) g.ellipse(cx, ey, ew, eh, 0, Math.PI * 1.08, Math.PI * 1.92); else { g.moveTo(cx - hw, ly); g.lineTo(cx + hw, ly); } } g.stroke();
    }
    // sourcil: brow>0 inquiet, <0 fâché
    const by = ey - eh * 1.5 - f.browY * S * .04, a = f.brow * S * .035; g.strokeStyle = o.brow || '#2b1810'; g.lineWidth = S * .034; g.lineCap = 'round';
    g.beginPath(); g.globalAlpha = .55; g.lineWidth = S * .026; g.moveTo(cx - s * ew * .85, by - a); g.quadraticCurveTo(cx, by - S * .018, cx + s * ew * .95, by + a); g.stroke(); g.globalAlpha = 1;
    for (let i = 0; i < 170; i++) { const q = i / 169, n = Math.abs(Math.sin((i + 3) * 78.233) * 43758.5453) % 1, m = 1 - q, X = m * m * (cx - s * ew * .85) + 2 * m * q * cx + q * q * (cx + s * ew * .95), Y = m * m * (by - a) + 2 * m * q * (by - S * .018) + q * q * (by + a), th = S * (.026 - .012 * q); g.lineWidth = S * .0024; g.beginPath(); g.moveTo(X - s * S * .006, Y + (n - .3) * th + S * .004); g.lineTo(X + s * S * (.015 + n * .01), Y + (n - .42) * th - S * (.004 - .006 * q)); g.stroke(); }
    if (f.tear > 0) { const ty = ey + eh + f.tear * S * .26, tx = cx + s * S * .012; const y0 = ey + eh * .9, tr = g.createLinearGradient(0, y0, 0, ty); tr.addColorStop(0, 'rgba(255,255,255,.05)'); tr.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = 'rgba(90,24,14,.16)'; g.fillRect(tx - S * .009, y0, S * .018, ty - y0); g.fillStyle = tr; g.fillRect(tx - S * .006, y0, S * .005, ty - y0); // trace mouillée
      const dr = g.createRadialGradient(tx, ty - S * .008, S * .002, tx, ty, S * .028); dr.addColorStop(0, 'rgba(120,50,36,.25)'); dr.addColorStop(.6, 'rgba(235,225,225,.4)'); dr.addColorStop(1, 'rgba(255,255,255,.85)'); g.fillStyle = dr; g.beginPath(); g.moveTo(tx, ty - S * .042); g.bezierCurveTo(tx + S * .012, ty - S * .02, tx + S * .02, ty - S * .008, tx + S * .02, ty + S * .005); g.arc(tx, ty + S * .005, S * .02, 0, Math.PI); g.bezierCurveTo(tx - S * .02, ty - S * .008, tx - S * .012, ty - S * .02, tx, ty - S * .042); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(tx - S * .008, ty - S * .004, S * .004, S * .008, .2, 0, 7); g.fill(); }
  }
  const my = S * .79, mw = S * (.085 + .03 * Math.abs(f.mouth));
  if (f.open > .05) { g.fillStyle = '#5b1a17'; g.beginPath(); if (f.mouth > .2) { g.moveTo(S / 2 - mw, my - S * .02); g.quadraticCurveTo(S / 2, my + S * .17 * f.open, S / 2 + mw, my - S * .02); g.quadraticCurveTo(S / 2, my + S * .01, S / 2 - mw, my - S * .02); }  else g.ellipse(S / 2, my, S * .03 + S * .012 * f.open, S * .045 * f.open, 0, 0, 7); const mk = g.createLinearGradient(0, my - S * .03, 0, my + S * .09 * f.open); mk.addColorStop(0, '#2a0a0a'); mk.addColorStop(.6, '#6e211d'); mk.addColorStop(1, '#c25a50'); g.fillStyle = mk; g.fill(); g.strokeStyle = 'rgba(120,48,38,.8)'; g.lineWidth = S * .008; g.stroke(); }
  else { g.strokeStyle = '#4a1f18'; g.lineWidth = S * .022; g.lineCap = 'round'; g.beginPath(); g.moveTo(S / 2 - mw, my - f.mouth * S * .022); g.quadraticCurveTo(S / 2, my + f.mouth * S * .045, S / 2 + mw, my - f.mouth * S * .022); g.stroke(); }
  o.extra && o.extra(g, S);
}
const F0 = { lx: 0, ly: 0, lid: .08, brow: 0, browY: 0, mouth: .15, open: 0, tear: 0, wet: 0, blush: .5, pupil: 1, smileEyes: 0 };

/* ---------- personnage ---------- */
function hairGeo(kind, W, H, D) {
  const r = rng(kind === 'brother' ? 21 : 7), gs = [], curls = [];
  const add = (x, y, z, s, sy = 1) => { const g = new THREE.IcosahedronGeometry(s, 3); g.scale(1, sy, 1); curls.push([x, y, z, s]); g.rotateZ((r() - .5)); g.translate(x, y, z); gs.push(g); };
  if (kind === 'bald') return null;
  if (kind === 'bun') { const g = rbox(W * 1.06, H * .5, D * 1.06, .12); g.translate(0, H * .82, -.03); const b = new THREE.IcosahedronGeometry(.17, 3); b.translate(0, H * 1.2, -.08); const k = rbox(W * 1.06, H * .75, D * .4, .1); k.translate(0, H * .6, -D * .36); return mergeGeometries([g, b, k].map(q => SF.boxUV(q))); }
  const n = 46;
  for (let i = 0; i < n; i++) { const u = (i % 8) / 7 - .5, v = Math.floor(i / 8) / 5 - .5; add(u * W * 1.02 + (r() - .5) * .05, H * (1.0 + .04 * r()) + .03 - Math.abs(u) * .05, v * D * 1.04 + (r() - .5) * .05, .085 + r() * .035, .9 + r() * .4); }
  for (let i = 0; i < 44; i++) { const u = (i % 9) / 8 - .5, v = Math.floor(i / 9) / 4; add(u * W * 1.08, H * (.98 - v * .58), -D * .5 - .01, .09 + r() * .03); }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const v = (i % 4) / 3, w = Math.floor(i / 4) / 3; add(s * (W * .5 + .01), H * (.98 - w * .42), D * (.42 - v * .9) - w * .05, .075 + r() * .025); }
  const fr = kind === 'brother' ? 9 : 7; for (let i = 0; i < fr; i++) { const u = i / (fr - 1) - .5; add(u * W * .98, H * (kind === 'brother' ? 1.06 : .985) + (r() - .5) * .05, D * .5 - .005, .07 + r() * .025, kind === 'brother' ? 1.5 : 1.15); }
  if (kind === 'brother') for (let i = 0; i < 8; i++) add((i / 7 - .5) * W * .8, H * 1.13 + r() * .06, D * .2 - r() * .2, .1, 1.3);
  const q = rng(77), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1); // boucles accrochées à la surface des mèches
  for (const [x, y, z, s] of [...curls]) for (let i = 0; i < 4; i++) { V.set(x * 1.6 + (q() - .5), (y - H * .7) * 1.4 + (q() - .3), z * 1.6 + (q() - .5)).normalize(); const t = new THREE.TorusGeometry(s * (.30 + q() * .22), s * (.13 + q() * .06), 6, 26); t.rotateZ(q() * 6); t.applyQuaternion(Q.setFromUnitVectors(Z, V)); t.translate(x + V.x * s * .93, y + V.y * s * .93, z + V.z * s * .93); gs.push(t.toNonIndexed()); }
  return mergeGeometries(gs);
}
export function makeChar(o = {}) {
  const c = {}; const W = .62, H = .56, D = .54, bw = o.bodyW || .56, bd = o.bodyD || .36, LH = .46, TH = o.torsoH || .56;
  const KN = SF.knit(), TW = SF.twill(), skin = charMat(o.skin || 0xe0a07a, .82, 'skin', SF.skin(), .00035), top = charMat(o.top || 0x2d7f86, .95, 'cloth', o.woven ? TW : KN, o.woven ? .0012 : .0055), pants = charMat(o.pants || 0x3b3550, .95, 'cloth', TW, .0014), shoe = charMat(o.shoe || 0x5a3524, .75, 'hard', SF.leather(), .0011), hair = charMat(o.hair || 0x3a2015, .58, 'hair', SF.strands(), .009, { envMapIntensity: .45 }), cloth = c => charMat(c, .95, 'cloth', TW, .0014); if (o.hairKind === 'bun') for (const k of ['map', 'bumpMap']) { hair[k] = hair[k].clone(); hair[k].repeat.set(3, 3); hair.bumpScale = .005; }
  c.root = new THREE.Group(); c.body = grp(0, LH, 0, c.root);
  c.leg = [-1, 1].map(s => { const g = grp(s * bw * .25, 0, 0, c.body); mesh(rbox(bw * .44, LH - .08, bd * .72, .05), o.skirt ? skin : pants, 0, -(LH - .08) / 2, 0, g); mesh(rbox(bw * .48, .15, bd * .98, .06), shoe, 0, -LH + .075, .035, g); return g; });
  c.chest = grp(0, 0, 0, c.body); mesh(rbox(bw, TH, bd, .09, 4), top, 0, TH / 2 - .02, 0, c.chest);
  if (o.belly) { const b = mesh(new THREE.SphereGeometry(.3, 24, 16), top, 0, .22, .08, c.chest); b.scale.set(1.08, .85, .95); }
  if (o.skirt) { const sk = mesh(new THREE.CylinderGeometry(bw * .5, bw * .78, .4, 28), cloth(o.skirt), 0, -.1, 0, c.chest); sk.scale.z = .8; }
  if (o.hem) mesh(rbox(bw + .03, .09, bd + .03, .04), charMat(o.hem, .95, 'cloth', KN, .0055), 0, .02, 0, c.chest);
  if (o.stripes) for (let i = 0; i < 3; i++) mesh(rbox(bw + .008, .05, bd + .008, .02), cloth(o.stripes), 0, .14 + i * .12, 0, c.chest);
  if (o.buttons) for (let i = 0; i < 3; i++) { const b = mesh(new THREE.CylinderGeometry(.026, .026, .02, 16), charMat(o.buttons, .3, 'hard', null, 0, { metalness: .8 }), 0, .12 + i * .13, bd / 2 + (o.belly ? .2 - Math.abs(i - 1) * .03 : .005), c.chest); b.rotation.x = Math.PI / 2; }
  c.arm = [-1, 1].map(s => { const g = grp(s * (bw / 2 + .075), TH - .1, 0, c.chest); mesh(rbox(.17, .42, .2, .07), top, 0, -.17, 0, g); mesh(rbox(.16, .15, .17, .065), skin, 0, -.44, 0, g); g.rotation.z = s * .08; return g; });
  c.head = grp(0, TH - .02, 0, c.chest); mesh(rbox(W, H, D, .13, 5), skin, 0, H / 2, 0, c.head);
  for (const s of [-1, 1]) mesh(rbox(.07, .14, .11, .03), skin, s * (W / 2 + .015), H * .46, -.01, c.head);
  mesh(rbox(.085, .075, .08, .035), skin, 0, H * .39, D / 2 + .015, c.head);
  const hg = hairGeo(o.hairKind || 'hero', W, H, D); if (hg) mesh(hg, hair, 0, 0, 0, c.head);
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  c.facePlane = new THREE.Mesh(new THREE.PlaneGeometry(W * .93, H * .93), charMat(0xffffff, .85, 'hard', null, 0, { envMapIntensity: .6, map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); c.facePlane.position.set(0, H * .49, D / 2 + .004); c.head.add(c.facePlane);
  let key = ''; c.face = f => { const q = { ...F0, ...f }; const k = JSON.stringify(Object.values(q).map(v => Math.round(v * 50))); if (k === key) return; key = k; drawFace(cv.getContext('2d'), S, q, o); tx.needsUpdate = true; }; c.face({});
  if (o.scarf) { const sm = charMat(o.scarf, .95, 'cloth', KN, .009), st = charMat(o.scarf, .95, 'cloth', KN, .009); for (const k of ['map', 'bumpMap']) { st[k] = KN[k].clone(); st[k].repeat.set(8, 2.2); } const t = mesh(new THREE.TorusGeometry(.25, .07, 24, 72), st, 0, TH - .065, .012, c.chest); t.rotation.x = Math.PI / 2; t.scale.set(1.12, .95, 1.1); c.tail = grp(.15, TH - .09, .2, c.chest); mesh(rbox(.14, .5, .05, .024), sm, 0, -.22, .035, c.tail); for (let i = 0; i < 4; i++) mesh(rbox(.024, .07, .03, .01), sm, -.05 + i * .033, -.5, .035, c.tail); }
  o.more && o.more(c, { W, H, D, bw, bd, TH, LH, skin });
  c.root.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  c.noShadow = () => { c.root.traverse(m => { if (m.isMesh) { m.layers.set(1); m.castShadow = m !== c.facePlane && m !== c.blob; } }); return c; };
  c.blob = blob(c.root, 1, .5);
  c.reset = () => { c.body.position.set(0, LH, 0); c.body.rotation.set(0, 0, 0); c.chest.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.leg.forEach((l, i) => { l.rotation.set(0, 0, 0); l.position.x = (i ? 1 : -1) * bw * .25; }); c.arm.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * .1)); if (c.tail) c.tail.rotation.set(0, 0, 0); };
  c.walk = (ph, a = .6) => { c.leg[0].rotation.x = Math.sin(ph) * a; c.leg[1].rotation.x = -Math.sin(ph) * a; c.arm[0].rotation.x = -Math.sin(ph) * a * .8; c.arm[1].rotation.x = Math.sin(ph) * a * .8; c.body.position.y = LH + Math.abs(Math.cos(ph)) * .045 * a / .6 - .02; c.chest.rotation.z = Math.sin(ph) * .035; c.head.rotation.z = -Math.sin(ph) * .03; if (c.tail) c.tail.rotation.x = -.15 + Math.sin(ph * 2) * .12; };
  c.idle = t => { c.chest.rotation.x = Math.sin(t * 2) * .012; c.head.rotation.z = Math.sin(t * 1.1) * .02; };
  return c;
}
export function ghost(c) { const kill = []; c.root.traverse(m => { if (m.isMesh) { if (m === c.facePlane || m === c.blob) kill.push(m); else { m.material = ghostMat; m.castShadow = true; m.receiveShadow = false; } } }); kill.forEach(m => m.removeFromParent()); return c; }

/* duo grand frère + petit: p=0 « monstre à deux têtes », p=1 enfant sur les épaules */
export function makeDuo(visible) {
  const big = makeChar({ hairKind: 'brother', top: 0xb9573a, pants: 0x34405c, scarf: 0xe2702a, skin: 0xe0a07a, hem: 0x8f3f29 }), kid = makeChar({ top: 0x2d7f86, hem: 0x1f5d63, scarf: null, skin: 0xe0a07a });
  const g = new THREE.Group(); big.root.scale.setScalar(1.22); g.add(big.root, kid.root); kid.blob.visible = false;
  if (!visible) { ghost(big); ghost(kid); }
  const d = { root: g, big, kid };
  d.pose = (p, t, o = {}) => {
    big.reset(); kid.reset(); const sway = Math.sin(t * 1.3) * .03;
    big.chest.rotation.z = sway * .6 + lerp(.1, 0, p); big.head.rotation.z = lerp(.2, 0, p) + sway; const wv = Math.sin(t * 2.1) * .1;
    big.arm[0].rotation.z = lerp(-1.0 - wv, -2.62, p); big.arm[1].rotation.z = lerp(.5 + wv, 2.62, p);
    if (visible) { big.arm[0].rotation.set(-2.75, 0, -.12); big.arm[1].rotation.set(-2.75, 0, .12); }
    const hop = Math.sin(clamp(p) * Math.PI) * .14, K = .86; kid.root.scale.setScalar(K);
    kid.root.position.set(lerp(.66, 0, ss(0, .7, p)) + sway * .4, lerp(.42, 1.64 - .46 * K, ss(.1, 1, p)) + hop, lerp(-.3, -.1, p));
    kid.root.rotation.z = lerp(-.34, sway * 1.2, p);
    const sp = o.spread ?? 1; kid.arm[0].rotation.z = lerp(-.3, -lerp(.35, 1.62 + wv, sp), ss(.6, 1, p)); kid.arm[1].rotation.z = lerp(1.0 + wv, lerp(.35, 1.62 + wv, sp), ss(.6, 1, p));
    kid.leg.forEach((l, i) => { l.rotation.x = lerp(0, -.62, ss(.5, 1, p)); l.position.x = (i ? 1 : -1) * lerp(.14, .46, ss(.5, 1, p)); });
    if (o.wave) { big.arm[1].rotation.z = lerp(2.72, 2.1 + Math.sin(t * 7) * .3, o.wave); }
  };
  return d;
}
