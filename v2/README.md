# Kamus SPKRT 2027 — Versi 2

Versi kedua berdiri sendiri di folder ini. Aplikasi utama tetap tersedia di `../index.html`; data pencarian Buku 5 bawaan tetap tertanam dan dapat dipakai offline. Versi 2 menambahkan pencocokan daftar, impor data acuan lokal, pemeriksaan kewajaran berbasis data yang diimpor, probing berbasis aturan yang diimpor, referensi ikan, dan pengelolaan pembaruan master.

## Menjalankan

- Buka `index2.html` untuk mencoba aplikasi. Browser modern diperlukan untuk membuka data master terkompresi.
- Untuk memasang sebagai PWA dan menggunakan Service Worker, sajikan folder ini melalui HTTPS atau `localhost`. `sw.js` adalah berkas statis dengan cache versi khusus; Service Worker tidak dibuat dari URL `blob:`.
- Jika menerbitkan lewat GitHub Pages dari akar repositori, alamatnya berbentuk `https://<akun>.github.io/<repositori>/v2/index2.html`.

## Fitur dan batasan data

- **Pencocokan daftar** membandingkan sampai 500 baris dengan data Buku 5 lokal. Tiga hasil teratas adalah peringkat pencarian, bukan probabilitas kecocokan; petugas perlu memeriksa hasil.
- **Satuan standar, batas kewajaran, probing, dan katalog ikan** tidak diisi dengan angka atau aturan tebakan. Unduh template di `templates/`, isi hanya dari sumber yang berwenang, lalu impor pada tab **Lapangan**.
- Pemeriksaan kewajaran memakai kode 7 digit dan nilai per kapita mingguan. Jika satuan masukan berbeda dari acuan, nilai tidak dibandingkan.
- Probing hanya menampilkan aturan yang pemicunya cocok dengan teks yang diketik. Tidak ada hasil bukan berarti pertanyaan lanjutan tidak diperlukan.
- Foto ikan harus berupa berkas lokal di `v2/ikan/`; kolom `foto_lokal` memakai path seperti `ikan/nama-berkas.webp`. Jangan gunakan URL foto yang tidak memiliki izin.
- Pembaruan master dilakukan dengan impor JSON. Field `data` harus berisi seluruh ekspor master Buku 5 sebagai teks TSV dengan format yang sama dengan data bawaan: baris komoditas `#<kode7><TAB><nama>`, kemudian satu baris kualitas per baris. Pembaruan menampilkan jumlah tambahan, penghapusan, dan perubahan nama serta menyediakan rollback ke versi sebelumnya atau bawaan.
- Aplikasi memeriksa format, bukan keaslian tanda tangan digital. Verifikasi dokumen, versi, dan sumber master sebelum mengimpor.
- Data dan preferensi disimpan di `localStorage` browser perangkat tersebut dan tidak disinkronkan ke server. Penyimpanan browser bukan penyimpanan terenkripsi; jangan masukkan identitas responden jika perangkat tidak aman.
- Gunakan **Ekspor backup data v2** untuk menyimpan data acuan, aturan, katalog, dan master impor. Backup dapat berisi data kerja; simpan dengan aman.

## Format template

| Template | Kolom wajib |
|---|---|
| `satuan-template.csv` | `kode_komoditas`, `satuan_standar`, `sumber`, `versi` |
| `kewajaran-template.csv` | `kode_komoditas`, `batas_maksimum_per_kapita_mingguan`, `satuan`, `sumber`, `versi` |
| `probing-template.csv` | `kuesioner`, `pemicu`, `pertanyaan_lanjutan`, `kode_komoditas`, `sumber`, `versi` |
| `ikan-template.csv` | `nama_ikan`, `kode_komoditas`, `foto_lokal`, `catatan`, `sumber` |
| `master-update-template.json` | `schema_version`, `version`, `updated_at`, `source`, `data` |

Kode komoditas pada template berformat 7 digit. CSV memakai koma sebagai pemisah dan UTF-8; beri tanda kutip pada nilai yang mengandung koma. Untuk pembaruan master, sertakan seluruh data, bukan hanya baris yang berubah.

## Privasi dan sumber

Versi 2 tidak memuat Google Tag Manager dan tidak mengirim pencarian atau isian ke layanan AI. Referensi fitur dan format data dibuat secara mandiri; kode, gambar, dan dataset dari repositori lain tidak disalin. Pastikan hak penggunaan untuk seluruh data dan foto yang Anda impor.
