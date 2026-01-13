DVTEAM MLM BAGAN — ONLINE VIEWER (GRATIS, VIEW-ONLY)

Isi folder ini:
- index.html  : halaman viewer (publik)
- app.js      : script (mode publik/view-only, auto-load data.json)
- styles.css  : styling
- data.json   : data jaringan (settings + members)

Cara publish gratis (GitHub Pages):
1) Buat repository GitHub baru (mis: dvteam-bagan-online)
2) Upload 4 file di atas ke repo (root)
3) Buka Settings → Pages
   - Source: Deploy from a branch
   - Branch: main / root
4) Tunggu deploy, lalu buka link Pages yang diberikan GitHub.

Cara update data:
1) Di aplikasi offline kamu, Export JSON terbaru.
2) Rename file export jadi: data.json
3) Replace file data.json di repo GitHub (upload yang baru).
4) Refresh halaman online (Ctrl+F5).

Catatan:
- Versi ini sengaja menonaktifkan login & fitur admin di web, agar publik hanya bisa melihat bagan.
- Panel input/edit tetap ada di HTML tapi disembunyikan lewat CSS (role-member).