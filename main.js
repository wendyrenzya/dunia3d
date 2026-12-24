// Dunia 3D di browser | Three.js tanpa proses build.
import * as THREE from "./lib/three.module.min.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { loadTokoh } from "./game/tokoh.mjs";
import { MW, MH, M, LAMP, BENDA_DUNIA, tileAt, bisaDilalui } from "./game/peta.mjs";
import { createDunia } from "./game/dunia.mjs";
import { createTanah } from "./game/tanah.mjs";
import { createTumbuhan } from "./game/tumbuhan.mjs";
import { tataTanaman } from "./game/tata.mjs";
import { pasangSiluet, tebalGaris } from "./game/siluet.mjs";

const SPEED = 4;                                   // tile per detik
const hash = (x, y, s = 0) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ================================================================ dunia 3D
const glCanvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#2c2240");
scene.fog = new THREE.Fog("#6d4a68", 40, 84);

const PITCH = THREE.MathUtils.degToRad(42), DIST = 31;
const camera = new THREE.PerspectiveCamera(30, 9 / 16, 1, 260);

const smoothTex = (cv, repeat) => {                // tekstur halus dengan mipmap dan anisotropi
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
};

// Saat karakter berhenti di balik pohon atau bangunan, penghalangnya perlahan dilubangi di sekitar badannya. Saat berjalan yang tampil siluetnya (game/siluet.mjs). uTembus: titik layar, jarak, jari-jari.
const uTembus = { value: new THREE.Vector4(0, 0, -1, 1) }, tembusan = { diam: 0, buka: 0 };
function tembus(s) {
  s.uniforms.uTembus = uTembus;
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 uTembus;").replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
    float jT = distance(gl_FragCoord.xy, uTembus.xy) / uTembus.w;
    if (1.0 / gl_FragCoord.w < uTembus.z && jT < 0.62 + 0.38 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;`);
}
const dunia = createDunia({ scene, tembus });

// cahaya senja: matahari rendah dari kiri, langit ungu, pantulan tanah hangat
const sun = new THREE.DirectionalLight("#ffbe80", 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
function luasBayangan(x, y) { Object.assign(sun.shadow.camera, { left: -x, right: x, top: y, bottom: -y, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix(); }
luasBayangan(18, 22);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight("#a596e0", "#6e5238", 1.7));

// tekstur dunia di assets: gen (rumput, kolam, kebun), tanah, dan tanaman. Semua dimuat bersamaan dan ditunggu sebelum permainan mulai.
const texLoader = new THREE.TextureLoader(), dummy = new THREE.Object3D();
async function genTex(jalur) {
  const t = await texLoader.loadAsync(`./assets/${jalur}.webp`);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  return t;
}
// tanah jauh dan langit senja dengan gunung: pelengkap tepi peta
const tanahJauh = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshLambertMaterial({ color: "#3d5a34" }));
tanahJauh.rotation.x = -Math.PI / 2; tanahJauh.position.set(MW / 2, -0.06, MH / 2); scene.add(tanahJauh);
const langit = (() => {
  const W = 2048, H = 512, cv = mk(W, H), c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, H);
  for (const [p, w] of [[0, "#1d1838"], [0.35, "#47306a"], [0.62, "#a4577a"], [0.8, "#ee9465"], [0.93, "#f6b878"], [1, "#6d4a68"]]) g.addColorStop(p, w);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,245,230,${0.2 + (hash(i, 1, 61) % 70) / 100})`; const u = 1 + (hash(i, 2, 61) % 3) / 2; c.fillRect(hash(i, 3, 61) % W, hash(i, 4, 61) % 210, u, u); }
  for (let i = 0; i < 46; i++) {                     // awan tipis memanjang, tersinar dari bawah
    const x = hash(i, 5, 61) % W, y = 190 + hash(i, 6, 61) % 200, w = 90 + hash(i, 7, 61) % 220, a = c.createRadialGradient(0, 0, 0, 0, 0, w);
    a.addColorStop(0, i % 3 ? "rgba(255,170,130,0.32)" : "rgba(120,70,120,0.4)"); a.addColorStop(1, "rgba(255,170,130,0)");
    for (const ox of [-W, 0, W]) { c.save(); c.translate(x + ox, y); c.scale(1, 0.1); c.fillStyle = a; c.fillRect(-w, -w, w * 2, w * 2); c.restore(); }
  }
  // gunung: kerucut landai seperti Klabat, lalu punggung bukit di depannya
  const puncak = (x, y, l, warna) => { c.fillStyle = warna; c.beginPath(); c.moveTo(x - l, H); for (let k = -20; k <= 20; k++) { const u = k / 20; c.lineTo(x + u * l, H - 40 - (H - 40 - y) * Math.exp(-Math.abs(u) * 2.6) + (hash(k + 30, x, 62) % 5)); } c.lineTo(x + l, H); c.fill(); };
  for (const x of [470, 1490]) { puncak(x + 230, 372, 330, "#8d5574"); puncak(x, 318, 460, "#774a72"); }
  c.fillStyle = "#5f4268"; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) { const t = x / W * Math.PI * 2; c.lineTo(x, H - 52 - 16 * Math.sin(t * 5) - 9 * Math.sin(t * 13 + 1)); } c.lineTo(W, H); c.fill();
  const t = smoothTex(cv); t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(120, 120, 84, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; m.frustumCulled = false; m.position.y = 35; scene.add(m);
  return m;
})();
// gambar datar di tanah (kolam, kebun): w x d tile, berpusat di (x, z)
async function decal(name, x, z, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: await genTex("gen/" + name), alphaTest: 0.05, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); m.receiveShadow = true; m.renderOrder = 2;
  scene.add(m);
}
// lampu jalan: model Quaternius (CC0, models/world). Tiap potongan model jadi satu InstancedMesh agar banyak salinan tetap ringan.
const gltfLoader = new GLTFLoader();
// palette: nama bahan -> warna, diawali "*" berarti menyala. groups: [[daftar [x, z, skala, putaran], beri bayangan], ...]
async function scatter(file, height, palette, groups) {
  const src = (await gltfLoader.loadAsync(`./models/world/${file}.glb`)).scene;
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), k = height / (box.max.y - box.min.y);
  const base = new THREE.Matrix4().makeScale(k, k, k)
    .multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
  src.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld));
    const col = palette[o.material.name] || "#888888", glow = col[0] === "*", c = glow ? col.slice(1) : col;
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...(glow ? { emissive: c, emissiveIntensity: 2.2 } : {}) });
    for (const [list, shadow] of groups) {
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach(([x, z, s = 1, r = 0], i) => {
        dummy.position.set(x, 0, z); dummy.rotation.set(0, r, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.castShadow = shadow; inst.receiveShadow = true;
      scene.add(inst);
    }
  });
}
const LAMPU = []; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tileAt(x, y) === LAMP) LAMPU.push([x + 0.5, y + 0.55, 1, 0]);
// uArena: x, z, jari-jari, aktif. 
const uTumbuh = { uWaktu: { value: 0 }, uArena: { value: new THREE.Vector4(0, 0, 0, 0) }, uKamera: { value: new THREE.Vector2() } };

// semua aset dunia dimuat bersamaan; ditunggu bersama model karakter sebelum permainan mulai.
// Kebun (tile 3..6, 10..11) dan kolam (tile 13..17, 24..27) berupa gambar datar di tanah.
const muatTanah = async () => {
  const nama = ["aspal", "bata", "pasir", "tanah", "tempelan"], [rumput, ...t] = await Promise.all(["gen/grass", ...nama.map((n) => "tanah/" + n)].map(genTex));
  createTanah({ scene, hash, tekstur: { rumput, ...Object.fromEntries(nama.map((n, i) => [n, t[i]])) } });
};
const worldReady = Promise.all([
  muatTanah(), genTex("tanaman").then((tekstur) => tataTanaman(createTumbuhan({ scene, tekstur, tembus, u: uTumbuh }), hash)),
  decal("garden", 5, 11, 4, 2), decal("garden", 40, 24, 4, 2), decal("garden", 45, 24, 4, 2),
  dunia.muat(),
  decal("pond", 15.5, 26, 6.2, 3.85),
  scatter("Streetlight_Single", 2.7, { Green: "#3a3448", Glass: "*#ffe9b0", Light: "*#ffb850" }, [[LAMPU, true]]),
]);

// lampu jalan: model dimuat di worldReady; di sini cahaya titik dan halo
const haloTex = (() => {
  const cv = mk(64, 64), c = cv.getContext("2d");
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,210,140,0.7)"); g.addColorStop(0.3, "rgba(255,170,80,0.2)"); g.addColorStop(1, "rgba(255,140,60,0)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const halos = [];
// Cahaya titik mahal di HP, jadi hanya 4 yang dipakai bergantian oleh sumber terdekat: lampu jalan, teras.
const sumber = BENDA_DUNIA.filter((b) => b.pintu != null).map((b) => ({ x: b.x + b.pintu + 0.5, y: 2.2, z: b.y + b.d + 0.1, warna: "#ffa850", kuat: 5, jauh: 4.5 }));
const titikCahaya = Array.from({ length: 4 }, () => { const l = new THREE.PointLight("#ffa54f", 0, 6, 2); scene.add(l); return l; });
function aturCahaya(x, z) {
  const dekat = sumber.map((s) => [Math.hypot(s.x - x, s.z - z), s]).filter(([d, s]) => d < 15 && s.kuat > 0).sort((a, b) => a[0] - b[0]);
  titikCahaya.forEach((l, i) => {
    const [d, s] = dekat[i] || []; if (!s) { l.intensity = 0; return; }
    const batas = Math.min(15, dekat[4]?.[0] ?? 15);                  // meredup sebelum digantikan, supaya tidak berkedip
    l.position.set(s.x, s.y, s.z); l.color.set(s.warna); l.distance = s.jauh; l.intensity = s.kuat * Math.min(1, Math.max(0, (batas - d) / 1.5));
  });
}
for (const [x, z] of LAMPU) {
  const top = new THREE.Vector3(x, 2.45, z);
  sumber.push({ x, y: 2.45, z, warna: "#ffa54f", kuat: 9, jauh: 6 });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  halo.position.copy(top); halo.scale.set(1.6, 1.6, 1);
  scene.add(halo); halos.push(halo);
}

// kolam: kilau lembut bergerak di atas gambar kolam, tepinya memudar
const waterMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(3.9 * 16, 2.4 * 16) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `
    varying vec2 vUv; uniform float uTime; uniform vec2 uSize;
    void main(){
      vec2 p = vUv * uSize, e = min(vUv, 1.0 - vUv) * uSize;
      float edge = smoothstep(3.0, 9.0, min(e.x, e.y));
      float wave = sin(p.y * 0.55 + uTime * 1.6 + sin(p.x * 0.12 + uTime * 0.7) * 2.0);
      float a = smoothstep(0.8, 1.0, wave) * 0.4 * (0.6 + 0.4 * sin(p.x * 0.3 + uTime * 2.0));
      a += 0.1 * (0.5 + 0.5 * sin(uTime * 0.8 + p.x * 0.05));
      vec3 col = mix(vec3(1.0, 0.75, 0.5), vec3(0.85, 0.95, 1.0), a);
      gl_FragColor = vec4(col, a * edge);
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.4), waterMat);   // hanya di bagian dalam gambar kolam
water.rotation.x = -Math.PI / 2; water.position.set(15.5, 0.02, 26); water.renderOrder = 3;
scene.add(water);

// laut: gelombang bergerak, buih di garis pantai, pantulan langit senja
const lautMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uTime: waterMat.uniforms.uTime },
  vertexShader: "varying vec2 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }",
  fragmentShader: `
    varying vec2 vP; varying float vD; uniform float uTime;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      float tepi = 52.7 + 0.35 * sin(uTime * 0.55) + 0.3 * sin(vP.x * 0.55 + uTime * 0.25) + 0.5 * (n(vP * 0.7) - 0.5), d = vP.y - tepi;
      if (d < 0.0) discard;
      float w1 = n(vP * vec2(0.8, 1.9) + vec2(uTime * 0.22, -uTime * 0.38)), w2 = n(vP * vec2(1.9, 4.6) + vec2(-uTime * 0.3, -uTime * 0.7)), w3 = n(vP * vec2(4.2, 10.0) + vec2(uTime * 0.5, uTime * 0.9)), h1 = w1 * 0.5 + w2 * 0.32 + w3 * 0.18;
      vec3 col = mix(vec3(0.09, 0.40, 0.42), vec3(0.02, 0.13, 0.27), smoothstep(0.0, 8.0, d));
      col *= 0.72 + 0.56 * h1;                                                      // punggung ombak lebih terang, lembahnya gelap
      float jala = pow(1.0 - abs(2.0 * n(vP * 1.5 + w1 * 1.4 + uTime * 0.15) - 1.0), 7.0);      // pantulan cahaya di dasar yang dangkal
      col += vec3(0.30, 0.42, 0.34) * jala * smoothstep(5.0, 0.5, d) * 0.5;
      col += vec3(0.55, 0.34, 0.24) * smoothstep(0.54, 0.76, h1) * 0.16;             // langit senja di punggung ombak
      col += vec3(1.0, 0.80, 0.56) * smoothstep(0.66, 0.80, w2 * 0.45 + w3 * 0.55) * smoothstep(0.42, 0.75, w1) * 0.75;      // kilau kecil
      float buih = smoothstep(0.32, 0.0, abs(d - 0.12)) * (0.6 + 0.4 * n(vP * 5.0)) + smoothstep(0.14, 0.0, abs(d - 1.2 - 0.3 * sin(vP.x * 0.8 + uTime * 0.6))) * smoothstep(0.35, 0.7, n(vP * vec2(1.4, 4.0) + uTime * 0.1)) * 0.7;
      col = mix(col, vec3(1.0, 0.93, 0.86), clamp(buih, 0.0, 1.0));
      col = mix(col, vec3(0.153, 0.069, 0.138), smoothstep(40.0, 84.0, vD));
      gl_FragColor = vec4(col, smoothstep(0.0, 0.25, d) * mix(0.72, 0.97, smoothstep(0.0, 3.0, d)));
    }`,
});
const laut = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), lautMat);
laut.rotation.x = -Math.PI / 2; laut.position.set(MW / 2, 0.02, 82); laut.renderOrder = 2; scene.add(laut);

// kunang-kunang
const FLY = 120;
const flyPos = new Float32Array(FLY * 3), flySeed = new Float32Array(FLY);
for (let i = 0; i < FLY; i++) {
  flyPos[i * 3] = 1 + (hash(i, 1, 90) % 5000) / 100;
  flyPos[i * 3 + 1] = 0.3 + (hash(i, 2, 90) % 150) / 100;
  flyPos[i * 3 + 2] = 1 + (hash(i, 3, 90) % 4400) / 100;
  flySeed[i] = (hash(i, 4, 90) % 1000) / 100;
}
const flyGeo = new THREE.BufferGeometry();
flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
flyGeo.setAttribute("seed", new THREE.BufferAttribute(flySeed, 1));
const flyMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
  vertexShader: `
    attribute float seed; uniform float uTime, uPx; varying float vA;
    void main(){
      vec3 p = position + vec3(sin(uTime * 0.6 + seed) * 0.6, sin(uTime * 0.9 + seed * 2.0) * 0.25, cos(uTime * 0.5 + seed) * 0.6);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.2 + seed * 5.0), 3.0);
      gl_PointSize = uPx * 4.0;
    }`,
  fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float k = vA * (1.0 - smoothstep(0.2, 1.0, d)); gl_FragColor = vec4(vec3(0.85, 1.0, 0.45) * k * 1.4, k); }",   // titik cahaya bulat lembut
});
scene.add(new THREE.Points(flyGeo, flyMat));

// ================================================================ post-processing HD-2D
// Scene dirender ke tekstur bermipmap. Mipmap dipakai sebagai blur murah untuk tilt-shift dan bloom.
let rt = null;
const post = new THREE.ShaderMaterial({
  uniforms: { tScene: { value: null }, uFocus: { value: 0.5 }, uTime: { value: 0 }, uSinar: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `
    uniform sampler2D tScene; uniform float uFocus, uTime, uSinar; uniform vec2 uRes; varying vec2 vUv;
    vec3 blurAt(vec2 uv, float lod){
      vec2 o = exp2(lod) / uRes * 0.75;
      return (textureLod(tScene, uv + vec2(o.x, o.y), lod).rgb + textureLod(tScene, uv + vec2(-o.x, o.y), lod).rgb
            + textureLod(tScene, uv + vec2(o.x, -o.y), lod).rgb + textureLod(tScene, uv - o, lod).rgb) * 0.25;
    }
    vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec2 uv = vUv;
      vec3 sharp = textureLod(tScene, uv, 0.0).rgb;
      float d = abs(uv.y - uFocus) - (uv.y > uFocus ? 0.30 : 0.34);
      float amt = smoothstep(0.0, 0.35, d);
      vec3 col = mix(sharp, blurAt(uv, amt * 2.2), smoothstep(0.0, 0.3, amt));
      vec3 b = textureLod(tScene, uv, 3.0).rgb * 0.45 + blurAt(uv, 4.5) * 0.35 + blurAt(uv, 6.0) * 0.3;
      col += max(b - vec3(0.5), 0.0) * vec3(1.7, 1.25, 0.9);
      float ray = pow(max(0.0, sin((uv.x * 1.2 - uv.y * 0.8) * 10.0 + uTime * 0.12)), 10.0);
      col += uSinar * ray * smoothstep(0.55, 1.0, uv.y) * smoothstep(0.0, 0.5, uv.x) * vec3(0.05, 0.032, 0.018);
      col = aces(col * 1.25);
      col = toSRGB(col);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.12);
      col += vec3(0.035, 0.0, 0.06) * (1.0 - col);
      vec2 q = (uv - 0.5) * vec2(1.25, 0.95);
      col *= 1.0 - dot(q, q) * 0.85;
      col += (fract(sin(dot(uv * uRes + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.025;
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene();
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ================================================================ ukuran layar
const view = { w: 360, h: 640 };
function fit() {
  const w = innerWidth, h = innerHeight;
  Object.assign(view, { w, h });
  renderer.setSize(w, h);
  const pr = renderer.getPixelRatio();
  if (rt) rt.dispose();
  rt = new THREE.WebGLRenderTarget(Math.floor(w * pr), Math.floor(h * pr),
    { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: true, samples: 4 });
  post.uniforms.uRes.value.set(w * pr, h * pr); tebalGaris.value.set(3.6 / w, 3.6 / h);
  flyMat.uniforms.uPx.value = pr * Math.max(1, Math.min(w, h) / 180);
  camera.aspect = w / h;
  camera.fov = Math.atan(0.162 * Math.max(h / w, 1)) * 360 / Math.PI;
  camera.updateProjectionMatrix();
}
addEventListener("resize", fit);
fit();

// ================================================================ karakter dan gerak
const actor = await loadTokoh("pejalan");
actor.root.scale.setScalar(1.35);
scene.add(actor.root);
const tampilSiluet = pasangSiluet(actor.root);
await worldReady;

const pos = { x: 9, z: 8 };                        // tile
let path = [], yaw = 0;
// jalur terpendek antar tile (BFS)
function cari(sx, sy, tx, ty) {
  const key = (x, y) => y * MW + x, dari = new Map([[key(sx, sy), null]]), antre = [[sx, sy]];
  for (let i = 0; i < antre.length; i++) {
    const [x, y] = antre[i];
    if (x === tx && y === ty) {
      const out = [];
      for (let p = [x, y]; p; p = dari.get(key(...p))) out.unshift(p);
      return out.slice(1);
    }
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]])
      if (bisaDilalui(a, b) && !dari.has(key(a, b))) { dari.set(key(a, b), [x, y]); antre.push([a, b]); }
  }
  return [];
}
const ray = new THREE.Raycaster(), tanah = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
glCanvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  ray.setFromCamera(new THREE.Vector2((e.clientX / view.w) * 2 - 1, -(e.clientY / view.h) * 2 + 1), camera);
  const p = ray.ray.intersectPlane(tanah, new THREE.Vector3());
  if (!p) return;
  const tx = Math.floor(p.x), ty = Math.floor(p.z);
  if (!bisaDilalui(tx, ty)) return;
  const sx = Math.round(pos.x), sy = Math.round(pos.z), jalur = cari(sx, sy, tx, ty);
  path = [[sx, sy], ...jalur];
});
glCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

const cam = { x: pos.x + 0.5, z: pos.z + 0.5 };
let diam = 0, buka = 0;
function gerak(dt) {
  let sisa = SPEED * dt, jalan = false;
  while (path.length && sisa > 0) {
    const [x, z] = path[0], dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz);
    if (d > 0.001) { yaw = Math.atan2(dx, dz); jalan = true; }
    if (d <= sisa) { pos.x = x; pos.z = z; sisa -= d; path.shift(); }
    else { pos.x += dx / d * sisa; pos.z += dz / d * sisa; sisa = 0; }
  }
  return jalan;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05), t = now / 1000;
  last = now;
  const jalan = gerak(dt), x = pos.x + 0.5, z = pos.z + 0.5;
  const belok = Math.atan2(Math.sin(yaw - actor.root.rotation.y), Math.cos(yaw - actor.root.rotation.y));
  actor.root.rotation.y += belok * Math.min(1, dt * 12);
  actor.root.position.set(x, 0, z);
  actor.update(dt, jalan ? SPEED * dt / 1.35 : 0, jalan);
  tampilSiluet(true);
  cam.x += (clamp(x, 6, MW - 6) - cam.x) * Math.min(1, dt * 6);
  cam.z += (clamp(z, 6, MH - 8) - cam.z) * Math.min(1, dt * 6);
  camera.position.set(cam.x, DIST * Math.sin(PITCH), cam.z + DIST * Math.cos(PITCH));
  camera.lookAt(cam.x, 0, cam.z);
  camera.updateMatrixWorld();
  sun.position.set(cam.x - 14, 16, cam.z + 5); sun.target.position.set(cam.x, 0, cam.z - 2);
  langit.position.set(cam.x, 35, cam.z); aturCahaya(cam.x, cam.z); dunia.update(t);
  waterMat.uniforms.uTime.value = uTumbuh.uWaktu.value = t; flyMat.uniforms.uTime.value = t;
  halos.forEach((hl, i) => { const s = 1.6 + Math.sin(t * 3 + i) * 0.08; hl.scale.set(s, s, 1); });
  // saat berhenti di balik bangunan atau pohon, penghalang dilubangi di sekitar karakter
  const fp = new THREE.Vector3(x, 0.6, z).project(camera), pr = renderer.getPixelRatio(), jarak = camera.position.distanceTo(new THREE.Vector3(x, 1, z));
  diam = jalan ? 0 : diam + dt;
  buka += ((diam > 0.35 ? 1 : 0) - buka) * Math.min(1, dt * 7);
  uTembus.value.set((fp.x * 0.5 + 0.5) * view.w * pr, (fp.y * 0.5 + 0.55) * view.h * pr, buka < 0.03 ? -1 : jarak - 0.45, Math.min(view.w, view.h) * pr * 0.2 * buka);
  post.uniforms.uFocus.value = fp.y * 0.5 + 0.5;
  post.uniforms.uTime.value = t;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  post.uniforms.tScene.value = rt.texture;
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
  requestAnimationFrame(frame);
}
document.getElementById("muat").remove();
requestAnimationFrame(frame);
