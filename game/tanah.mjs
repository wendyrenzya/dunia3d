// Tanah: rumput, aspal, paving, pasir, dan tanah kering dicampur di shader menurut peta campuran, jadi tajam dari jarak berapa pun.
// Peta campuran dihitung dari jenis tile (8 titik per tile). Tempelan (zebra cross, retak, tutup selokan, daun gugur) digabung jadi satu mesh.
import * as THREE from "../lib/three.module.min.js";
import { MW, MH, M, GRASS, ROAD, HOUSE, FOREST, PAVING, SAND, SEA, DOCK, FIELD, TREE, PALM, tileAt, alasAt, BENDA_DUNIA } from "./peta.mjs";

const P = 8, LX = (MW + 2 * M) * P, LZ = (MH + 2 * M) * P;
// isi: kekuatan 0..1 tiap tile. kabur: lebar tepi dalam titik.
function lapis(isi, kabur, gambar) {
  let a = new Float32Array(LX * LZ);
  for (let z = 0; z < LZ; z++) for (let x = 0; x < LX; x++) a[z * LX + x] = isi(Math.floor(x / P) - M, Math.floor(z / P) - M);
  gambar?.((x, z, r, k) => {                          // lingkaran lembut di titik dunia
    const cx = (x + M) * P, cz = (z + M) * P, R = r * P;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(LZ - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(LX - 1, cx + R); i++) { const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R; if (d < 1) a[j * LX + i] = Math.max(a[j * LX + i], k * (1 - d * d)); }
  });
  for (let n = 0; n < 2; n++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const b = new Float32Array(LX * LZ);
    for (let z = 0; z < LZ; z++) for (let x = 0; x < LX; x++) { let s = 0; for (let k = -kabur; k <= kabur; k++) s += a[Math.min(LZ - 1, Math.max(0, z + k * dz)) * LX + Math.min(LX - 1, Math.max(0, x + k * dx))]; b[z * LX + x] = s / (2 * kabur + 1); }
    a = b;
  }
  return a;
}
const gabung = (L) => { const d = new Uint8Array(LX * LZ * 4); L.forEach((a, k) => { for (let i = 0; i < LX * LZ; i++) d[i * 4 + k] = Math.min(255, a[i] * 255); }); const t = new THREE.DataTexture(d, LX, LZ); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

// sel assets/tanah/tempelan.webp [x, y, w, h] dalam piksel 512, dibuat tools/blender/tanah.py
const TEMPEL = { selokan: [0, 0, 128, 128], jeruji: [128, 0, 128, 64], cat: [128, 64, 128, 64], retak1: [256, 0, 256, 128], retak2: [256, 128, 256, 128], tambal: [0, 128, 128, 128], oli: [128, 128, 128, 128], daun: [0, 256, 256, 256], daunMerah: [256, 256, 256, 256] };

export function createTanah({ scene, tekstur, hash }) {
  const t = (...a) => (x, y) => (a.includes(alasAt(x, y)) ? 1 : 0), hutan = (x, y) => tileAt(x, y) === FOREST;
  const A = gabung([
    lapis(t(ROAD), 1), lapis((x, y) => (y === 46 || y === 47 || alasAt(x, y) === PAVING ? 1 : 0), 1), lapis(t(SAND, SEA, DOCK), 3),
    lapis((x, y) => (hutan(x, y) ? 0.62 : alasAt(x, y) === FIELD ? 0.5 : 0), 3, (lingkar) => {      // tanah terbuka: kaki pohon, depan rumah, dan bercak acak di rumput
      for (let y = 0; y < 46; y++) for (let x = 0; x < MW; x++) { const j = tileAt(x, y), h = hash(x, y, 41); if (j === TREE) lingkar(x + 0.5, y + 0.6, 1.25, 0.95); else if (j === PALM) lingkar(x + 0.5, y + 0.6, 0.9, 0.85); else if (j === GRASS && h % 100 < 5) lingkar(x + (h >>> 8) % 100 / 100, y + (h >>> 16) % 100 / 100, 0.7 + (h >>> 24) % 60 / 100, 0.72); }
    }),
  ]);
  const kaki = (x, y) => BENDA_DUNIA.some((q) => !q.apung && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.d) ? 0.85 : 0;
  const B = gabung([lapis(kaki, 2), lapis((x, y) => (tileAt(x, y) === HOUSE ? 1 : 0), 1), lapis((x, y) => (hutan(x, y) ? 1 : 0), 7), lapis((x, y) => (y >= 53 ? 1 : 0), 7)]);

  tekstur.tempelan.flipY = false;
  for (const k in tekstur) { tekstur[k].wrapS = tekstur[k].wrapT = k === "tempelan" ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; }
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uA: { value: A }, uB: { value: B }, uRumput: { value: tekstur.rumput }, uAspal: { value: tekstur.aspal }, uBata: { value: tekstur.bata }, uPasir: { value: tekstur.pasir }, uTanah: { value: tekstur.tanah } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDunia;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDunia = (modelMatrix * vec4(position, 1.0)).xz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vDunia; uniform sampler2D uA, uB, uRumput, uAspal, uBata, uPasir, uTanah;").replace("#include <map_fragment>", `
      vec2 w = vDunia, uvP = (w + ${M}.0) / vec2(${MW + 2 * M}.0, ${MH + 2 * M}.0);
      vec4 a = texture2D(uA, uvP), b = texture2D(uB, uvP);
      vec3 r1 = texture2D(uRumput, w * 0.25).rgb, r2 = texture2D(uRumput, vec2(w.y, -w.x) * 0.083 + 0.37).rgb;      // pola besar diputar supaya ulangannya tidak terlihat
      float luas = r2.g * 1.6 + r2.r * 1.2, halus = r1.g;
      vec3 c = r1 * mix(vec3(0.62, 0.78, 0.60), vec3(1.30, 1.12, 0.86), smoothstep(0.35, 1.15, luas));
      vec2 gx = dFdx(w), gy = dFdy(w);                                    // tiap tekstur hanya dibaca di daerahnya sendiri, jadi ringan di HP
      float kt = smoothstep(0.36, 0.66, a.a + (0.30 - halus) * 0.9) * 0.88, kp = smoothstep(0.38, 0.62, a.b + (halus - 0.3) * 0.35), kb = smoothstep(0.40, 0.60, a.g + (0.3 - halus) * 0.22), ka = smoothstep(0.46, 0.54, a.r);
      if (kt > 0.0 && ka < 1.0) c = mix(c, textureGrad(uTanah, w * 0.31, gx * 0.31, gy * 0.31).rgb * 1.15, kt);
      if (kp > 0.0) c = mix(c, textureGrad(uPasir, w * 0.27, gx * 0.27, gy * 0.27).rgb, kp);
      if (kb > 0.0) c = mix(c, textureGrad(uBata, w * 0.5, gx * 0.5, gy * 0.5).rgb * (0.82 + 0.21 * luas), kb);
      c = mix(c, vec3(0.40, 0.38, 0.35), smoothstep(0.45, 0.55, b.g));
      if (ka > 0.0) c = mix(c, textureGrad(uAspal, w * 0.36, gx * 0.36, gy * 0.36).rgb * (0.78 + 0.25 * luas), ka);
      c = mix(c, c * vec3(0.62, 0.50, 0.42), b.a * 0.8);                 // pasir basah
      c *= 1.0 - 0.55 * b.r; c *= mix(vec3(1.0), vec3(0.62, 0.72, 0.70), b.b);
      diffuseColor.rgb = c;`);
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(MW + 2 * M, MH + 2 * M), mat);
  g.rotation.x = -Math.PI / 2; g.position.set(MW / 2, 0, MH / 2); g.receiveShadow = true; scene.add(g);

  // ---------------------------------------------------------------- tempelan
  const p = [], uv = [], c = [], ix = [];
  const tempel = (sel, x, z, w, d, putar = 0, kuat = 1) => {
    const [sx, sy, sw, sh] = TEMPEL[sel], co = Math.cos(putar), si = Math.sin(putar), n = p.length / 3;
    for (const [k, l] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const i = k * w / 2, j = l * d / 2; p.push(x + i * co + j * si, 0.012, z - i * si + j * co); uv.push((sx + (k + 1) / 2 * sw) / 512, (sy + (l + 1) / 2 * sh) / 512); c.push(1, 1, 1, kuat); }
    ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const H = Math.PI / 2, jalan = (x, y) => alasAt(x, y) === ROAD;
  for (const x of [9, 34]) for (const y of [19, 22, 39, 42]) for (let k = 0; k < 4; k++) tempel("cat", x + 0.28 + k * 0.49, y + 0.5, 0.95, 0.3, H + (k * 3 + x + y) % 2 * Math.PI);
  for (const y of [20, 40]) for (const x of [8, 11, 33, 36]) for (let k = 0; k < 4; k++) tempel("cat", x + 0.5, y + 0.28 + k * 0.49, 0.95, 0.3, (k * 3 + x) % 2 * Math.PI);
  for (let y = 1; y < 46; y++) for (let x = 0; x < MW; x++) {
    const h = hash(x, y, 51), u = (h >>> 8) % 100 / 100, v = (h >>> 16) % 100 / 100, q = h % 100;
    if (jalan(x, y)) {
      const tengah = jalan(x + 1, y) && jalan(x, y + 1) && jalan(x + 1, y + 1);
      if (tengah && q < 11) tempel(q % 2 ? "retak1" : "retak2", x + 1, y + 1, 2.0, 1.05, u * 6.28, 0.9);
      else if (tengah && q < 14) tempel("tambal", x + 1, y + 0.9, 1.1 + u * 0.5, 0.9 + v * 0.4, (q % 3 - 1) * 0.05, 0.6);
      else if (tengah && q < 22) tempel("oli", x + 0.6 + u * 0.8, y + 0.6 + v * 0.8, 0.7 + u * 0.5, 0.7 + u * 0.5, v * 6);
      else if (q > 95 && !jalan(x - 1, y) && jalan(x, y + 1)) tempel("jeruji", x + 0.17, y + 0.5, 0.62, 0.3, H);
    } else if (tileAt(x, y) === TREE) { tempel("daun", x + 0.5, y + 0.9, 3.0, 2.7, u * 6.28); }
    else if (tileAt(x, y) === FOREST && q < 45) tempel("daun", x + u, y + v, 2.4, 2.4, v * 6.28);
    else if (alasAt(x, y) === PAVING && q < 6) tempel("daun", x + u, y + v, 1.7, 1.7, v * 6.28, 0.9);
  }
  for (const [x, z] of [[10, 5.5], [10, 15.2], [35, 11.5], [35, 30.4], [22.4, 21], [44.2, 41], [15.7, 41], [10, 33]]) tempel("selokan", x, z, 0.82, 0.82);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(c, 4)); geo.setIndex(ix);
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tekstur.tempelan, vertexColors: true, transparent: true, depthWrite: false }));
  m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
}
