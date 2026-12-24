// Letak tanaman di dunia: pohon di tile-nya, hutan di pinggir, semak dan bunga di kaki bangunan, rumput di tepi jalan dan pohon.
import { MW, MH, M, GRASS, HOUSE, TREE, FOREST, PALM, ROAD, PAVING, SAND, BENDA, BENDA_DUNIA, tileAt, alasAt } from "./peta.mjs";

export function tataTanaman(T, hash) {
  const u = (h, geser) => ((h >>> geser) % 128) / 128, dalam = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
  const hijau = (h) => { const a = u(h, 5); return [1.55 + a * 0.45, 1.95, 1.25 - a * 0.3]; };      // hijau segar sampai kekuningan
  const rumpun = (x, y, s, h) => T.helai(h % 2 ? "rumput1" : "rumput2", x, y, s, hijau(h), h % 3 ? 1 : -1);
  const bunga = (x, y, s, h, jenis) => T.helai(jenis, x, y, s, [1.6, 1.6, 1.5], h % 2 ? 1 : -1);
  for (let y = -M; y < MH + M; y++) for (let x = -M; x < MW + M; x++) {
    const t = tileAt(x, y), h = hash(x, y, 77), n = h % 100, benih = h % 100000;
    if (t === TREE) {
      const s = 0.98 + u(h, 8) * 0.16;
      T.tanam(n < 46 ? "rindang" : n < 82 ? "ketapang" : "flamboyan", x + 0.5, y + 0.6, s, benih);
      for (let i = 0; i < 5; i++) { const q = hash(x, y, 200 + i), a = i * 1.26 + u(q, 4), d = 0.45 + u(q, 12) * 0.6; rumpun(x + 0.5 + Math.cos(a) * d, y + 0.6 + Math.sin(a) * d, 0.55 + u(q, 20) * 0.3, q); }
      if (n % 3 === 0) T.batu(x + 0.05 + u(h, 14) * 0.9, y + 1.0, 1.1, h);
    } else if (t === PALM) {
      if (y < 46 && n < 30) T.tanam("pisang", x + 0.5, y + 0.55, 1.15, benih); else T.tanam("kelapa", x + 0.5, y + 0.6, 1.02, benih);
      if (alasAt(x, y) === GRASS) for (let i = 0; i < 3; i++) { const q = hash(x, y, 220 + i); rumpun(x + 0.15 + u(q, 4) * 0.7, y + 0.45 + u(q, 12) * 0.5, 0.6, q); }
    } else if (t === FOREST) {
      const jauh = !dalam(x, y), px = x + 0.5 + (u(h, 4) - 0.5) * 0.6, py = y + 0.5 + (u(h, 11) - 0.5) * 0.6, s = 0.95 + u(h, 15) * 0.35, j = (h >>> 20) % 100;
      if (n < 58) T.tanam(j < 46 ? "rindang" : j < 76 ? "ketapang" : j < 92 ? "kelapa" : j < 97 ? "pisang" : "flamboyan", px, py, s, benih, { sederhana: true, bayang: !jauh });
      else if (!jauh) T.tanam("semak", px, py, 1.25 * s, benih, { varian: j < 55 ? "rindang2" : j < 80 ? "bugenvil" : "melati" });
      if (!jauh) { T.tanam("pakis", x + (x ? 0.1 : 0.9), y + (y ? u(h, 9) : 0.95), 0.9 + u(h, 13) * 0.4, benih); }
    } else if (t === GRASS) {
      const sisi = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => tileAt(x + a, y + b));
      sisi.forEach((q, i) => {                             // tepi: hutan berpakis, dinding bersemak, pinggir jalan berumput
        const g = hash(x * 4 + i, y, 91), [a, b] = [[-1, 0], [1, 0], [0, -1], [0, 1]][i], ex = (k, d) => (a ? [x + 0.5 + a * d, y + k] : [x + k, y + 0.5 + b * d]);
        if (q === FOREST && g % 3) T.tanam("pakis", ...ex(u(g, 6), 0.42), 0.75 + u(g, 14) * 0.4, g % 9999);
        else if (q === HOUSE && i !== 3) { if (g % 100 < 42) T.tanam("semak", ...ex(0.3 + u(g, 6) * 0.4, 0.3), 0.62 + u(g, 14) * 0.2, g % 9999, { sederhana: true, varian: ["rindang2", "melati", "bugenvil"][g % 3] }); else if (g % 100 < 80) bunga(...ex(0.2 + u(g, 6) * 0.6, 0.32), 0.72, g, g % 2 ? "bunga1" : "bunga2"); }
        else if ((q === ROAD || q === PAVING || q === BENDA) && g % 100 < 62) for (let k = 0; k < 2; k++) { const f = hash(g, k, 92); rumpun(...ex(u(f, 5), 0.32 + u(f, 13) * 0.1), 0.42 + u(f, 20) * 0.22, f); }
      });
      // padang: rumpun mengelompok mengikuti derau lebar, sebagian disertai bunga
      const L = Math.sin(x * 0.61 + Math.sin(y * 0.43) * 1.7) + Math.sin(y * 0.57 + x * 0.21) + (u(h, 7) - 0.5);
      for (let i = 0; i < (L > 0.9 ? 3 : L > 0 ? 1 : n < 25 ? 1 : 0); i++) { const q = hash(x, y, 240 + i); rumpun(x + u(q, 3), y + u(q, 11), 0.42 + u(q, 19) * 0.32, q); }
      if (L > 1.0 && n < 50 || n < 3) for (let i = 0; i < 2; i++) { const q = hash(x, y, 260 + i); bunga(x + u(q, 3), y + u(q, 11), 0.6 + u(q, 19) * 0.2, q, L > 1.4 ? "bunga2" : "bunga1"); }
      if (n === 60 || n === 61) T.batu(x + 0.3 + u(h, 9) * 0.4, y + 0.4, 0.9, h);
    } else if (t === SAND && dalam(x, y) && y > 47) {
      if (n < 9) T.batu(x + 0.5, y + 0.4 + u(h, 9) * 0.5, 0.75, h);
      else if (y < 50 && n < (y === 48 ? 38 : 16)) for (let i = 0; i < 2; i++) rumpun(x + u(h, 6 + i * 5), y + u(h, 13 - i * 4) * 0.7, 0.55 + u(h, 20) * 0.25, h);
    }
  }
  // kolam: alang-alang dan bunga di sekeliling, batu di tepinya
  for (let i = 0; i < 30; i++) { const h = hash(i, 5, 93), a = i / 30 * Math.PI * 2 + u(h, 4) * 0.12, x = 15.5 + Math.cos(a) * 2.95, y = 26 + Math.sin(a) * 1.82; if (h % 10 < 7) rumpun(x, y, 0.6 + u(h, 9) * 0.35, h); else bunga(x, y, 0.75, h, "bunga2"); if (h % 4 === 0) T.batu(x, y, 1.05, h); }
  for (const [x, y, r] of [[14.2, 25.3, 0.4], [16.6, 25.1, -0.6], [17.1, 26.4, 0.9], [14.0, 26.7, 0.1]]) T.teratai(x, y, 0.95, r);
  // bak bunga di pasar dan tepi pantai
  for (const [i, b] of BENDA_DUNIA.filter((q) => q.m === "pot_bunga").entries()) T.tanam("semak", b.x + 0.5, b.y + 0.5, 0.92, i * 53 + 5, { y: 0.4, varian: ["bugenvil", "melati", "flamboyan"][i % 3] });
  // kebun: sayuran berbaris di bedengan
  for (const [x0, y0] of [[3, 10], [38, 23], [43, 23]]) for (let b = 0; b < 2; b++) for (let i = 0; i < 9; i++) { const h = hash(x0 + i, y0 + b, 94); T.tanam("semak", x0 + 0.42 + i * 0.395, y0 + 0.52 + b * 0.98, 0.34 + u(h, 6) * 0.08, h % 9999, { sederhana: true, bayang: false, varian: b ? "ketapang2" : "rindang2" }); }
  // semak di bukit terowongan. Titik dan ketinggiannya mengikuti bukit di tools/blender/bangun.py
  for (const b of BENDA_DUNIA) if (b.m === "terowongan") for (const [i, [x, z, y, s]] of [[-3.1, 1.9, 3.1, 1.3], [-1.6, 2.3, 3.75, 1.0], [0.3, 2.35, 3.8, 0.95], [1.9, 2.15, 3.7, 1.1], [3.4, 1.8, 3.0, 1.35], [-2.3, 0.6, 3.9, 1.5], [0.5, 0.8, 4.3, 1.7], [2.8, 0.4, 3.75, 1.45], [-4.3, 1.2, 1.7, 1.2], [4.4, 1.0, 1.6, 1.25], [-0.9, -0.6, 4.2, 1.6], [1.7, -0.9, 4.0, 1.5]].entries()) T.tanam("semak", b.x + b.w / 2 + x, b.y + b.d / 2 + z, s, i * 37 + b.x, { y: y - 0.12, varian: ["rindang2", "rindang2", "bugenvil", "melati"][i % 4] });
  T.pasang();
}
