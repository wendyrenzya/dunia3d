# Dunia 3D di Browser

Kota kecil 3D yang berjalan langsung di browser HP dan desktop. Dibuat dengan Three.js, tanpa proses build dan tanpa game engine.

Coba langsung: https://wendyrenzya.github.io/dunia3d/

![Jalan dan rumah](docs/rumah.jpg)

| Halte dan gereja | Pasar |
|---|---|
| ![Halte dan gereja](docs/halte.jpg) | ![Pasar](docs/pasar.jpg) |

## Menjalankan

```
python3 -m http.server 8000
```

Buka `http://localhost:8000`, lalu ketuk tanah untuk berjalan.

## Isi teknis

| Bagian | Cara kerja | Berkas |
|---|---|---|
| Tanah | Rumput, aspal, paving, pasir, dan tanah dicampur di shader menurut jenis petak | `game/tanah.mjs` |
| Tanaman | Digabung per petak dunia agar ringan, daun menghadap kamera | `game/tumbuhan.mjs`, `game/tata.mjs` |
| Karakter tertutup | Siluet dan garis tepi memakai stencil buffer | `game/siluet.mjs` |
| Bangunan menghalangi | Penghalang dilubangi di sekitar karakter saat berhenti | `main.js` |
| Tampilan layar | Tilt-shift, bloom, dan tone mapping dalam satu shader | `main.js` |
| Air | Laut dan kolam memakai shader sendiri | `main.js` |
| Model bangunan | Disusun dan dipanggang cahayanya oleh skrip Python di Blender | `tools/blender/bangun.py` |
| Tekstur tanah dan daun | Dibuat oleh skrip Python | `tools/blender/tanah.py`, `tools/blender/tanaman.py` |

## Aset dan kredit

- [Three.js](https://threejs.org) (termasuk GLTFLoader dan BufferGeometryUtils), lisensi MIT
- [meshoptimizer](https://github.com/zeux/meshoptimizer), lisensi MIT
- Model karakter: dirakit dari contoh VRoid Studio, CC0 (lihat `models/peta/LISENSI.md`)
- Lampu jalan: Quaternius, CC0 (lihat `models/world/LISENSI.md`)
- Gambar rumput, kebun, dan kolam di `assets/gen/` dibuat dengan generator gambar AI

Dibuat oleh Renzy.

## Lisensi

Kode di repo ini berlisensi MIT. Pustaka dan model pihak ketiga mengikuti lisensinya masing-masing (lihat berkas LISENSI.md).
