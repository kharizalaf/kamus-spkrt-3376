# Kamus SPKRT 2027 Kota Tegal (3376) — Web App PWA v2.0

Paket lengkap **siap online & offline** untuk dijalankan di **GitHub Pages** (`https://kharizalaf.github.io/kamus-spkrt-3376/`) atau hosting statis lain (Netlify, Cloudflare Pages, Vercel).

> **Catatan Penting:** Aplikasi ini adalah alat bantu pendamping **tidak resmi** yang disusun oleh **Kharizal A** (`Khaf2026`, Tegal 2027) untuk petugas PPL/PML & edukasi rumah tangga responden SPKRT 2027 Kota Tegal (3376). Bukan pengganti aplikasi resmi BPS / FASIH Mobile.

## Struktur File
```
kamus-spkrt-3376-v2/
├── index.html                  # Aplikasi PWA utama v2
├── panduan.html                # Panduan ramah pemula (Warga & Petugas)
├── tentang.html                # Informasi sumber pedoman & changelog v2
├── privasi.html                # Kebijakan privasi (100% lokal di perangkat)
├── offline.html                # Halaman fallback saat offline
├── 404.html                    # Halaman error khusus GitHub Pages
├── manifest.json               # Web App Manifest PWA (installable Android/iOS)
├── sw.js                       # Service Worker v2.0.0 (relative path ./ aman untuk subpath)
├── .nojekyll                   # Menonaktifkan Jekyll di GitHub Pages
├── robots.txt                  # Petunjuk indeks mesin pencari
├── sitemap.xml                 # Peta situs dasar
├── ads.txt.template            # Template non-aktif (catatan custom domain)
├── css/styles.css              # Tema gelap default + terang (outdoor)
├── js/
│   ├── config.js               # Identitas app & SHA-256 checksum kredit
│   ├── data-core.js            # 12 Kelompok Buku 5, 30 Beras terverifikasi, Pemilah & Jadwal TW I
│   ├── storage.js              # IndexedDB (database besar) + localStorage + Backup/Restore
│   ├── importer.js             # Ekstraktor otomatis GZIP+Base64 HTML v1 / JSON / CSV
│   └── app.js                  # Seluruh logika UI, kalkulator LK/KK, duplikat BLp↔BL, jadwal .ics
├── icons/                      # Ikon PNG 192, 512, maskable 512, apple-touch-icon 180, favicon SVG
├── data/
│   ├── README_DATA.md          # Petunjuk penyediaan database Buku 5 penuh
│   └── template-komoditas.json # Contoh struktur JSON
└── scripts/
    └── ekstrak_data_dari_v1.py # Skrip Python Windows 11 untuk ekstrak data dari HTML v1
```

## Cara Publikasi Online di GitHub Pages (Windows 11)

### Opsi A — Upload Langsung lewat Browser (Paling Cepat)
1. Buka repositori GitHub Anda (contoh: `https://github.com/kharizalaf/kamus-spkrt-3376`).
2. Ekstrak seluruh isi ZIP `kamus-spkrt-3376-v2-online.zip` ke sebuah folder di PC (pastikan file `index.html` berada di tingkat teratas folder hasil ekstrak).
3. Di halaman repositori GitHub, klik **Add file → Upload files**.
4. **Seret semua isi folder** (termasuk `css/`, `js/`, `icons/`, `data/`, `scripts/`, dan `.nojekyll`) ke kotak upload, lalu klik **Commit changes**.
5. Buka **Settings → Pages** → pastikan **Source: Deploy from a branch**, **Branch: `main`**, **Folder: `/ (root)`**, lalu klik **Save**.
6. Tunggu 1–2 menit, lalu buka `https://kharizalaf.github.io/kamus-spkrt-3376/`.

### Opsi B — Pakai Git (Terminal PowerShell / Git Bash)
```powershell
git clone https://github.com/kharizalaf/kamus-spkrt-3376.git
cd kamus-spkrt-3376
# Salin semua isi folder kamus-spkrt-3376-v2 ke dalam folder repo ini
git add -A
git commit -m "Deploy Kamus SPKRT 2027 3376 PWA v2.0"
git push origin main
```

## Cara Mengaktifkan Database Buku 5 Penuh (40.989 Baris)
Secara bawaan, repo tidak menyertakan kode karangan — hanya 12 Kelompok resmi Buku 5, 30 sampel Beras terverifikasi (`01 1 1 001`), dan aturan Pemilah Cepat.
- **Untuk pribadi di HP:** buka aplikasi → **Pengaturan → Impor Database Buku 5 / File HTML v1**, pilih file `Kamus_SPKRT_2027_Kota_Tegal_3376_PWA.html` lama Anda. Data GZIP+Base64 otomatis diekstrak ke IndexedDB.
- **Untuk semua petugas otomatis online:** jalankan di Windows 11:
  ```powershell
  python scripts/ekstrak_data_dari_v1.py "path\ke\Kamus_SPKRT_2027_Kota_Tegal_3376_PWA.html"
  ```
  Lalu unggah `data/komoditas-full.json.gz` (ukuran jauh lebih hemat!) ke folder `data/` di repositori GitHub Anda. (Tip: jika file `.json` mentah >25 MB, unggah versi `.json.gz` saja; GitHub web membatasi upload per file 25 MB!).

## Checklist Uji Coba Setelah Online
- [ ] Buka URL utama dan pastikan indikator atas bertuliskan **Online · Siap Offline**.
- [ ] Uji di Chrome Android → tombol **Pasang** muncul dan aplikasi dapat diinstal ke layar utama.
- [ ] Aktifkan **Mode Pesawat**, lalu buka ulang aplikasi → halaman tetap tampil normal.
- [ ] Uji navigasi ke **Panduan**, **Kalkulator LK (mode HR & BL + prorata)**, **Harga Pasar KK**, dan **Deteksi Duplikat BLp↔BL**.
- [ ] Jika nanti Anda mengubah file kode di GitHub, naikkan versi `CACHE_NAME` di `sw.js` (mis. `v2.0.1`) agar HP petugas mendapat banner **Pembaruan tersedia**.
- [ ] Catatan AdSense: `ads.txt.template` sengaja belum aktif karena subdomain `*.github.io` tidak mendukung `ads.txt` di root domain utama. Gunakan custom domain sendiri jika kelak ingin memonetisasi.
