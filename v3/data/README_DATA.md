# Folder Data Komoditas (`data/`)

Secara bawaan, aplikasi **Kamus SPKRT 2027 Kota Tegal (3376) v2** menyertakan **Dataset Inti Terverifikasi** (12 Kelompok resmi Buku 5 + 30 sampel kualitas Beras `01 1 1 001` + aturan Pemilah Cepat BL/HR) agar tidak ada kode yang dikarang atau keliru.

Untuk mengaktifkan pencarian penuh (40.989 baris Buku 5), ada **dua cara**:

### Cara 1 — Langsung dari Browser (Paling Mudah)
1. Buka aplikasi → tab **Pengaturan**.
2. Pada bagian **Impor Database Buku 5 / File v1**, pilih atau seret file HTML v1 (`Kamus_SPKRT_2027_Kota_Tegal_3376_PWA.html`), file `.json`, atau `.csv`.
3. Aplikasi otomatis mengekstrak & mendekompresi data GZIP+Base64 langsung di perangkat dan menyimpannya ke **IndexedDB** lokal (tetap tersedia offline).

### Cara 2 — Sediakan Otomatis untuk Semua Pengunjung Online
1. Di Windows 11, jalankan skrip:
   ```powershell
   python scripts/ekstrak_data_dari_v1.py "path\ke\Kamus_SPKRT_2027_Kota_Tegal_3376_PWA.html"
   ```
2. Skrip akan menghasilkan file `data/komoditas-full.json` (dan opsi terkompresi `data/komoditas-full.json.gz`).
3. Unggah `data/komoditas-full.json` ke repositori GitHub di folder `data/`.
4. Saat pengunjung membuka aplikasi online, tombol/loader otomatis akan memuat database penuh tersebut ke IndexedDB!

Lihat `template-komoditas.json` untuk contoh format kolom yang didukung.
