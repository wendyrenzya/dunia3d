// Tokoh di peta jelajah: karakter 3D dari model jadi buatan artis. 
// Model: contoh resmi VRoid Studio (pixiv), lisensi CC0 tertulis di metadata tiap file. Lihat models/peta/LISENSI.md.
//  Di sini: memuat model serta menggerakkan jalan, napas, bicara, dan kedip.
import * as THREE from "../lib/three.module.min.js";
import { GLTFLoader } from "../lib/GLTFLoader.js";
import { MeshoptDecoder } from "../lib/meshopt_decoder.module.js";

// tint: warna pengali untuk bahan yang namanya mengandung kata kunci
// morph: nomor target morf wajah dari file VRM asli (data VRM hilang saat file diperkecil)
// face: ekspresi tetap (nama morf: bobot); hunch: bungkuk (radian), langkahnya ikut memendek; tongkat: tangan kanan bertumpu pada tongkat
const M10 = { blink: 10, eyeJoy: 13, mthFun: 29, brwSorrow: 6, mthA: 23 };
const CHARS = {
  pejalan: { height: 1.66, morph: M10 },
};

const REDAM = new THREE.Color(0.42, 0.36, 0.35);      // bahan tokoh tidak kena cahaya; diredam agar tidak memutih setelah efek layar
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);   // geometri model dikompres meshopt

export async function loadTokoh(key) {
  const o = CHARS[key], gltf = await loader.loadAsync(`./models/peta/${key}.glb`), model = gltf.scene;
  const B = {}, done = new Set();
  model.traverse((n) => {
    if (n.isBone) B[n.name.replace("J_Bip_", "")] = n;
    if (!n.isMesh) return;
    n.frustumCulled = false; n.castShadow = true;
    const m = n.material;
    if (done.has(m)) return;
    done.add(m);
    for (const k in o.tint || {}) if (m.name.includes(k)) m.color.set(o.tint[k]);
    m.color.multiply(REDAM);
  });
  const box = new THREE.Box3().setFromObject(model), s = o.height / (box.max.y - box.min.y);
  const root = new THREE.Group(), pivot = new THREE.Group();
  pivot.rotation.y = Math.PI;                       // model VRM menghadap -Z, permainan memakai +Z sebagai depan
  pivot.scale.setScalar(s); pivot.position.y = -box.min.y * s;
  pivot.add(model); root.add(pivot);

  // wajah: semua potongan mesh yang punya target morf
  const faces = [], mo = o.morph;
  model.traverse((n) => { if (n.isMesh && n.morphTargetInfluences && n.morphTargetInfluences.length > mo.blink) faces.push(n); });
  const setFace = (closed) => {
    for (const f of faces) {
      const w = f.morphTargetInfluences;
      for (const k in o.face || {}) w[mo[k]] = o.face[k] * (k === "eyeJoy" && closed ? 0 : 1);
      w[mo.blink] = closed ? 1 : 0;
      w[mo.mthA] = st.bicara ? 0.35 + 0.35 * Math.sin(st.t * 22) : 0;
    }
  };
  let tongkat = null;
  if (o.tongkat) {
    const bahan = new THREE.MeshStandardMaterial({ color: "#6b4326", roughness: 0.6 });
    tongkat = new THREE.Group();
    const batang = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 1, 8).translate(0, -0.5, 0), bahan), gagang = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.016, 8, 14, Math.PI).rotateY(Math.PI / 2), bahan);
    gagang.position.z = -0.045; tongkat.add(batang, gagang); root.add(tongkat);
    for (const m of tongkat.children) m.castShadow = true;
    tongkat.batang = batang;
  }

  for (const k of ["L_UpperArm", "R_UpperArm"]) B[k].rotation.order = "XZY";   // turunkan lengan dulu, lalu ayun
  const hipY = B.C_Hips.position.y, hunch = o.hunch || 0;
  const st = { angkat: 0, keAngkat: 0, bicara: false, senang: false, phase: 0, blink: 1 + Math.random() * 3, t: Math.random() * 10, walk: 0 };
  const STRIDE = 1.1 * (1 - hunch);
  // dist: jarak tempuh frame ini (satuan tile). moving: sedang berjalan.
  function update(dt, dist = 0, moving = false) {
    st.t += dt;
    st.walk += ((moving ? 1 : 0) - st.walk) * Math.min(1, dt * 10);
    st.phase += dist / STRIDE;
    st.angkat += (st.keAngkat - st.angkat) * Math.min(1, dt * 9);
    const isyarat = st.bicara ? 1 : 0, ganti = Math.sin(st.t * 2.1);                         // tangan bergantian bergerak saat bicara
    const w = st.walk * (1 - hunch), p = st.phase * Math.PI * 2;
    for (const [sd, side] of [["L", 1], ["R", -1]]) {
      const ph = p + (side > 0 ? 0 : Math.PI), sw = Math.sin(ph);
      B[sd + "_UpperLeg"].rotation.x = (sw * 0.5 + 0.08) * w;
      B[sd + "_LowerLeg"].rotation.x = -(0.1 + Math.max(0, Math.cos(ph)) * 0.9) * w;       // lutut menekuk saat kaki diayun ke depan
      B[sd + "_Foot"].rotation.x = -sw * 0.15 * w;
      B[sd + "_UpperArm"].rotation.z = side * (1.3 + Math.sin(st.t * 1.6) * 0.012 - 2 * st.angkat - 0.15 * isyarat * Math.max(0, ganti * side));
      B[sd + "_UpperArm"].rotation.x = -sw * 0.45 * w;
      B[sd + "_LowerArm"].rotation.y = -side * (0.12 + hunch + (0.2 + Math.max(0, -sw) * 0.35) * w + isyarat * Math.max(0, ganti * side) * (1.3 + Math.sin(st.t * 6) * 0.2));
    }
    if (tongkat) { B.R_UpperArm.rotation.x = 0.24 + Math.sin(p) * 0.12 * w; B.R_UpperArm.rotation.z = -1.22; B.R_LowerArm.rotation.y = 0.75; }
    B.C_Hips.position.y = hipY + (Math.abs(Math.sin(p)) * 0.02 - 0.015) * w;
    B.C_Hips.rotation.y = Math.sin(p) * 0.08 * w;
    B.C_Spine.rotation.x = -hunch - 0.05 * w + Math.sin(st.t * 1.6) * 0.012;                 // bungkuk, condong saat jalan, napas
    B.C_Neck.rotation.x = hunch * 0.7;
    B.C_Head.rotation.z = Math.sin(st.t * 0.7) * 0.03 * (1 - w);
    B.C_Head.rotation.y = -B.C_Hips.rotation.y;
    B.C_Head.rotation.x = isyarat * Math.sin(st.t * 6) * 0.05;
    if (tongkat) {                                    // gagang di telapak, ujung bawah di tanah
      root.worldToLocal(B.R_Hand.getWorldPosition(tongkat.position)); tongkat.position.z += 0.05;
      tongkat.batang.scale.y = tongkat.position.y;
    }
    st.blink -= dt;
    const closed = st.blink < 0.12 || st.senang ? 1 : 0;
    setFace(closed);
    if (st.blink < 0) st.blink = 2.2 + Math.random() * 3;
  }
  update(0);
  return { root, update, key, angkat(a) { st.keAngkat = a ? 1 : 0; }, senang(a) { st.senang = a; }, bicara(a) { st.bicara = a; } };
}
