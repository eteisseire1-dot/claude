// rendu « caméra » : occlusion ambiante, halos, rayons, profondeur de champ, étalonnage
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = `uniform sampler2D tD;uniform vec2 nf,pj,px;
float vz(vec2 p){float d=texture2D(tD,p).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
vec3 vp(vec2 p){p=(floor(p/px+.01)+.5)*px;float z=vz(p);return vec3((p*2.-1.)*pj*z,-z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
export function makePost(R, W, H) {
  const rt = (w, h, type = THREE.HalfFloatType, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType), scene = rt(W, H, THREE.HalfFloatType, { depthBuffer: true, samples: 4, depthTexture: dt });
  const w2 = W / 2, h2 = H / 2, ao = [rt(w2, h2, THREE.UnsignedByteType), rt(w2, h2, THREE.UnsignedByteType)], dof = rt(w2, h2), mips = [1, 2, 3, 4, 5, 6].map(i => rt(W >> i, H >> i)), ups = mips.slice(0, -1).map((m, i) => rt(W >> i + 1, H >> i + 1));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, toneMapped: false });
  const go = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, qc); };
  const nf = new THREE.Vector2(), pj = new THREE.Vector2(), px = new THREE.Vector2(1 / W, 1 / H), base = { tD: dt, nf, pj, px };

  const aoM = pass(DEPTH + `uniform float rad;
  void main(){vec3 p=vp(v);if(-p.z>60.){gl_FragColor=vec4(1.);return;}
    vec3 r=vp(v+vec2(px.x,0.))-p,l=p-vp(v-vec2(px.x,0.)),u=vp(v+vec2(0.,px.y))-p,d=p-vp(v-vec2(0.,px.y));
    vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
    float a=ign(gl_FragCoord.xy)*6.2832,o=0.,o2=0.;
    for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,t=float(i)*2.39996+a;vec2 dir=vec2(cos(t),sin(t));
      vec2 s=dir*k*rad/(-p.z)/pj*.5;vec3 q=vp(v+s)-p;float e=length(q)+1e-4,c=max(0.,dot(n,q)/e-.06);o+=c*smoothstep(1.,.3,e/rad);
      vec2 s2=s*.22;vec3 q2=vp(v+s2)-p;float e2=length(q2)+1e-4;o2+=max(0.,dot(n,q2)/e2-.1)*smoothstep(1.,.3,e2/(rad*.24));}
    gl_FragColor=vec4(clamp(1.-o/14.*2.3,0.,1.)*clamp(1.-o2/14.*1.5,0.,1.),0.,0.,1.);}`, { ...base, rad: .42 });
  const blurM = pass(DEPTH + `uniform sampler2D tA;uniform vec2 dir;void main(){float z=vz(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 q=v+dir*float(i);float k=exp(-float(i*i)*.16)*max(0.,1.-abs(vz(q)-z)*12./(1.+z*.25));s+=texture2D(tA,q).x*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4));}`, { ...base, tA: null, dir: new THREE.Vector2() });
  const downM = pass(`uniform sampler2D tA;uniform vec2 tx;uniform float first;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 c=min(texture2D(tA,v+o*tx).rgb,vec3(24.));if(first>.5)c/=1.+max(c.r,max(c.g,c.b))*.25;s+=c;}gl_FragColor=vec4(s*.25,1.);}`, { tA: null, tx: new THREE.Vector2(), first: 0 });
  const upM = pass(`uniform sampler2D tA,tB;uniform vec2 tx;void main(){vec3 s=texture2D(tB,v).rgb*4.;s+=(texture2D(tB,v+vec2(tx.x,0.)).rgb+texture2D(tB,v-vec2(tx.x,0.)).rgb+texture2D(tB,v+vec2(0.,tx.y)).rgb+texture2D(tB,v-vec2(0.,tx.y)).rgb)*2.;s+=texture2D(tB,v+tx).rgb+texture2D(tB,v-tx).rgb+texture2D(tB,v+vec2(tx.x,-tx.y)).rgb+texture2D(tB,v+vec2(-tx.x,tx.y)).rgb;gl_FragColor=vec4(mix(texture2D(tA,v).rgb,s/16.,.62),1.);}`, { tA: null, tB: null, tx: new THREE.Vector2() });
  const COC = `uniform float zf,ap;float coc(float z){return clamp(ap*abs(z-zf)/z,0.,.011);}`;
  const dofM = pass(DEPTH + COC + `uniform sampler2D tA;uniform float asp;void main(){float z=vz(v),c=coc(z),a=ign(gl_FragCoord.xy)*6.2832;vec3 s=texture2D(tA,v).rgb;float w=1.;
    for(int i=0;i<22;i++){float k=sqrt((float(i)+.5)/22.)*.011,t=float(i)*2.39996+a;vec2 q=v+vec2(cos(t),sin(t)*asp)*k;float zq=vz(q),cq=coc(zq);if(zq>z)cq=min(cq,c);float m=smoothstep(k-.0012,k+.0012,cq);vec3 h=min(texture2D(tA,q).rgb,vec3(12.));s+=h*m;w+=m;}gl_FragColor=vec4(s/w,1.);}`, { ...base, tA: null, zf: 5, ap: 0, asp: W / H });
  const outM = pass(DEPTH + COC + `uniform sampler2D tA,tAO,tB,tDof;uniform vec2 sun;uniform vec3 shT,hiT;uniform float expo,bloom,rays,aoK,con,sat,time,px1;
  vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*(c/.6);c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
  void main(){vec3 c=texture2D(tA,v).rgb;
    vec3 nb=texture2D(tA,v+vec2(px.x,0.)).rgb+texture2D(tA,v-vec2(px.x,0.)).rgb+texture2D(tA,v+vec2(0.,px.y)).rgb+texture2D(tA,v-vec2(0.,px.y)).rgb;
    vec3 sh=(c-nb*.25)/(1.+max(c.r,max(c.g,c.b)));c=max(c*.0,c+clamp(sh,-.12,.12)*.55);
    float z0=vz(v);
    if(ap>0.){float k=smoothstep(.0009,.0026,.25*(coc(vz(v+px))+coc(vz(v-px))+coc(vz(v+vec2(px.x,-px.y)))+coc(vz(v+vec2(-px.x,px.y)))));if(k>0.){vec2 e=px*1.5;c=mix(c,.25*(texture2D(tDof,v+e).rgb+texture2D(tDof,v-e).rgb+texture2D(tDof,v+vec2(e.x,-e.y)).rgb+texture2D(tDof,v+vec2(-e.x,e.y)).rgb),k);}}
    float o=0.,ow=1e-4;for(int i=0;i<4;i++){vec2 q=v+vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px;float k=1./(.002+abs(vz(q)-z0)/z0);o+=texture2D(tAO,q).x*k;ow+=k;}o=mix(1.,o/ow,aoK*smoothstep(40.,16.,z0));float y0=dot(c,vec3(.2126,.7152,.0722));o=mix(o,1.,smoothstep(1.2,4.,y0));c*=pow(vec3(o),vec3(.88,1.,1.06));
    vec3 b=texture2D(tB,v).rgb;c=mix(c,b,bloom);
    if(rays>0.){vec3 g=vec3(0.);vec2 st=(sun-v)/20.*.8,q=v+st*ign(gl_FragCoord.xy);float w=1.;for(int i=0;i<20;i++){vec3 s=texture2D(tB,q).rgb;g+=max(s-.9,vec3(0.))*w;w*=.94;q+=st;}c+=min(g/20.,vec3(2.))*rays;}
    vec2 vg=(v-vec2(.5,.52))*vec2(1.05,1.18);c*=mix(1.,.55,smoothstep(.16,.62,dot(vg,vg)*1.25)); // vignettage optique
    c=aces(c*expo);c=pow(c,vec3(1./2.2));
    vec3 s=c*c*(3.-2.*c);c=mix(c,s,con);float y=dot(c,vec3(.299,.587,.114));c=mix(vec3(y),c,sat);c*=mix(shT,hiT,smoothstep(0.,.75,y));
    vec2 gp=floor(gl_FragCoord.xy/px1);float g=fract(sin(dot(gp+fract(time*7.13)*311.,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gp+fract(time*3.7)*173.,vec2(39.346,11.135)))*24634.6345)-1.;c+=g*.017*(1.-.6*y);
    gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { ...base, tA: scene.texture, tAO: ao[0].texture, tB: ups[0].texture, tDof: dof.texture, zf: 5, ap: 0, sun: new THREE.Vector2(.5, .5), shT: new THREE.Color(1, 1, 1), hiT: new THREE.Color(1, 1, 1), expo: 1, bloom: .06, rays: 0, aoK: 1, con: .4, sat: 1.05, time: 0, px1: W / 1080 });
  const P = new THREE.Vector3();
  return (s, cam, t, o) => {
    R.setRenderTarget(scene); R.render(s, cam);
    nf.set(cam.near, cam.far); pj.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]);
    aoM.uniforms.rad.value = o.rad ?? .42; go(aoM, ao[0]); blurM.uniforms.tA.value = ao[0].texture; blurM.uniforms.dir.value.set(2 / W, 0); go(blurM, ao[1]); blurM.uniforms.tA.value = ao[1].texture; blurM.uniforms.dir.value.set(0, 2 / H); go(blurM, ao[0]);
    mips.forEach((m, i) => { const src = i ? mips[i - 1] : scene; downM.uniforms.tA.value = src.texture; downM.uniforms.tx.value.set(.5 / src.width, .5 / src.height); downM.uniforms.first.value = i ? 0 : 1; go(downM, m); });
    for (let i = ups.length - 1; i >= 0; i--) { const lo = i === ups.length - 1 ? mips[i + 1] : ups[i + 1]; upM.uniforms.tA.value = mips[i].texture; upM.uniforms.tB.value = lo.texture; upM.uniforms.tx.value.set(1 / lo.width, 1 / lo.height); go(upM, ups[i]); }
    for (const m of [dofM, outM]) { m.uniforms.zf.value = o.zf ?? 5; m.uniforms.ap.value = o.ap ?? 0; } dofM.uniforms.tA.value = scene.texture; if (o.ap > 0) go(dofM, dof);
    const u = outM.uniforms; u.expo.value = o.expo ?? 1; u.bloom.value = o.bloom ?? .06; u.aoK.value = o.ao ?? 1; u.con.value = o.con ?? .4; u.sat.value = o.sat ?? 1.05; u.time.value = t; u.shT.value.setRGB(...(o.shT || [.98, .99, 1.03])); u.hiT.value.setRGB(...(o.hiT || [1.01, 1, .98]));
    u.rays.value = 0; if (o.sun) { P.copy(o.sun).project(cam); u.sun.value.set(P.x * .5 + .5, P.y * .5 + .5); u.rays.value = o.rays ?? .5; }
    go(outM, null);
  };
}

// éclairage d'environnement : petit ciel peint -> reflets et lumière indirecte
export function makeEnv(R, { top, mid, low, ground, lights = [] }) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) }, d: { value: new THREE.Color(ground) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c,d;void main(){float h=normalize(p).y;vec3 k=h<0.?mix(c,d,smoothstep(0.,-.25,h)):h<.25?mix(c,b,h/.25):mix(b,a,(h-.25)/.75);gl_FragColor=vec4(k,1.);}' });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), m));
  for (const [x, y, z, r, col, k] of lights) { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) })); q.position.set(x, y, z); s.add(q); }
  const g = new THREE.PMREMGenerator(R), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}
