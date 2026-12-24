// Bangunan dan benda 3D di peta. Model dan tekstur dibuat tools/blender/bangun.py.
import * as THREE from "../lib/three.module.min.js";
import { GLTFLoader } from "../lib/GLTFLoader.js";
import { BENDA_DUNIA, TIANG, KABEL, MW, MH, M, alasAt, ROAD, GRASS } from "./peta.mjs";

const loader = new GLTFLoader(), texLoader = new THREE.TextureLoader(), cache = {};
let saring;                                       // penyaring bahan: melubangi bangunan yang menutupi pemimpin
// model: [{ geo, mat }]. Cahaya langit dan bayangan sela sudah terpanggang di tekstur. Bagian "nyala" (jendela, lampu) tidak terpengaruh cahaya.
function model(nama) {
  return (cache[nama] ??= (async () => {
    const [g, t] = await Promise.all([loader.loadAsync(`./models/dunia/${nama}.glb`), texLoader.loadAsync(`./models/dunia/${nama}.webp`)]);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const out = [];
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const nyala = o.material.name === "nyala";
      const mat = nyala ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.12, 0.95) }) : new THREE.MeshLambertMaterial({ map: t });
      mat.onBeforeCompile = saring;
      out.push({ geo: o.geometry, mat });
    });
    return out;
  })());
}
async function pasang(nama) {
  const g = new THREE.Group();
  for (const { geo, mat } of await model(nama)) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}

// tembus: pengubah shader bahan (lihat main.js).
export function createDunia({ scene, tembus }) {
  saring = tembus;
  const apung = [];
  async function benda(b) {
    const g = await pasang(b.m), [gx, gz] = b.geser || [0, 0];
    g.position.set(b.x + b.w / 2 + gx, 0, b.y + b.d / 2 + gz); g.rotation.y = b.putar || 0;
    if (b.apung) apung.push(g);
    scene.add(g);
  }
  // dermaga: potongan 2 x 1 di sepanjang jalur kayu
  async function dermaga() {
    const bag = await model("dermaga"), n = 10, o = new THREE.Object3D();
    for (const { geo, mat } of bag) { const m = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { o.position.set(31, -0.2, 48.5 + i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.receiveShadow = true; scene.add(m); }
  }
  // batu tepi jalan: balok rendah di batas aspal dan rumput
  function tepiJalan() {
    const L = [], o = new THREE.Object3D();
    for (let y = -4; y < MH; y++) for (let x = -M; x < MW + M; x++) if (alasAt(x, y) === ROAD) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (alasAt(x + dx, y + dy) !== ROAD) L.push([x + 0.5 + dx * 0.53, y + 0.5 + dy * 0.53, dx !== 0, alasAt(x + dx, y + dy) === GRASS ? 1 : 0.55]);
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.12, 0.1, 0.12), new THREE.MeshLambertMaterial({ color: "#c9c4b8" }), L.length);
    L.forEach(([x, z, tegak, t], i) => { o.position.set(x, 0.05 * t, z); o.rotation.y = tegak ? Math.PI / 2 : 0; o.scale.set(1, t, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.receiveShadow = m.castShadow = true; scene.add(m);
  }
  // kabel listrik: tiga kabel melendut di antara tiang, digabung jadi satu mesh
  let kabelListrik;
  function kabel() {
    const p = [], ix = [], N = 9, ujung = ([x, y, r = 0], [ox, h]) => new THREE.Vector3(x + 0.5 + ox * Math.cos(r), h, y + 0.5 - ox * Math.sin(r));
    for (const jalur of KABEL) for (let i = 1; i < jalur.length; i++) for (const s of [[-0.75, 4.96], [0.75, 4.96], [0.5, 5.36]]) {
      const a = ujung(TIANG[jalur[i - 1]], s), b = ujung(TIANG[jalur[i]], s), d = a.distanceTo(b), sx = -(b.z - a.z) / d, sz = (b.x - a.x) / d, n = p.length / 3;
      for (let k = 0; k <= N; k++) { const t = k / N, q = a.clone().lerp(b, t); q.y -= 4 * t * (1 - t) * d * 0.045; for (const [u, v] of [[0.011, -0.007], [-0.011, -0.007], [0, 0.013]]) p.push(q.x + sx * u, q.y + v, q.z + sz * u); }
      for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) { const e = n + k * 3 + j, f = n + k * 3 + (j + 1) % 3; ix.push(e, f, e + 3, f, f + 3, e + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    kabelListrik = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#2c2636", side: THREE.DoubleSide })); kabelListrik.castShadow = true; scene.add(kabelListrik);
  }
  return {
    async muat() {
      tepiJalan(); kabel();
      await Promise.all([...BENDA_DUNIA.map(benda), dermaga()]);
    },
    update(t) { apung.forEach((g, i) => { g.position.y = 0.04 + Math.sin(t * 1.3 + i * 2) * 0.05; g.rotation.z = Math.sin(t * 1.1 + i) * 0.03; }); },
  };
}
