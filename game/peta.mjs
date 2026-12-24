// Peta dunia. Data dan logika murni, tanpa DOM dan tanpa 3D. Satuan: tile.
// Dunia luar menempati 0..MW-1, 0..MH-1.
export const MW = 52, MH = 62, M = 8;             // M: lebar pemandangan di luar peta
export const GRASS = 0, ROAD = 1, HOUSE = 2, TREE = 3, WATER = 4, FOREST = 5, PALM = 6, LAMP = 7, FIELD = 8, PAVING = 9, SAND = 10, SEA = 11, DOCK = 12, BENDA = 13, FLOOR = 14, KELUAR = 15, VOID = 16, LUAR = 17;
const JALAN = new Set([GRASS, ROAD, PAVING, SAND, DOCK, FLOOR, KELUAR]);

const map = Array.from({ length: MH }, () => new Array(MW).fill(GRASS));
const fill = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j][i] = t; };
const put = (t, pts) => pts.forEach(([x, y]) => { map[y][x] = t; });

// ---------------------------------------------------------------- tanah
fill(0, 48, MW, 5, SAND); fill(0, 53, MW, MH - 53, SEA);
fill(0, 0, MW, 1, FOREST); fill(0, 0, 1, 46, FOREST); fill(MW - 1, 0, 1, 46, FOREST);
fill(9, 0, 2, 46, ROAD); fill(34, 0, 2, 46, ROAD);                       // jalan utara-selatan
fill(0, 20, MW, 2, ROAD); fill(0, 40, MW, 2, ROAD);                      // jalan barat-timur
fill(0, 46, MW, 2, PAVING);                                              // trotoar tepi pantai
fill(20, 23, 13, 7, PAVING); fill(33, 25, 1, 2, PAVING);                 // pasar
fill(30, 48, 2, 10, DOCK);
const lorong = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (map[j][i] === GRASS) map[j][i] = PAVING; };
lorong(4, 7, 12, 1); lorong(23, 8, 11, 1); lorong(26, 17, 1, 3); lorong(36, 9, 5, 1); lorong(36, 16, 9, 1);
lorong(36, 29, 9, 1); lorong(36, 37, 6, 1); lorong(5, 38, 4, 1); lorong(12, 39, 20, 1); lorong(46, 6, 1, 3); lorong(40, 9, 7, 1); lorong(36, 24, 2, 1);
fill(13, 24, 5, 4, WATER);
fill(3, 10, 4, 2, FIELD); fill(38, 23, 4, 2, FIELD); fill(43, 23, 4, 2, FIELD);
const LINTAS = [20, 21, 40, 41], diLuar = (x, y) => (x <= 0 || x >= MW - 1) && LINTAS.includes(y);   // jalan yang berlanjut keluar peta
const dasar = map.map((r) => r.slice());                                 // jenis tanah di bawah pohon, lampu, dan benda
export const alasAt = (x, y) => (x >= 0 && y >= 0 && x < MW && y < MH ? dasar[y][x] : diLuar(x, y) || (y < 0 && y > -5 && [9, 10, 34, 35].includes(x)) ? ROAD : tileAt(x, y));
put(TREE, [[2, 13], [3, 15], [15, 12], [17, 14], [16, 17], [2, 17], [6, 28], [17, 19], [20, 2], [31, 3], [29, 6], [20, 11], [22, 15], [31, 13], [31, 17], [21, 18], [41, 2], [49, 9], [48, 17], [37, 19], [49, 13],
  [19, 31], [24, 32], [28, 33], [31, 31], [15, 32], [18, 34], [2, 32], [6, 33], [49, 27], [47, 37], [43, 35], [37, 31], [49, 32], [3, 43], [6, 44], [17, 43], [38, 43], [45, 43], [49, 43]]);
put(PALM, [[8, 14], [12, 14], [1, 24], [4, 25], [12, 29], [18, 23], [7, 16], [14, 17], [2, 28], [33, 6], [36, 4], [43, 20 - 1], [19, 38], [33, 33], [36, 26], [2, 49], [6, 50], [14, 49], [18, 51], [24, 49], [34, 50], [38, 49], [44, 51], [48, 49], [28, 44], [41, 44]]);
put(LAMP, [[8, 6], [11, 19], [8, 22], [33, 10], [33, 19], [36, 22], [22, 19], [44, 19], [19, 26], [33, 29], [8, 37], [11, 42], [21, 39 - 1], [33, 39], [36, 42], [45, 39], [4, 45], [16, 45], [22, 45], [29, 45], [39, 45], [47, 45]]);

// ---------------------------------------------------------------- bangunan dan benda
// tiang listrik [x, y, putar] dan jalur kabelnya (nomor tiang)
export const TIANG = [[8, 12], [8, 24], [8, 30], [11, 34], [11, 43], [20, 42, Math.PI / 2], [28, 42, Math.PI / 2], [36, 44], [44, 42, Math.PI / 2], [33, 3], [33, 14], [31, 22], [36, 34], [20, 22, Math.PI / 2], [42, 22, Math.PI / 2], [49, 22, Math.PI / 2]];
export const KABEL = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 11, 12, 7], [1, 13, 11, 14, 15]];
// m: model di models/dunia, x y w d: tapak, putar: arah hadap (radian), pintu: kolom pintu dari kiri tapak
export const BENDA_DUNIA = [
  { m: "terowongan", x: 5, y: -5, w: 10, d: 6, tinggi: 4.4 },
  { m: "terowongan", x: 30, y: -5, w: 10, d: 6, tinggi: 4.4 },
  { m: "rumah_a", x: 3, y: 4, w: 4, d: 3, pintu: 2, tinggi: 3.6 },
  { m: "rumah_b", x: 13, y: 4, w: 4, d: 3, pintu: 1, tinggi: 3.6 },
  { m: "rumah_c", x: 22, y: 4, w: 5, d: 4, pintu: 3, tinggi: 5.6 },
  { m: "gereja", x: 24, y: 11, w: 5, d: 6, pintu: 2, tinggi: 6 },
  { m: "rumah_panggung", x: 38, y: 5, w: 5, d: 4, pintu: 2, tinggi: 5 },
  { m: "menara", x: 46, y: 4, w: 2, d: 2, tinggi: 6 },
  { m: "rumah_b", x: 37, y: 13, w: 4, d: 3, pintu: 1, tinggi: 3.6 },
  { m: "rumah_a", x: 43, y: 13, w: 4, d: 3, pintu: 2, tinggi: 3.6 },
  { m: "rumah_a", x: 43, y: 26, w: 4, d: 3, pintu: 2, tinggi: 3.6 },
  { m: "rumah_c", x: 38, y: 33, w: 5, d: 4, pintu: 3, tinggi: 5.6 },
  { m: "rumah_b", x: 4, y: 35, w: 4, d: 3, pintu: 1, tinggi: 3.6 },
  { m: "rumah_a", x: 13, y: 36, w: 4, d: 3, pintu: 2, tinggi: 3.6 },
  { m: "toko", x: 23, y: 36, w: 5, d: 3, pintu: 2, tinggi: 3.6 },
  { m: "warung", x: 30, y: 37, w: 3, d: 2, tinggi: 2.8 },
  { m: "pos_ronda", x: 13, y: 43, w: 2, d: 2, tinggi: 3 },
  { m: "gudang", x: 23, y: 43, w: 5, d: 3, pintu: 2, tinggi: 3.8 },
  { m: "kios", x: 21, y: 24, w: 2, d: 1, tinggi: 2.2 }, { m: "kios_ikan", x: 25, y: 24, w: 2, d: 1, tinggi: 2.2 },
  { m: "kios", x: 29, y: 24, w: 2, d: 1, tinggi: 2.2 }, { m: "kios_ikan", x: 21, y: 28, w: 2, d: 1, tinggi: 2.2 }, { m: "kios", x: 25, y: 28, w: 2, d: 1, tinggi: 2.2 }, { m: "kios", x: 29, y: 28, w: 2, d: 1, tinggi: 2.2 },
  { m: "sumur", x: 46, y: 33, w: 1, d: 1, tinggi: 2 },
  { m: "motor", x: 7, y: 5, w: 1, d: 1, geser: [0.2, 0], tinggi: 1.1 },
  { m: "mikrolet", x: 36, y: 38, w: 3, d: 1, tinggi: 1.7 }, { m: "mikrolet", x: 11, y: 22, w: 1, d: 1, sembunyi: true },
  { m: "perahu", x: 40, y: 50, w: 4, d: 2, tinggi: 1 },
  { m: "perahu", x: 33, y: 54, w: 4, d: 2, apung: 0.05 }, { m: "perahu", x: 22, y: 55, w: 4, d: 2, apung: 0.05, putar: 0.2 },
  { m: "papan_nama", x: 12, y: 19, w: 1, d: 1, tinggi: 1.4 },
  { m: "papan_nama", x: 33, y: 45, w: 1, d: 1, tinggi: 1.4 },
  ...[[12, 27], [12, 25], [24, 26], [28, 26], [7, 46], [19, 46], [37, 46], [44, 46]].map(([x, y]) => ({ m: "bangku", x, y, w: 1, d: 1 })),
  ...TIANG.map(([x, y, putar]) => ({ m: "tiang_listrik", x, y, w: 1, d: 1, putar })),
  { m: "halte", x: 29, y: 19, w: 3, d: 1, tinggi: 2.4 },
  { m: "gerobak", x: 23, y: 31, w: 2, d: 1, tinggi: 1.9 }, { m: "gerobak", x: 36, y: 43, w: 2, d: 1, tinggi: 1.9 },
  ...[[17, 10], [28, 4], [45, 31]].map(([x, y]) => ({ m: "jemuran", x, y, w: 2, d: 1 })),
  ...[[17, 6], [47, 14], [12, 37]].map(([x, y]) => ({ m: "sepeda", x, y, w: 1, d: 1 })),
  ...[[12, 6], [32, 10], [28, 37], [36, 30]].map(([x, y]) => ({ m: "tempat_sampah", x, y, w: 1, d: 1 })),
  ...[[8, 19], [36, 19], [36, 39], [33, 42]].map(([x, y]) => ({ m: "rambu", x, y, w: 1, d: 1 })),
  ...[[20, 23], [32, 23], [20, 29], [32, 29], [13, 46], [26, 46], [41, 46]].map(([x, y]) => ({ m: "pot_bunga", x, y, w: 1, d: 1 })),
  ...[[11, 49], [21, 50], [45, 49]].map(([x, y]) => ({ m: "payung_pantai", x, y, w: 2, d: 2 })),
  ...[[36, 51], [6, 51]].map(([x, y]) => ({ m: "jala_ikan", x, y, w: 2, d: 1 })),
  ...[[32, 24], [32, 27], [28, 45], [22, 44]].map(([x, y]) => ({ m: "krat", x, y, w: 1, d: 1 })),
  ...[[32, 28], [22, 43], [33, 49]].map(([x, y]) => ({ m: "tong", x, y, w: 1, d: 1 })),
  ...[[1, 52], [10, 52], [27, 51], [49, 52], [18, 28], [12, 23]].map(([x, y]) => ({ m: "batu", x, y, w: 1, d: 1 })),
].filter((b) => !b.sembunyi);

for (const b of BENDA_DUNIA) if (b.y < 53) fill(b.x, Math.max(0, b.y), b.w, b.d + Math.min(0, b.y), b.pintu != null ? HOUSE : BENDA);
for (const y of LINTAS) map[y][0] = map[y][MW - 1] = LUAR;

export const tileAt = (x, y) => {
  if (x >= 0 && y >= 0 && x < MW && y < MH) return map[y][x];
    if (diLuar(x, y)) return LUAR;
  if (y < 0 && BENDA_DUNIA.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.d)) return BENDA;
  return y >= 53 ? SEA : y >= 46 ? SAND : FOREST;
};
export const bisaDilalui = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && JALAN.has(tileAt(x, y));
