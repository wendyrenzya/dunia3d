// Siluet karakter saat tertutup pohon atau bangunan: isi samar dan garis tepi terang.
// Karakter menandai pikselnya yang terlihat di stencil. Siluet hanya digambar di piksel yang kalah kedalaman dan belum ditandai.
import * as THREE from "../lib/three.module.min.js";

export const tebalGaris = { value: new THREE.Vector2() };      // tebal garis tepi dalam satuan clip, mengikuti ukuran layar
const MUNDUR = "0.4";                             // penghalang harus lebih dekat sejauh ini (tile), supaya kaki di tepi trotoar tidak ikut
function bahan(warna, alfa, garis) {
  const m = new THREE.MeshBasicMaterial({ color: warna, transparent: true, opacity: alfa, fog: false, depthWrite: false, depthFunc: THREE.GreaterDepth,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTebal = tebalGaris;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec2 uTebal;").replace("#include <project_vertex>", `#include <project_vertex>
      vec4 maju = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + ${MUNDUR}, 1.0);
      gl_Position.z = maju.z / maju.w * gl_Position.w;
      ${garis ? "#ifdef USE_SKINNING\n gl_Position.xy += normalize(transformedNormal.xy + 1e-5) * uTebal * gl_Position.w;\n #endif" : ""}`);
  };
  m.customProgramCacheKey = () => "siluet" + garis;
  return m;
}
const ISI = bahan("#2a2350", 0.42, false), GARIS = bahan("#fff0c4", 0.9, true);

// Hasil: fungsi tampil(ya).
export function pasangSiluet(root) {
  const asli = [], baru = [];
  root.traverse((n) => { if (n.isMesh && n.material.visible) asli.push(n); });
  for (const n of asli) {
    if (!n.geometry.attributes.normal) n.geometry.computeVertexNormals();      // model peta tidak menyimpan arah permukaan, garis tepi memerlukannya
    n.renderOrder = 4;                             // setelah semua penghalang, supaya stencil hanya berisi piksel yang benar-benar terlihat
    Object.assign(n.material, { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
    for (const [m, urut] of [[ISI, 8], [GARIS, 9]]) {
      const s = n.isSkinnedMesh ? new THREE.SkinnedMesh(n.geometry, m) : new THREE.Mesh(n.geometry, m);
      if (n.isSkinnedMesh) { s.bindMode = n.bindMode; s.bind(n.skeleton, n.bindMatrix); }
      s.morphTargetInfluences = n.morphTargetInfluences; s.morphTargetDictionary = n.morphTargetDictionary;
      s.position.copy(n.position); s.quaternion.copy(n.quaternion); s.scale.copy(n.scale);
      s.renderOrder = urut; s.frustumCulled = false; n.parent.add(s); baru.push(s);
    }
  }
  return (ya) => { for (const s of baru) s.visible = ya; };
}
