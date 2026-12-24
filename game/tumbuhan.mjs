// Tumbuhan 3D: pohon, kelapa, pisang, semak, pagar hidup, rumput, bunga, dan batu kecil.
// Batang dan pelepah berupa mesh. Tajuk tersusun dari gumpalan daun kecil yang menghadap kamera, disinari menurut bentuk tajuknya, jadi rimbun dari arah mana pun.
// Semua tanaman digabung per petak dunia supaya satu petak cukup satu kali gambar, dan petak di luar layar dilewati.
import * as THREE from "../lib/three.module.min.js";

// sel atlas assets/tanaman.webp [x, y, lebar, tinggi], dibuat tools/blender/tanaman.py
const SEL = { rindang1: [0, 0, 256, 256], rindang2: [256, 0, 256, 256], ketapang1: [512, 0, 256, 256], ketapang2: [768, 0, 256, 256], flamboyan: [0, 256, 256, 256], bugenvil: [256, 256, 256, 256], melati: [512, 256, 256, 256], pakis: [768, 256, 256, 256],
  rumput1: [0, 512, 256, 256], rumput2: [256, 512, 256, 256], bunga1: [512, 512, 256, 256], bunga2: [768, 512, 256, 256], pelepah: [0, 768, 512, 128], pisang: [0, 896, 512, 128], kayu: [512, 768, 128, 256], kelapa: [640, 768, 128, 256], polos: [800, 800, 64, 64], teratai: [896, 768, 128, 128] };
const PETAK = 13, TAU = Math.PI * 2;

export function acak(benih) { let s = benih >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const cerah = (c, k, a) => [c[0] * k * (1 + 0.45 * a), c[1] * k * (1 + 0.1 * a), c[2] * k * (1 - 0.35 * a)];      // sisi yang menghadap langit lebih kuning
const kali = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Penampung titik satu petak. sudut: geseran tepi kartu di bidang layar (nol untuk mesh biasa). akar: titik tumbuh, dipakai saat arena battle menyembunyikan tanaman.
export class Rakit {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.s = []; this.a = []; this.i = []; this.akar = [0, 0]; }
  titik(x, y, z, nx, ny, nz, u, v, c, goyang, sx = 0, sy = 0) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u / 1024 * 65535, v / 1024 * 65535);
    this.c.push(Math.min(255, c[0] * 127), Math.min(255, c[1] * 127), Math.min(255, c[2] * 127), goyang * 255); this.s.push(sx * 8192, sy * 8192); this.a.push(...this.akar);
    return this.p.length / 3 - 1;
  }
  // kartu menghadap kamera: pusat, setengah lebar dan tinggi, putaran di layar. n: arah permukaan untuk cahaya
  kartu(x, y, z, w, h, putar, sel, n, c, goyang, geserY = 0, balik = 1) {
    const [sx, sy, sw, sh] = SEL[sel], co = Math.cos(putar), si = Math.sin(putar), e = 1.5, b = this.p.length / 3;
    for (const [k, l] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = k * w, d = l * h + geserY;
      this.titik(x, y, z, n[0], n[1], n[2], sx + (k * balik < 0 ? e : sw - e), sy + (l > 0 ? e : sh - e), c, goyang, a * co - d * si, a * si + d * co);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // batang: tabung meruncing sepanjang titik [x, y, z, jari-jari]
  tabung(jalur, sisi, sel, c) {
    const [sx, sy, sw, sh] = SEL[sel], b = this.p.length / 3, m = jalur.length;
    jalur.forEach(([x, y, z, r], k) => {
      const [x0, y0, z0] = jalur[Math.max(0, k - 1)], [x1, y1, z1] = jalur[Math.min(m - 1, k + 1)], t = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize();
      const u = new THREE.Vector3(0, 0, 1).cross(t).normalize(); if (u.lengthSq() < 0.5) u.set(1, 0, 0);
      const v = t.clone().cross(u);
      for (let j = 0; j <= sisi; j++) {
        const q = j / sisi * TAU, a = Math.cos(q), d = Math.sin(q), nx = u.x * a + v.x * d, ny = u.y * a + v.y * d, nz = u.z * a + v.z * d;
        this.titik(x + nx * r, y + ny * r, z + nz * r, nx, ny, nz, sx + 2 + j / sisi * (sw - 4), sy + sh - 2 - k / (m - 1) * (sh - 4), kali(c, 0.72 + 0.28 * k / (m - 1)), 0);
      }
    });
    for (let k = 0; k < m - 1; k++) for (let j = 0; j < sisi; j++) { const a = b + k * (sisi + 1) + j, d = a + sisi + 1; this.i.push(a, a + 1, d, a + 1, d + 1, d); }
  }
  // pelepah: pita melengkung dari pangkal ke arah tertentu, dilipat di tulang tengah
  pita(x, y, z, arah, naik, panjang, lebar, jatuh, sel, c, goyang, ruas = 5) {
    const [sx, sy, sw, sh] = SEL[sel], b = this.p.length / 3, ca = Math.cos(arah), sa = Math.sin(arah);
    let px = 0, py = 0;
    for (let k = 0; k <= ruas; k++) {
      const t = k / ruas, sud = naik - jatuh * t * t, cs = Math.cos(sud), sn = Math.sin(sud);
      if (k) { px += panjang / ruas * cs; py += panjang / ruas * sn; }
      const w = lebar * (k ? 1 : 0.7), turun = w * 0.42, terang = kali(c, 0.7 + 0.42 * t);
      for (const s of [-1, 0, 1]) this.titik(x + ca * px - sa * w * s, y + py - Math.abs(s) * turun, z + sa * px + ca * w * s, -sn * ca - sa * s * 0.45, Math.max(0.35, cs), -sn * sa + ca * s * 0.45, sx + 2 + t * (sw - 4), sy + sh / 2 + s * (sh / 2 - 1), terang, goyang * t);
    }
    for (let k = 0; k < ruas; k++) for (let s = 0; s < 2; s++) { const a = b + k * 3 + s, d = a + 3; this.i.push(a, a + 1, d, a + 1, d + 1, d, a, d, a + 1, a + 1, d, d + 1); }      // dua sisi
  }
  // bola kasar: batu, kelapa
  bola(x, y, z, rx, ry, rz, c, benjol, r, N = 7, L = 4) {
    const [sx, sy] = SEL.polos, b = this.p.length / 3;
    for (let i = 0; i <= L; i++) for (let j = 0; j <= N; j++) {
      const a = i / L * Math.PI, q = j / N * TAU, g = 1 + benjol * Math.sin((j % N) * 2.3 + i * 1.7 + r * 9), nx = Math.sin(a) * Math.cos(q), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(q);
      this.titik(x + nx * rx * g, y + ny * ry * g, z + nz * rz * g, nx, ny, nz, sx + 32, sy + 32, kali(c, 0.62 + 0.38 * (ny * 0.5 + 0.5)), 0);
    }
    for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) { const a = b + i * (N + 1) + j, d = a + N + 1; this.i.push(a, a + 1, d, a + 1, d + 1, d); }
  }
  // urut: -1 dari yang terdekat ke kamera (yang tertutup tidak perlu diwarnai), 1 dari yang terjauh (untuk rumput, yang tidak menulis kedalaman)
  geometri(urut) {
    const T = Array.from({ length: this.i.length / 3 }, (_, j) => { const v = this.i[j * 3]; return [this.i.slice(j * 3, j * 3 + 3), (this.p[v * 3 + 2] * 0.74 + this.p[v * 3 + 1] * 0.67) * urut]; });
    this.i = T.sort((a, b) => a[1] - b[1]).flatMap((t) => t[0]);
    const semua = this.i.length, B = this.s;             // bayangan cukup memakai separuh kartu daun, ditaruh di belakang indeks
    for (let j = 0; j < semua; j += 3) { const v = this.i[j]; if ((!B[v * 2] && !B[v * 2 + 1]) || Math.floor(Math.min(v, this.i[j + 1], this.i[j + 2]) / 4) % 2) this.i.push(this.i[j], this.i[j + 1], this.i[j + 2]); }
    const g = new THREE.BufferGeometry(), A = (n, T, d, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(new T(d), k, norm));
    A("position", Float32Array, this.p, 3); A("normal", Int8Array, this.n, 4, true); A("uv", Uint16Array, this.uv, 2, true); A("color", Uint8Array, this.c, 4, true); A("aSudut", Int16Array, this.s, 2, true); A("aAkar", Float32Array, this.a, 2);
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.boundingSphere.radius += 2; g.setDrawRange(0, semua); g.userData.bayang = [semua, this.i.length - semua];
    return g;
  }
}

// ---------------------------------------------------------------- bentuk
const DAUN = { rindang: [[1.0, 1.5, 1.05], [1.25, 1.62, 0.95], [0.8, 1.38, 1.2], [1.45, 1.65, 0.85]], ketapang: [[1.1, 1.5, 1.0], [0.92, 1.45, 1.15], [1.35, 1.6, 0.9]], semak: [[1.0, 1.45, 1.05], [1.25, 1.55, 0.95], [0.85, 1.4, 1.2]] };   // pengali warna daun
// gumpalan bulat (cx, cy, cz, r) berisi n kartu di sisi atas dan sampingnya. pusat, tinggi: tajuk seluruhnya, untuk cahaya dan bayang sela
function gumpal(R, q, [cx, cy, cz, r], n, sel, warna, pusat, alas, puncak, goyang, pipih = 0.82) {
  const g0 = q() * TAU;
  R.kartu(cx, cy - r * 0.1, cz, r * 1.02, r * 0.95, q() * TAU, sel[0], [0, 0.6, 0.3], kali(warna, 0.42), goyang);      // isi gelap di dalam supaya langit tidak tembus
  for (let i = 0; i < n; i++) {
    const ny = 1 - (i + 0.5) / n * 1.42, h = Math.sqrt(1 - ny * ny), a = g0 + i * 2.39996, nx = Math.cos(a) * h, nz = Math.sin(a) * h, k = 0.72 + q() * 0.16;
    if (nz * 0.74 + ny * 0.67 < -0.2) continue;             // sisi belakang bawah tidak pernah terlihat dari kamera
    const x = cx + nx * r * k, y = cy + ny * r * k * pipih, z = cz + nz * r * k, w = r * (0.5 + q() * 0.14);
    const gx = x - pusat[0], gy = y - pusat[1], gz = z - pusat[2], gl = Math.hypot(gx, gy, gz) || 1, mx = nx * 0.55 + gx / gl * 0.45, my = ny * 0.55 + gy / gl * 0.45 + 0.18, mz = nz * 0.55 + gz / gl * 0.45, ml = Math.hypot(mx, my, mz);
    const t = Math.min(1, Math.max(0, (y - alas) / (puncak - alas))), terang = (0.6 + 0.58 * t) * (0.78 + 0.26 * Math.max(-0.4, ny)) * (0.92 + q() * 0.16);
    R.kartu(x, y, z, w, w, q() * TAU, sel[i % sel.length], [mx / ml, my / ml, mz / ml], cerah(warna, terang, t * Math.max(0, ny)), goyang);
  }
}
const batang = (R, x, z, tinggi, r, condong, arah, c, sel = "kayu", sisi = 7) => {
  const L = []; for (let k = 0; k <= 4; k++) { const t = k / 4; L.push([x + Math.cos(arah) * condong * t * t, tinggi * t, z + Math.sin(arah) * condong * t * t, r * (1 - 0.42 * t) + (k ? 0 : r * 0.55)]); }
  R.tabung(L, sisi, sel, c); return L[4];
};
const BENTUK = {
  // pohon rindang bertajuk lebar dari beberapa gumpalan
  rindang(R, x, z, s, q, jauh, daun = ["rindang1", "rindang2"], w = DAUN.rindang[Math.floor(q() * 4)]) {
    const T = (1.35 + q() * 0.3) * s, putar = q() * TAU, [bx, , bz] = batang(R, x, z, T + 0.5 * s, 0.17 * s, 0.15 * s, putar, [1.5, 1.4, 1.35]), n = 5 + (q() < 0.5), r0 = (0.92 + q() * 0.12) * s, L = [[bx, T + 1.35 * s, bz, r0]];
    for (let i = 0; i < n; i++) { const a = putar + i / n * TAU + q() * 0.4, d = (0.88 + q() * 0.22) * s; L.push([bx + Math.cos(a) * d, T + (0.62 + q() * 0.42) * s, bz + Math.sin(a) * d * 0.92, (0.62 + q() * 0.18) * s]); if (!jauh && i % 2) R.tabung([[bx * 0.6 + x * 0.4, T * 0.72, bz * 0.6 + z * 0.4, 0.085 * s], [bx + Math.cos(a) * d * 0.5, T * 1.02, bz + Math.sin(a) * d * 0.5, 0.06 * s], [L.at(-1)[0], L.at(-1)[1], L.at(-1)[2], 0.04 * s]], 5, "kayu", [1.4, 1.3, 1.25]); }
    for (const [i, g] of L.entries()) gumpal(R, q, g, Math.round((jauh ? 9 : 14) * (i ? 0.85 : 1.25)), daun, w, [bx, T + 0.6 * s, bz], T + 0.1 * s, T + 2.2 * s, 0.7);
  },
  // flamboyan: tajuk payung penuh bunga merah
  flamboyan(R, x, z, s, q, jauh) { BENTUK.rindang(R, x, z, s * 1.02, q, jauh, ["flamboyan", "rindang1", "flamboyan"], [1.75, 1.6, 1.5]); },
  // ketapang: tajuk bertingkat mendatar
  ketapang(R, x, z, s, q, jauh) {
    const H = (3.5 + q() * 0.4) * s, putar = q() * TAU, w = DAUN.ketapang[Math.floor(q() * 3)]; batang(R, x, z, H, 0.15 * s, 0.1 * s, putar, [1.45, 1.4, 1.35]);
    const T = [[0.44, 1.5], [0.68, 1.1], [0.88, 0.7], [1.05, 0.32]];
    for (const [i, [t, r]] of T.entries()) {
      const n = Math.round((jauh ? 11 : 18) * (r / 1.42) ** 1.3) + 2, y = H * t;
      for (let k = 0; k < n; k++) {
        const a = putar + i + k * 2.39996, d = r * s * Math.sqrt((k + 0.4) / n) * (0.92 + q() * 0.14), u = d / (r * s), terang = (0.7 + 0.42 * (i / 3)) * (0.66 + 0.5 * u) * (0.92 + q() * 0.16), e = (0.36 + q() * 0.1) * s * (0.8 + r * 0.2);
        R.kartu(x + Math.cos(a) * d, y - u * u * 0.16 * s + q() * 0.08, z + Math.sin(a) * d, e * 1.1, e * 0.92, q() * TAU, k % 2 ? "ketapang1" : "ketapang2", [Math.cos(a) * u * 0.62, 0.78, Math.sin(a) * u * 0.62], cerah(w, terang, i / 3 * u), 0.7);
      }
      if (!jauh && i < 3) for (let k = 0; k < 3; k++) { const a = putar + i * 1.1 + k * TAU / 3; R.tabung([[x, y - 0.25 * s, z, 0.055 * s], [x + Math.cos(a) * r * 0.75 * s, y - 0.06 * s, z + Math.sin(a) * r * 0.75 * s, 0.025 * s]], 5, "kayu", [1.3, 1.25, 1.2]); }
    }
  },
  kelapa(R, x, z, s, q, jauh) {
    const H = (3.0 + q() * 0.7) * s, a0 = q() * TAU, [bx, by, bz] = batang(R, x, z, H, 0.115 * s, (0.35 + q() * 0.5) * s, a0, [1.75, 1.7, 1.6], "kelapa"), n = jauh ? 9 : 13;
    for (let i = 0; i < n; i++) {
      const lapis = i % 3, naik = [0.95, 0.5, 0.05][lapis] + q() * 0.2, c = lapis === 2 && q() < 0.35 ? [2.3, 1.75, 1.0] : kali([1.62, 1.72, 1.35], 0.78 + (2 - lapis) * 0.14 + q() * 0.1);
      R.pita(bx, by + 0.02, bz, a0 + i * 2.39996, naik, (1.55 + q() * 0.25) * s, 0.27 * s, 1.75 + q() * 0.3, "pelepah", c, 1, jauh ? 4 : 5);
    }
    if (!jauh) for (let i = 0; i < 3; i++) { const a = i * 1.6 + a0; R.bola(bx + Math.cos(a) * 0.15 * s, by - 0.14 * s, bz + Math.sin(a) * 0.15 * s, 0.11 * s, 0.13 * s, 0.11 * s, i % 2 ? [0.95, 1.05, 0.35] : [1.15, 0.8, 0.35], 0, 0, 5, 3); }
  },
  // rumpun pisang
  pisang(R, x, z, s, q, jauh) {
    for (let k = 0; k < (jauh ? 2 : 3); k++) {
      const a = q() * TAU, d = k ? 0.38 : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d * 0.7, H = [1.55, 1.15, 0.8][k] * s, [bx, by, bz] = batang(R, px, pz, H, 0.1 * s, 0.1, a, [1.35, 1.65, 0.95], "kelapa", 6), n = 8 - k * 2;
      for (let i = 0; i < n; i++) R.pita(bx, by - 0.08, bz, a + i * 2.39996, 1.15 - (i / n) * 0.75 + q() * 0.15, (1.05 - k * 0.16) * s, 0.24 * s, 1.5 + q() * 0.4, "pisang", kali([1.6, 1.72, 1.3], 0.86 + q() * 0.24), 0.8, 5);
    }
  },
  // semak bulat. jenis: daun saja, melati, atau bugenvil
  semak(R, x, z, s, q, jauh, jenis = "rindang2") {
    const w = jenis === "rindang2" ? DAUN.semak[Math.floor(q() * 3)] : [1.5, 1.5, 1.45], n = 2 + Math.floor(q() * 2), a0 = q() * TAU;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, r = (0.34 + q() * 0.1) * s; gumpal(R, q, [x + Math.cos(a) * 0.24 * s, r * 0.8, z + Math.sin(a) * 0.18 * s, r], jauh ? 6 : 11, [jenis, "rindang1", jenis], w, [x, 0.1, z], -0.15 * s, 0.75 * s, 0.35); }
  },
  pakis(R, x, z, s, q) { for (const [d, e] of [[0, 1], [0.12, 0.74]]) R.kartu(x + (q() - 0.5) * 0.2, 0.02, z + d, 0.52 * s * e, 0.52 * s * e, 0, "pakis", [0, 0.92, 0.38], kali([1.5, 1.55, 1.3], d ? 1.05 : 0.8), 0.25, 0.46 * s * e); },
};

// ---------------------------------------------------------------- bahan
// tembus: pengubah shader yang melubangi penghalang di depan pemimpin (index.html). u: { uWaktu, uArena, uKamera }
function siapkan(m, u, tembus, bayang) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); tembus?.(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aSudut, aAkar; uniform float uWaktu; uniform vec4 uArena; uniform vec2 uKamera;")
      .replace("#include <begin_vertex>", `vec3 transformed = position; vec2 tepi = aSudut * 4.0;
        float angin = sin(uWaktu * 1.2 + aAkar.x * 0.6 + aAkar.y * 0.8) * 0.6 + sin(uWaktu * 2.7 + position.x * 1.9 + position.y * 1.3) * 0.4;
        transformed.x += angin * 0.07 * color.a; transformed.y += angin * 0.02 * color.a;
        if (uArena.w > 0.5) {
          vec2 k = uArena.xy - uKamera; float t = clamp(dot(aAkar - uKamera, k) / dot(k, k), 0.0, 1.0);
          bool depan = aAkar.y > uArena.y - 1.8 && abs(aAkar.x - uArena.x) < 6.5;
          if (depan || distance(aAkar, uArena.xy) < uArena.z || distance(aAkar, uKamera + k * t) < 2.6) { transformed *= 0.0; tepi *= 0.0; }
        }`)
      .replace("#include <project_vertex>", "vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); mvPosition.xy += tepi; gl_Position = projectionMatrix * mvPosition;")
      .replace("#include <worldpos_vertex>", "vec4 worldPosition = modelMatrix * vec4(transformed, 1.0); if (dot(tepi, tepi) > 0.0) worldPosition.xyz += (vec4(tepi, 0.0, 0.0) * viewMatrix).xyz + normal * 0.55;")      // bayangan jatuh di luar gumpalan, jadi daun tidak menggelapkan dirinya sendiri
      .replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_COLOR_ALPHA\n vColor = vec4(color.rgb * 2.0, 1.0);\n#endif");
    s.fragmentShader = "#undef SHADOWMAP_TYPE_PCF_SOFT\n" + s.fragmentShader;      // daun cukup satu contoh bayangan, jauh lebih ringan
    if (bayang) s.vertexShader = s.vertexShader.replace("attribute vec2 aSudut", "attribute vec4 color; attribute vec2 aSudut");
  };
  m.customProgramCacheKey = () => "tumbuhan" + !!tembus + !!bayang;
  return m;
}

// Mengumpulkan tanaman lalu menaruhnya di scene sebagai petak-petak.
export function createTumbuhan({ scene, tekstur, tembus, u }) {
  tekstur.flipY = false;
  const daun = (o, t) => siapkan(new THREE.MeshLambertMaterial({ map: tekstur, vertexColors: true, alphaTest: 0.4, alphaToCoverage: true, ...o }), u, t);
  const tinggi = daun({}, tembus), rendah = daun({ depthWrite: false }), bayang = siapkan(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tekstur, alphaTest: 0.45, side: THREE.DoubleSide }), u, null, true), petak = new Map();
  const ambil = (x, z, lapis) => { const k = `${lapis},${Math.floor(x / PETAK)},${Math.floor(z / PETAK)}`; let r = petak.get(k); if (!r) petak.set(k, (r = new Rakit())); r.akar = [x, z]; return r; };
  return {
    // sederhana: helai lebih sedikit. bayang: false untuk hutan di luar peta. y: alas (untuk semak di atas bukit)
    tanam(jenis, x, z, s, benih, { sederhana = false, bayang = true, varian, y = 0 } = {}) {
      const R = ambil(x, z, bayang ? "tinggi" : "jauh"), a = R.p.length; BENTUK[jenis](R, x, z, s, acak(benih * 7919 + 17), sederhana, varian);
      if (y) for (let i = a + 1; i < R.p.length; i += 3) R.p[i] += y;
    },
    // rumput dan bunga: kartu kecil berdiri di tanah, digambar setelah bangunan tetapi tidak menutupi kaki tokoh
    helai(sel, x, z, s, warna, balik = 1) { ambil(x, z, "rendah").kartu(x, 0, z, 0.5 * s, 0.5 * s, 0, sel, [0, 0.96, 0.28], warna, 0.35, 0.47 * s, balik); },
    teratai(x, z, s, putar) { ambil(x, z, "tinggi").kartu(x, 0.06, z, 0.5 * s, 0.36 * s, putar, "teratai", [0, 1, 0], [1.5, 1.6, 1.4], 0.12); },
    batu(x, z, s, benih) { const q = acak(benih * 31 + 7), R = ambil(x, z, "tinggi"); for (let i = 0; i < 2 + (q() < 0.5); i++) { const r = (i ? 0.1 : 0.17) * s * (0.8 + q() * 0.5), a = q() * TAU, d = i ? 0.22 * s : 0; R.bola(x + Math.cos(a) * d, r * 0.45, z + Math.sin(a) * d, r * 1.25, r, r, kali([0.42, 0.40, 0.37], 0.8 + q() * 0.4), 0.09, q()); } },
    pasang() {
      for (const [k, R] of petak) {
        const lapis = k.split(",")[0], m = new THREE.Mesh(R.geometri(lapis === "rendah" ? 1 : -1), lapis === "rendah" ? rendah : tinggi);
        if (lapis === "rendah") m.renderOrder = 3;
        m.castShadow = lapis === "tinggi"; m.receiveShadow = true; m.customDepthMaterial = bayang; m.matrixAutoUpdate = false; scene.add(m);
        m.onBeforeShadow = () => m.geometry.setDrawRange(...m.geometry.userData.bayang); m.onAfterShadow = () => m.geometry.setDrawRange(0, m.geometry.userData.bayang[0]);
      }
      petak.clear();
    },
  };
}
