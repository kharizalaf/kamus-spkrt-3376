/* =====================================================================
 * Konfigurasi Utama — Kamus SPKRT 2027 Kota Tegal (3376) v2
 * Alat Bantu Pendamping Tidak Resmi · Disusun oleh Kharizal A · Tegal 2027
 * ===================================================================== */
window.SPKRT_CONFIG = Object.freeze({
  APP_NAME: "Kamus SPKRT 2027 — Kota Tegal",
  APP_SHORT: "SPKRT 3376 v2",
  VERSION: "2.0.0",
  BUILD_DATE: "2026-12-19",
  REGION_CODE: "3376",
  REGION_NAME: "Kota Tegal, Jawa Tengah",
  DISTRICTS: Object.freeze([
    { code: "010", name: "Tegal Selatan" },
    { code: "020", name: "Tegal Timur" },
    { code: "030", name: "Tegal Barat" },
    { code: "", name: "Margadana" }
  ]),
  AUTHOR: "Kharizal A",
  AUTHOR_HANDLE: "Khaf2026",
  AUTHOR_LOCATION: "Tegal, Jawa Tengah",
  YEAR: 2027,
  DISCLAIMER_SHORT: "Alat bantu pendamping tidak resmi untuk petugas PPL/PML & edukasi rumah tangga responden SPKRT 2027 Kota Tegal (3376). Bukan aplikasi resmi maupun pengganti FASIH Mobile BPS.",
  CANONICAL_CREDIT: "Kamus SPKRT 2027 Kota Tegal (3376) v2.0.0 | Alat Bantu Tidak Resmi | Disusun oleh Kharizal A · Tegal 2027 | Khaf2026",
  CREDIT_SHA256: "043d66ad2649c4a97b2744a74f4078ae76ad19a2b1633b3aee9fa74756846e33",
  AUTO_DATA_PATHS: Object.freeze([
    "./data/komoditas-full.json",
    "./data/komoditas-full.json.gz"
  ]),
  CACHE_NAME: "kamus-spkrt-3376-v2.0.0",
  SITE_URL: "https://kharizalaf.github.io/kamus-spkrt-3376/",
  MAX_SEARCH_RESULTS: 80,
  WARNING_PRICE_DIFF_RATIO: 0.35
});

/**
 * Verifikasi integritas metadata kredit menggunakan Web Crypto SHA-256.
 * Transparan & ringan — menampilkan status "Terverifikasi" di footer & pengaturan.
 */
window.verifyAppIntegrity = async function () {
  const expected = window.SPKRT_CONFIG.CREDIT_SHA256;
  const payload = window.SPKRT_CONFIG.CANONICAL_CREDIT;
  try {
    if (!window.crypto || !window.crypto.subtle) {
      return { ok: null, label: "Pemeriksaan kripto tidak tersedia di konteks ini", hash: expected.slice(0, 12) };
    }
    const enc = new TextEncoder().encode(payload);
    const buf = await window.crypto.subtle.digest("SHA-256", enc);
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    const ok = hex === expected;
    return {
      ok,
      label: ok ? "Integritas metadata terverifikasi (SHA-256)" : "Peringatan: metadata kredit telah berubah",
      hash: hex.slice(0, 12)
    };
  } catch (err) {
    return { ok: null, label: "Gagal memeriksa checksum lokal", hash: expected.slice(0, 12) };
  }
};
