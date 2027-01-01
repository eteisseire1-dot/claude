// matières procédurales : relief (16 bits), couleur et rugosité, toutes raccordables
import * as THREE from 'three';
const fract = x => x - Math.floor(x), sm = k => k * k * (3 - 2 * k), cl = x => Math.min(1, Math.max(0, x)), step = (a, b, x) => sm(cl((x - a) / (b - a)));
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const wrap = (a, n) => ((a % n) + n) % n;
function noise(u, v, n, s, m = n) { const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j), h = (p, q) => hash(wrap(p, n), wrap(q, m), s); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }
function fbm(u, v, n, s, o = 5) { let r = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { r += noise(u, v, n << k, s + k) * a; t += a; a *= .5; } return r / t; }

// fn(u, v) -> [hauteur, rouge, vert, bleu, rugosité] (0..1) ; metres = taille réelle d'une tuile
function surface(size, metres, fn, { color = true, rough = true } = {}) {
  const n = size * size, H = new Uint16Array(n), C = color && new Uint8Array(n * 4), G = rough && new Uint8Array(n * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const q = fn((x + .5) / size, (y + .5) / size); H[i] = THREE.DataUtils.toHalfFloat(q[0]);
    if (C) { C[i * 4] = cl(q[1]) * 255; C[i * 4 + 1] = cl(q[2]) * 255; C[i * 4 + 2] = cl(q[3]) * 255; C[i * 4 + 3] = 255; }
    if (G) { G[i * 4 + 1] = cl(q[4]) * 255; G[i * 4 + 3] = 255; }
  }
  const tex = (d, f, t, srgb) => { const k = new THREE.DataTexture(d, size, size, f, t); k.wrapS = k.wrapT = THREE.RepeatWrapping; k.magFilter = THREE.LinearFilter; k.minFilter = THREE.LinearMipmapLinearFilter; k.generateMipmaps = true; k.anisotropy = 4; if (srgb) k.colorSpace = THREE.SRGBColorSpace; k.repeat.setScalar(1 / metres); k.needsUpdate = true; return k; };
  const o = { bumpMap: tex(H, THREE.RedFormat, THREE.HalfFloatType) };
  if (C) o.map = tex(C, THREE.RGBAFormat, THREE.UnsignedByteType, true);
  if (G) o.roughnessMap = tex(G, THREE.RGBAFormat, THREE.UnsignedByteType);
  return o;
}
const once = f => { let v; return () => v ||= f(); };
const reliefOnly = { color: false, rough: false };

export const knit = once(() => surface(512, .2, (u, v) => { // jersey : colonnes de V
  const cx = fract(u * 8), s = Math.abs(cx - .5) * 2, y = fract(v * 10 + s * .75), yarn = Math.sqrt(cl(1 - Math.pow((y - .5) * 2.05, 2))), gap = step(0, .16, s) * step(0, .12, 1 - s), f = noise(u, v, 128, 3) * .16;
  const h = yarn * gap * .84 + f, k = .62 + .38 * h; return [h, k, k, k, .9]; }, { rough: false }));
export const twill = once(() => surface(512, .12, (u, v) => { const d = fract((u + v) * 32), h = Math.sin(d * Math.PI) * .7 + noise(u, v, 128, 5) * .3, k = .8 + .2 * h - .08 * fbm(u, v, 4, 9); return [h, k, k, k, .9]; }, { rough: false }));
export const leather = once(() => surface(512, .25, (u, v) => { const a = Math.abs(fbm(u, v, 16, 4) - .5) * 2, h = cl(a * 2.2) * .7 + fbm(u, v, 48, 6, 3) * .3, k = .82 + .18 * h; return [h, k, k, k, .5 + .3 * (1 - h)]; }));
export const skin = once(() => surface(512, .3, (u, v) => { const p = fbm(u, v, 48, 7, 3), q = fbm(u, v, 5, 12, 4) - .5; return [p, .97 + q * .06, .95 - q * .07, .93 - q * .08, .5 + p * .22]; }));
export const strands = once(() => surface(512, 1, (u, v) => { // mèches bouclées, posées sur chaque boucle de cheveux
const w = v * 15 + Math.sin(u * Math.PI * 2) * .5 + fbm(u, v, 6, 21, 3) * 2.2, lock = Math.sqrt(Math.abs(Math.sin(w * Math.PI))), fine = noise(u, v, 10, 22, 200), h = lock * .75 + fine * .25, k = .55 + .5 * h; return [h, k, k, k, .6]; }, { rough: false }));
export const plaster = once(() => surface(1024, 1.6, (u, v) => { // enduit taloché
  const a = fbm(u + .03 * fbm(u, v, 6, 30), v, 7, 31, 6), g = fbm(u, v, 90, 34, 3), pit = step(.74, .86, fbm(u, v, 30, 40, 3)); return [a * .6 + fbm(u, v, 26, 44, 4) * .22 + g * .18 - pit * .05, 0, 0, 0, 0]; }, reliefOnly));
export const stains = once(() => surface(1024, 6.5, (u, v) => { // patine à grande échelle
  const a = fbm(u, v, 4, 51, 7), b = fbm(u, v, 22, 57, 5), drip = fbm(u, v, 40, 60, 3) * fbm(u, v, 3, 61, 3), k = .86 + .18 * a - .05 * step(.52, .75, b) + .05 * drip; return [0, k, k * (.99 - .02 * (1 - a)), k * (.98 - .04 * (1 - a)), 0]; }, { rough: false }));
export const cobble = once(() => surface(1024, 1.9, (u, v) => {
  const N = 8, wx = (fbm(u, v, 12, 70, 3) - .5) * .42, wy = (fbm(u, v, 12, 74, 3) - .5) * .42, y = v * N + wy, r = Math.floor(y), x = u * N + wx + (wrap(r, 2)) * .5, c = Math.floor(x), id = hash(wrap(c, N), wrap(r, N), 9), id2 = hash(wrap(c, N), wrap(r, N), 10);
  const dx = Math.abs(x - c - .5) * 2, dy = Math.abs(y - r - .5) * 2, d = Math.pow(Math.pow(dx, 3) + Math.pow(dy, 3), 1 / 3), dome = Math.sqrt(cl(1 - Math.pow(d / .93, 5))), gr = fbm(u, v, 64, 80, 4), big = fbm(u, v, 14, 84, 4);
  const inside = step(.0, .35, dome), h = dome * (.72 + id * .16) + inside * (big * .2 + gr * .1) + (1 - inside) * gr * .12, k = inside * (.50 + id * .28 + (gr - .5) * .34 + (big - .5) * .24) + (1 - inside) * (.20 + gr * .12), warm = (id2 - .5) * .09;
  return [h, k * (1 + warm), k * .965, k * (.9 - warm), inside ? .48 + gr * .4 : .95]; }));
export const wood = once(() => surface(1024, 2, (u, v) => { // 8 lames, fil dans le sens v
  const b = Math.floor(u * 8), f = fract(u * 8), id = hash(b, 1, 90), vv = fract(v + id), warp = fbm(u, vv, 3, 91 + b, 3) * .5, ring = fract((f * 2.2 + warp * 3.2 + id * 4)), grain = noise(u, vv, 256, 95, 8) * .6 + noise(u, vv, 512, 97, 32) * .4, seam = step(0, .025, f) * step(0, .025, 1 - f), joint = step(0, .003, Math.abs(vv - .5)), g = seam * joint;
  const k = (.52 + id * .30 - .20 * step(.55, .98, ring) - .22 * (1 - grain) * .7) * (.25 + .75 * g); return [g * .7 + grain * .2 + .1 * (1 - ring), k * 1.12, k * .98, k * .86, .42 + .35 * grain + .2 * (1 - g)]; }));
export const grain = once(() => surface(512, .6, (u, v) => { const g = noise(u, v, 8, 101, 200) * .55 + noise(u, v, 4, 103, 60) * .45, k = .80 + .2 * g; return [g, k, k, k, .5 + .3 * (1 - g)]; }));
export const sand = once(() => surface(1024, 1.4, (u, v) => { const r = Math.sin((v * 9 + fbm(u, v, 4, 110, 3) * 2.6) * Math.PI * 2) * .5 + .5, g = noise(u, v, 400, 112), h = r * .5 + fbm(u, v, 10, 114, 4) * .3 + g * .2, k = .78 + .16 * h + (g - .5) * .2; return [h, k, k * .985, k * .96, .95]; }, { rough: false }));
export const ripples = once(() => surface(512, 5, (u, v) => [fbm(u, v, 7, 120, 5), 0, 0, 0, 0], reliefOnly));
export const moonMap = once(() => surface(512, 1, (u, v) => { const a = fbm(u, v, 5, 130, 6), k = .66 + .34 * step(.36, .58, a) - .1 * (fbm(u, v, 30, 137, 3) - .5); return [0, k, k * .97, k * .92, 0]; }, { rough: false }));

// projection cubique : les UV deviennent des mètres, donc un grain de même taille partout
export function boxUV(g) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z); for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); uv[j * 2] = x > y && x > z ? Z : X; uv[j * 2 + 1] = y >= x && y >= z ? Z : Y; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
