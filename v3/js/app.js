/* =====================================================================
 * Kamus SPKRT 2027 Kota Tegal (3376) v2 — Core Application Engine
 * Alat Bantu Pendamping Tidak Resmi · Kharizal A · Tegal 2027
 * ===================================================================== */
(function () {
  "use strict";

  const CFG = window.SPKRT_CONFIG;
  const CORE = window.SPKRT_DATA_CORE;
  const STORE = window.SPKRT_STORE;
  const IMP = window.SPKRT_IMPORTER;
  const K = STORE.KEYS;

  // ---------- Helpers ----------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const num = (v) => {
    const n = parseFloat(String(v == null ? "" : v).replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  };

  const fmtRp = (v) => "Rp " + Math.round(Number(v) || 0).toLocaleString("id-ID");
  const fmtNum = (v, maxDec = 3) => {
    const n = Number(v) || 0;
    return n.toLocaleString("id-ID", { maximumFractionDigits: maxDec });
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let toastTimer = null;
  function toast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  async function copyText(text, label = "Disalin ke clipboard") {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast(label);
        return;
      }
    } catch (e) {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(label);
    } catch (e) {
      toast("Gagal menyalin otomatis. Pilih teks secara manual.");
    }
    ta.remove();
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 300);
  }

  function csvCell(v) {
    const s = String(v == null ? "" : v);
    if (/[",\n;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  // ---------- App State ----------
  const state = {
    route: "beranda",
    theme: STORE.readLS(K.theme, "dark"),
    importedRows: [],
    importedMeta: null,
    searchQuery: "",
    searchGroup: "all",
    searchSource: "all",
    searchOnlyFav: false,
    lkMode: "HR",
    lkProrata: false,
    lkEditingId: null,
    lkCart: STORE.readLS(K.lkCart, []),
    kkItems: STORE.readLS(K.kkItems, []),
    kkHeader: STORE.readLS(K.kkHeader, { kec: "010", kel: "", pasar: "", tgl: "" }),
    checklist: STORE.readLS(K.checklist, {}),
    scheduleDone: STORE.readLS(K.scheduleDone, {}),
    customSchedule: STORE.readLS(K.customSchedule, []),
    scheduleFilter: "all",
    favorites: STORE.readLS(K.favorites, []),
    recent: STORE.readLS(K.recent, []),
    blCompare: STORE.readLS(K.blCompare, { blp: "", bl: "" }),
    deferredInstallPrompt: null,
    waitingSW: null,
    swReg: null
  };

  function getGroupInfo(kode) {
    return CORE.groups.find((g) => g.kode === String(kode || "").padStart(2, "0")) || null;
  }

  function buildRiceRecords() {
    return CORE.verifiedRiceSamples.map(([qk, qn]) => ({
      kode: "0111001" + qk,
      kelompok: "01",
      nama: "BERAS",
      kualitas: qn,
      satuan: "kg",
      dokumen: "HR",
      level: "KOMODITAS",
      verified: true,
      source: "Buku 5 (hal. 1)"
    }));
  }

  function buildTriageRecords() {
    return CORE.triageRules.map((t, idx) => ({
      kode: "KEL-" + t.kelompok + "-P" + String(idx + 1).padStart(2, "0"),
      kelompok: t.kelompok,
      nama: t.kata,
      kualitas: t.sinonim,
      satuan: "",
      dokumen: t.dokumen,
      tip: t.tip,
      level: "PEMILAH",
      verified: true,
      source: "Pemilah Cepat"
    }));
  }

  const RICE_RECORDS = buildRiceRecords();
  const TRIAGE_RECORDS = buildTriageRecords();

  function allSearchableCount() {
    return state.importedRows.length + RICE_RECORDS.length;
  }

  // ---------- Theme ----------
  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", state.theme === "light" ? "#f1f5f9" : "#0f172a");
    const btn = $("btn-theme");
    if (btn) btn.textContent = state.theme === "light" ? "🌙" : "☀️";
    const sel = $("set-theme");
    if (sel) sel.value = state.theme;
    STORE.writeLS(K.theme, state.theme);
  }

  // ---------- Online / Offline Badge ----------
  function updateNetStatus() {
    const online = navigator.onLine;
    const dot = $("net-dot");
    const lbl = $("net-label");
    if (dot) dot.classList.toggle("offline", !online);
    if (lbl) lbl.textContent = online ? "Online · Siap Offline" : "Mode Offline";
  }

  // ---------- Router ----------
  const VALID_ROUTES = ["beranda", "cari", "pemilah", "lk", "kk", "blok-s", "jadwal", "pengaturan"];
  const PRIMARY_MOBILE = ["beranda", "cari", "lk", "kk"];

  function navigate(route, opts = {}) {
    const target = VALID_ROUTES.includes(route) ? route : "beranda";
    state.route = target;
    STORE.writeLS(K.lastRoute, target);

    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + target));
    document.querySelectorAll(".sidebar .nav-item[data-route]").forEach((b) =>
      b.classList.toggle("active", b.dataset.route === target)
    );
    document.querySelectorAll(".bottom-nav .bnav-btn[data-route]").forEach((b) =>
      b.classList.toggle("active", b.dataset.route === target)
    );
    const moreBtn = $("bnav-more");
    if (moreBtn) moreBtn.classList.toggle("active", !PRIMARY_MOBILE.includes(target));

    if (!opts.skipHash && location.hash !== "#" + target) {
      history.replaceState(null, "", "#" + target);
    }
    closeMoreModal();

    if (target === "beranda") renderDashboard();
    if (target === "cari") renderSearch();
    if (target === "pemilah") renderPemilah();
    if (target === "lk") { renderLkCart(); updateLkPreview(); }
    if (target === "kk") { renderKkTable(); updateKkPreview(); }
    if (target === "blok-s") { renderChecklist(); updateBalanceCalc(); }
    if (target === "jadwal") renderSchedule();
    if (target === "pengaturan") renderSettings();

    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function openMoreModal() {
    const m = $("more-modal");
    if (m) m.classList.add("show");
  }
  function closeMoreModal() {
    const m = $("more-modal");
    if (m) m.classList.remove("show");
  }

  // ---------- Integrity Verification ----------
  async function runIntegrityCheck() {
    const res = await window.verifyAppIntegrity();
    const badges = document.querySelectorAll("[data-integrity-badge]");
    badges.forEach((el) => {
      if (res.ok === true) {
        el.className = "badge badge-emerald";
        el.textContent = "✓ SHA-256 Terverifikasi (" + res.hash + ")";
      } else if (res.ok === false) {
        el.className = "badge badge-rose";
        el.textContent = "⚠ Metadata Kredit Berubah (" + res.hash + ")";
      } else {
        el.className = "badge badge-muted";
        el.textContent = "Checksum: " + res.hash;
      }
    });
    const detail = $("integrity-detail");
    if (detail) {
      detail.textContent = res.label + " · Signature: " + res.hash + " · Kredit: " + CFG.AUTHOR + " (" + CFG.AUTHOR_HANDLE + ")";
    }
  }

  // ---------- Dashboard ----------
  function renderDashboard() {
    const isFull = state.importedRows.length > 0;
    const dsStat = $("dash-ds-val");
    const dsSub = $("dash-ds-sub");
    if (dsStat) dsStat.textContent = isFull ? state.importedRows.length.toLocaleString("id-ID") : String(RICE_RECORDS.length);
    if (dsSub) dsSub.textContent = isFull ? "Baris penuh Buku 5 di IndexedDB" : "Sampel Beras terverifikasi + 12 Kelompok";

    const cartTotalHr = state.lkCart.filter(x => x.mode === "HR").reduce((a, b) => a + (b.nilaiFinal || 0), 0);
    if ($("dash-lk-val")) $("dash-lk-val").textContent = state.lkCart.length + " item";
    if ($("dash-lk-sub")) $("dash-lk-sub").textContent = "HR 7 hari: " + fmtRp(cartTotalHr);

    if ($("dash-kk-val")) $("dash-kk-val").textContent = state.kkItems.length + " item";
    const doneCnt = CORE.checklistS.filter((c) => state.checklist[c.id]).length;
    if ($("dash-s-val")) $("dash-s-val").textContent = doneCnt + "/" + CORE.checklistS.length;

    const statusBanner = $("dash-dataset-banner");
    if (statusBanner) {
      if (isFull) {
        statusBanner.className = "callout callout-emerald";
        statusBanner.innerHTML = "<span>✅</span><div><strong>Database Buku 5 Penuh Aktif</strong> (" +
          state.importedRows.length.toLocaleString("id-ID") + " baris, sumber: " + esc(state.importedMeta ? state.importedMeta.fileName : "IndexedDB") +
          "). Tersimpan lokal & siap dicari tanpa kuota.</div>";
      } else {
        statusBanner.className = "callout callout-sky";
        statusBanner.innerHTML = "<span>ℹ️</span><div><strong>Dataset Inti Terverifikasi Aktif</strong> (12 Kelompok resmi Buku 5 + 30 sampel kualitas Beras <code>01 1 1 001</code> + " +
          CORE.triageRules.length + " aturan Pemilah Cepat). Tidak ada kode fiktif. Punya file HTML v1 / JSON Buku 5? " +
          '<button class="btn btn-sm btn-primary" type="button" data-go="pengaturan" style="margin-left:6px;margin-top:4px;">Impor Data Penuh</button></div>';
      }
    }

    // Next upcoming schedule item from today (or first TW I item if before 2027)
    const today = new Date().toISOString().slice(0, 10);
    const allSched = CORE.scheduleTw1.concat(state.customSchedule).sort((a, b) => (a.tanggal || "").localeCompare(b.tanggal || ""));
    const nextItem = allSched.find((s) => (s.tanggal || "") >= today) || allSched[0];
    const nextBox = $("dash-next-sched");
    if (nextBox && nextItem) {
      nextBox.innerHTML = '<div class="item-top"><span class="badge badge-emerald">' + esc(nextItem.kode || nextItem.fase) +
        '</span><span class="item-sub">' + esc(nextItem.rentang || nextItem.tanggal) + '</span></div>' +
        '<div class="item-title">' + esc(nextItem.judul) + '</div>' +
        '<div class="item-sub" style="margin-top:4px;">' + esc(nextItem.detail) + '</div>';
    }

    // 12 Groups grid
    const gWrap = $("dash-groups");
    if (gWrap) {
      gWrap.innerHTML = CORE.groups.map((g) => {
        const badgeCls = g.dokumen === "HR" ? "badge-emerald" : (g.dokumen === "HR/BL" ? "badge-amber" : (g.kode === "12" ? "badge-rose" : "badge-sky"));
        return '<button type="button" class="item" data-group-jump="' + esc(g.kode) + '" style="text-align:left;cursor:pointer;color:inherit;font:inherit;">' +
          '<div class="item-top"><span class="mono badge badge-muted">' + esc(g.kode) + '</span>' +
          '<span class="badge ' + badgeCls + '">' + esc(g.dokumen) + '</span></div>' +
          '<div class="item-title" style="font-size:0.88rem;">' + esc(g.nama) + '</div>' +
          '<div class="item-sub" style="margin-top:3px;">Buku 5 hal. ' + g.hal + ' · ' + esc(g.kategori) + '</div></button>';
      }).join("");
    }

    // Install button visibility
    updateInstallUI();
  }

  // ---------- Search ----------
  function renderGroupChips() {
    const wrap = $("search-group-chips");
    if (!wrap) return;
    let html = '<button type="button" class="chip ' + (state.searchGroup === "all" ? "active" : "") + '" data-sg="all">Semua</button>';
    html += CORE.groups.map((g) =>
      '<button type="button" class="chip ' + (state.searchGroup === g.kode ? "active" : "") + '" data-sg="' + esc(g.kode) + '">' + esc(g.kode) + '</button>'
    ).join("");
    wrap.innerHTML = html;
  }

  function addRecentSearch(q) {
    const clean = q.trim();
    if (clean.length < 2) return;
    state.recent = [clean].concat(state.recent.filter((x) => x.toLowerCase() !== clean.toLowerCase())).slice(0, 6);
    STORE.writeLS(K.recent, state.recent);
  }

  function toggleFav(kode) {
    if (state.favorites.includes(kode)) {
      state.favorites = state.favorites.filter((x) => x !== kode);
      toast("Dihapus dari favorit");
    } else {
      state.favorites.unshift(kode);
      state.favorites = state.favorites.slice(0, 60);
      toast("Disimpan ke favorit");
    }
    STORE.writeLS(K.favorites, state.favorites);
    renderSearch();
  }

  function renderSearch() {
    renderGroupChips();
    const recWrap = $("search-recent");
    if (recWrap) {
      if (!state.recent.length) {
        recWrap.innerHTML = "";
      } else {
        recWrap.innerHTML = '<span class="item-sub" style="margin-right:4px;">Terakhir:</span>' +
          state.recent.map((r) => '<button type="button" class="chip" data-recent="' + esc(r) + '">' + esc(r) + '</button>').join("");
      }
    }

    const qRaw = state.searchQuery.trim();
    const qTokens = qRaw.toLowerCase().split(/\s+/).filter(Boolean);

    let pool = [];
    if (state.searchSource === "all" || state.searchSource === "master") {
      if (state.importedRows.length > 0) pool = pool.concat(state.importedRows);
      pool = pool.concat(RICE_RECORDS);
    }
    if (state.searchSource === "all" || state.searchSource === "pemilah") {
      pool = pool.concat(TRIAGE_RECORDS);
    }

    const matched = [];
    for (let i = 0; i < pool.length; i++) {
      const r = pool[i];
      if (state.searchGroup !== "all" && r.kelompok !== state.searchGroup) continue;
      if (state.searchOnlyFav && !state.favorites.includes(r.kode)) continue;
      if (qTokens.length) {
        const hay = ((r.kode || "") + " " + (r.nama || "") + " " + (r.kualitas || "") + " " + (r.tip || "") + " " + (r.kelompok || "")).toLowerCase();
        let ok = true;
        for (let t = 0; t < qTokens.length; t++) {
          if (!hay.includes(qTokens[t])) { ok = false; break; }
        }
        if (!ok) continue;
      }
      matched.push(r);
      if (matched.length >= CFG.MAX_SEARCH_RESULTS) break;
    }

    const info = $("search-info");
    if (info) {
      const baseNote = state.importedRows.length > 0
        ? "Mencari di " + state.importedRows.length.toLocaleString("id-ID") + " baris Buku 5 + Pemilah Cepat."
        : "Dataset inti aktif (30 sampel Beras terverifikasi + " + TRIAGE_RECORDS.length + " aturan Pemilah Cepat). Impor Buku 5 lengkap di Pengaturan.";
      info.textContent = "Menampilkan " + matched.length + (matched.length >= CFG.MAX_SEARCH_RESULTS ? "+" : "") + " hasil. " + baseNote;
    }

    const out = $("search-results");
    if (!out) return;
    if (!matched.length) {
      out.innerHTML = '<div class="callout callout-amber"><span>🔎</span><div>Tidak ada hasil yang cocok. Coba kurangi kata kunci, ganti filter kelompok ke "Semua", atau impor database Buku 5 lengkap di tab <strong>Pengaturan</strong>.</div></div>';
      return;
    }

    out.innerHTML = matched.map((r) => {
      const isFav = state.favorites.includes(r.kode);
      const isTriage = r.level === "PEMILAH";
      const g = getGroupInfo(r.kelompok);
      const badgeCls = r.dokumen === "HR" ? "badge-emerald" : (r.dokumen === "HR/BL" ? "badge-amber" : (r.kelompok === "12" ? "badge-rose" : "badge-sky"));
      const codeDisp = isTriage ? ("Kel. " + r.kelompok) : r.kode;
      return '<div class="item">' +
        '<div class="item-top">' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">' +
            '<span class="mono badge badge-muted">' + esc(codeDisp) + '</span>' +
            '<span class="badge ' + badgeCls + '">' + esc(r.dokumen || "-") + '</span>' +
            '<span class="badge badge-violet">' + esc(r.source || "") + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-sm btn-ghost" data-fav="' + esc(r.kode) + '" title="Favorit">' + (isFav ? "★" : "☆") + '</button>' +
        '</div>' +
        '<div class="item-title">' + esc(r.nama) + (r.kualitas && !isTriage ? ' <span style="color:var(--primary);font-weight:600;">— ' + esc(r.kualitas) + '</span>' : '') + '</div>' +
        (isTriage ? '<div class="item-sub" style="margin-top:4px;"><strong>' + esc(g ? g.nama : "") + '</strong> · ' + esc(r.tip) + '</div>' : '') +
        (r.satuan ? '<div class="item-sub" style="margin-top:2px;">Satuan standar: <strong>' + esc(r.satuan) + '</strong></div>' : '') +
        '<div class="btn-row" style="margin-top:9px;">' +
          (!isTriage ? '<button type="button" class="btn btn-sm btn-sky" data-copy-code="' + esc(r.kode) + '">Salin Kode</button>' : '') +
          '<button type="button" class="btn btn-sm btn-primary" data-send-lk="' + esc(encodeURIComponent(JSON.stringify({ nama: r.nama + (r.kualitas && !isTriage ? " - " + r.kualitas : ""), kode: isTriage ? "" : r.kode, satuan: r.satuan || "", mode: r.dokumen === "BL" ? "BL" : "HR" }))) + '">+ Kalkulator LK</button>' +
          '<button type="button" class="btn btn-sm btn-ghost" data-send-kk="' + esc(encodeURIComponent(JSON.stringify({ nama: r.nama + (r.kualitas && !isTriage ? " - " + r.kualitas : ""), standar: r.satuan || "kg" }))) + '">+ Harga KK</button>' +
        '</div></div>';
    }).join("");
  }

  // ---------- Pemilah Cepat & Duplikat BLp <-> BL ----------
  function renderPemilah() {
    const q = ($("pemilah-search") ? $("pemilah-search").value : "").trim().toLowerCase();
    const list = CORE.triageRules.filter((t) => {
      if (!q) return true;
      return (t.kata + " " + t.sinonim + " " + t.tip + " " + t.kelompok).toLowerCase().includes(q);
    });
    const out = $("pemilah-list");
    if (out) {
      out.innerHTML = list.length ? list.map((t) => {
        const g = getGroupInfo(t.kelompok);
        const cls = t.dokumen === "HR" ? "badge-emerald" : (t.dokumen === "HR/BL" ? "badge-amber" : (t.kelompok === "12" ? "badge-rose" : "badge-sky"));
        return '<div class="item">' +
          '<div class="item-top"><div class="item-title">' + esc(t.kata) + '</div>' +
          '<div style="display:flex;gap:5px;"><span class="badge badge-muted">Kel. ' + esc(t.kelompok) + '</span><span class="badge ' + cls + '">' + esc(t.dokumen) + '</span></div></div>' +
          '<div class="item-sub" style="margin-bottom:4px;">' + esc(g ? g.nama : "") + ' · ' + esc(g ? g.kategori : "") + '</div>' +
          '<div style="font-size:0.84rem;">' + esc(t.tip) + '</div>' +
          '</div>';
      }).join("") : '<div class="item-sub">Kata tidak ditemukan. Gunakan wizard keputusan di atas atau cek Master Buku 5.</div>';
    }
    if ($("dup-blp")) $("dup-blp").value = state.blCompare.blp || "";
    if ($("dup-bl")) $("dup-bl").value = state.blCompare.bl || "";
  }

  function runWizard(choice) {
    const res = $("wizard-result");
    if (!res) return;
    const map = {
      makanan_mentah: {
        cls: "callout-emerald",
        title: "Masuk VPKRT27-HR / HRp (Kelompok 01)",
        desc: "Bahan makanan mentah, minuman rumah tangga, dan tembakau dicatat harian selama 7 hari, lalu direkap ke VPKRT27-LK. Jika bukan pembelian (kode 2 kol. 6), gunakan harga pasar VPKRT27-KK."
      },
      makanan_jadi: {
        cls: "callout-amber",
        title: "Makanan/Minuman Jadi — Cek Kelompok 10 (HR/BL)",
        desc: "Jajanan/warteg/kafe/pesan antar termasuk Penyediaan Makanan & Minuman (Kelompok 10). Pastikan peruntukannya untuk konsumsi rumah tangga dan ikuti batas pencatatan HR vs BL di Buku 2 & 3."
      },
      bukan_makanan: {
        cls: "callout-sky",
        title: "Masuk VPKRT27-BL / BLp (Kelompok 02–09 & 11)",
        desc: "Pengeluaran barang & jasa bukan makanan (pakaian, listrik/gas, sabun cuci, kesehatan, transportasi, pulsa, rekreasi, pendidikan, perawatan pribadi). Probing ulang item yang belum bertanda cek pada VPKRT27-S Blok VI/VII!"
      },
      bukan_konsumsi: {
        cls: "callout-rose",
        title: "Bukan Konsumsi — VPKRT27-BL (Kelompok 12)",
        desc: "Pajak langsung, zakat/infak/sumbangan, arisan, tabungan/investasi, transfer ke rumah tangga lain, atau angsuran pokok utang. Jangan dijumlahkan sebagai konsumsi barang/jasa!"
      }
    };
    const m = map[choice];
    if (!m) return;
    res.className = "callout " + m.cls;
    res.innerHTML = "<span>👉</span><div><strong>" + esc(m.title) + "</strong><br>" + esc(m.desc) + "</div>";
    res.style.display = "flex";
  }

  function tokenizeLine(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/rp\.?/gi, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !/^\d+$/.test(t));
  }

  function extractNominal(s) {
    const cleaned = String(s || "").replace(/\./g, "").replace(/,/g, "");
    const m = cleaned.match(/\b(\d{4,10})\b/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function jaccard(a, b) {
    if (!a.length || !b.length) return 0;
    const sa = new Set(a);
    const sb = new Set(b);
    let inter = 0;
    sa.forEach((x) => { if (sb.has(x)) inter++; });
    return inter / (sa.size + sb.size - inter);
  }

  function checkDuplicates() {
    const blpRaw = $("dup-blp").value;
    const blRaw = $("dup-bl").value;
    state.blCompare = { blp: blpRaw, bl: blRaw };
    STORE.writeLS(K.blCompare, state.blCompare);

    const blpLines = blpRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const blLines = blRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const out = $("dup-result");
    if (!out) return;

    if (!blpLines.length || !blLines.length) {
      out.innerHTML = '<div class="callout callout-amber"><span>ℹ️</span><div>Isi kedua kotak (daftar <strong>BLp</strong> dan daftar <strong>BL</strong>), satu item per baris.</div></div>';
      return;
    }

    const dupHits = [];
    const blpUnique = [];

    blpLines.forEach((lp) => {
      const tp = tokenizeLine(lp);
      const np = extractNominal(lp);
      let best = null;
      blLines.forEach((lb) => {
        const tb = tokenizeLine(lb);
        const nb = extractNominal(lb);
        const sim = jaccard(tp, tb);
        const sameNom = np > 0 && nb > 0 && np === nb;
        if (lp.toLowerCase() === lb.toLowerCase()) {
          best = { lb, score: 1, reason: "Teks persis sama" };
        } else if (sim >= 0.5 && sameNom) {
          if (!best || best.score < 0.95) best = { lb, score: 0.95, reason: "Nama mirip & nominal sama (" + fmtRp(np) + ")" };
        } else if (sim >= 0.6) {
          if (!best || best.score < sim) best = { lb, score: sim, reason: "Kata kunci mirip (" + Math.round(sim * 100) + "%)" };
        } else if (sameNom && tp.length && tb.length) {
          if (!best || best.score < 0.45) best = { lb, score: 0.45, reason: "Nominal sama persis (" + fmtRp(np) + ")" };
        }
      });
      if (best) dupHits.push({ lp, ...best });
      else blpUnique.push(lp);
    });

    let html = '<div class="grid grid-2" style="margin-bottom:10px;">' +
      '<div class="stat-card"><div class="stat-label">Indikasi Duplikat / Perlu Cek</div><div class="stat-val" style="color:var(--amber);">' + dupHits.length + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Hanya di BLp (Belum Tampak di BL)</div><div class="stat-val" style="color:var(--sky);">' + blpUnique.length + '</div></div></div>';

    if (dupHits.length) {
      html += '<div class="list">' + dupHits.map((d) =>
        '<div class="item" style="border-color:rgba(245,158,11,0.45);">' +
          '<div class="item-top"><span class="badge badge-amber">⚠ ' + esc(d.reason) + '</span></div>' +
          '<div style="font-size:0.84rem;"><strong>BLp:</strong> ' + esc(d.lp) + '</div>' +
          '<div style="font-size:0.84rem;color:var(--text-soft);"><strong>BL:</strong> ' + esc(d.lb) + '</div>' +
        '</div>'
      ).join("") + '</div>';
    }
    if (blpUnique.length) {
      html += '<div class="callout callout-sky" style="margin-top:10px;"><span>📝</span><div><strong>Belum tampak di BL (pastikan sudah disalin):</strong><ul style="margin:5px 0 0;padding-left:18px;">' +
        blpUnique.map((u) => '<li>' + esc(u) + '</li>').join("") + '</ul></div></div>';
    }
    out.innerHTML = html;
  }

  // ---------- Kalkulator VPKRT27-LK ----------
  function setLkMode(mode) {
    state.lkMode = mode === "BL" ? "BL" : "HR";
    $("lk-mode-hr").classList.toggle("active", state.lkMode === "HR");
    $("lk-mode-bl").classList.toggle("active", state.lkMode === "BL");
    $("lk-hr-section").style.display = state.lkMode === "HR" ? "block" : "none";
    $("lk-bl-section").style.display = state.lkMode === "BL" ? "block" : "none";
    updateLkPreview();
  }

  function computeLkValues() {
    const nama = ($("lk-nama").value || "").trim();
    const kode = ($("lk-kode").value || "").trim();
    const perolehan = $("lk-perolehan").value; // "1" pembelian, "2" bukan pembelian
    const satLokal = ($("lk-sat-lokal").value || "").trim();
    const satStd = ($("lk-sat-std").value || "").trim() || satLokal;
    const faktor = num($("lk-faktor").value) || 0;
    const hargaKK = num($("lk-harga-kk").value) || 0;

    let qtyLokal = 0;
    let nilaiBeliAsli = 0;
    if (state.lkMode === "HR") {
      for (let d = 1; d <= 7; d++) {
        qtyLokal += num($("lk-q" + d).value);
        nilaiBeliAsli += num($("lk-v" + d).value);
      }
    } else {
      qtyLokal = num($("lk-bl-qty").value);
      nilaiBeliAsli = num($("lk-bl-val").value);
    }

    const qtyStd = qtyLokal * (faktor > 0 ? faktor : 0);
    const nilaiRaw = perolehan === "2" ? (qtyStd * hargaKK) : nilaiBeliAsli;

    let prorataFactor = 1;
    let prorataLabel = "";
    if (state.lkProrata) {
      const targetHari = state.lkMode === "HR" ? 7 : 30;
      const durasi = num($("lk-prorata-durasi").value);
      const bagiRuta = Math.max(1, num($("lk-prorata-ruta").value) || 1);
      if (durasi > 0) prorataFactor *= (targetHari / durasi);
      prorataFactor *= (1 / bagiRuta);
      prorataLabel = "Prorata " + (durasi > 0 ? (targetHari + "/" + durasi + " hr") : "penuh") + (bagiRuta > 1 ? (" ÷ " + bagiRuta + " ruta") : "");
    }

    const qtyStdFinal = qtyStd * prorataFactor;
    const nilaiFinal = nilaiRaw * prorataFactor;
    const avgPriceStd = qtyStdFinal > 0 ? (nilaiFinal / qtyStdFinal) : 0;

    const warnings = [];
    if (qtyLokal > 0 && faktor <= 0) warnings.push("Faktor konversi harus > 0 agar jumlah satuan standar dapat dihitung.");
    if (nilaiRaw > 0 && qtyLokal <= 0) warnings.push("Nilai tercatat > 0 tetapi kuantitas masih 0.");
    if (perolehan === "1" && qtyLokal > 0 && nilaiBeliAsli <= 0) warnings.push("Cara perolehan = Pembelian (kode 1), kuantitas > 0 tetapi nilai Rp masih 0.");
    if (perolehan === "2" && qtyLokal > 0 && hargaKK <= 0) warnings.push("Cara perolehan = Bukan Pembelian (kode 2). Wajib isi Harga Satuan Standar dari VPKRT27-KK!");
    if (satLokal && satStd && satLokal.toLowerCase() !== satStd.toLowerCase() && Math.abs(faktor - 1) < 1e-9) {
      warnings.push("Satuan lokal (" + satLokal + ") berbeda dengan satuan standar (" + satStd + "), tetapi faktor konversi masih 1. Pastikan sudah ditimbang/dikonversi!");
    }
    if (perolehan === "1" && hargaKK > 0 && avgPriceStd > 0) {
      const diff = Math.abs(avgPriceStd - hargaKK) / hargaKK;
      if (diff > CFG.WARNING_PRICE_DIFF_RATIO) {
        warnings.push("Harga rata-rata (" + fmtRp(avgPriceStd) + "/" + satStd + ") menyimpang " + Math.round(diff * 100) + "% dari referensi KK (" + fmtRp(hargaKK) + "). Cek kembali kuantitas/nol rupiah!");
      }
    }

    return {
      nama, kode, mode: state.lkMode, perolehan, satLokal, satStd, faktor, hargaKK,
      qtyLokal, qtyStd, nilaiRaw, prorata: state.lkProrata, prorataFactor, prorataLabel,
      qtyStdFinal, nilaiFinal, avgPriceStd, warnings
    };
  }

  function updateLkPreview() {
    const c = computeLkValues();
    $("lk-out-qty-lokal").textContent = fmtNum(c.qtyLokal) + (c.satLokal ? " " + c.satLokal : "");
    $("lk-out-qty-std").textContent = fmtNum(c.qtyStdFinal) + (c.satStd ? " " + c.satStd : "");
    $("lk-out-raw").textContent = fmtRp(c.nilaiRaw);
    $("lk-out-final").textContent = fmtRp(c.nilaiFinal);
    $("lk-out-avg").textContent = c.qtyStdFinal > 0 ? (fmtRp(c.avgPriceStd) + " / " + (c.satStd || "unit")) : "—";
    $("lk-out-prorata-lbl").textContent = c.prorata ? c.prorataLabel : "Nilai penuh (tanpa prorata)";

    const perBox = $("lk-kk-hint");
    if (perBox) {
      perBox.style.display = c.perolehan === "2" ? "flex" : "none";
    }
    const wBox = $("lk-warnings");
    if (wBox) {
      wBox.innerHTML = c.warnings.map((w) => '<div class="callout callout-amber"><span>⚠️</span><div>' + esc(w) + '</div></div>').join("");
    }
  }

  function addLkToCart() {
    const c = computeLkValues();
    if (!c.nama) {
      toast("Isi nama komoditas terlebih dahulu.");
      $("lk-nama").focus();
      return;
    }
    const entry = {
      id: state.lkEditingId || uid(),
      nama: c.nama,
      kode: c.kode,
      mode: c.mode,
      perolehan: c.perolehan,
      satLokal: c.satLokal,
      satStd: c.satStd,
      faktor: c.faktor,
      qtyLokal: c.qtyLokal,
      qtyStdFinal: c.qtyStdFinal,
      nilaiRaw: c.nilaiRaw,
      nilaiFinal: c.nilaiFinal,
      prorataLabel: c.prorata ? c.prorataLabel : "",
      avgPriceStd: c.avgPriceStd
    };
    if (state.lkEditingId) {
      state.lkCart = state.lkCart.map((x) => (x.id === state.lkEditingId ? entry : x));
      state.lkEditingId = null;
      toast("Item keranjang diperbarui");
    } else {
      state.lkCart.unshift(entry);
      toast("Ditambahkan ke Keranjang LK");
    }
    STORE.writeLS(K.lkCart, state.lkCart);
    renderLkCart();
  }

  function resetLkForm() {
    state.lkEditingId = null;
    ["lk-nama", "lk-kode", "lk-sat-lokal", "lk-sat-std", "lk-harga-kk", "lk-bl-qty", "lk-bl-val"].forEach((id) => {
      if ($(id)) $(id).value = "";
    });
    $("lk-faktor").value = "1";
    $("lk-perolehan").value = "1";
    for (let d = 1; d <= 7; d++) {
      $("lk-q" + d).value = "";
      $("lk-v" + d).value = "";
    }
    updateLkPreview();
  }

  function renderLkCart() {
    const hrBeli = state.lkCart.filter(x => x.mode === "HR" && x.perolehan === "1").reduce((a, b) => a + b.nilaiFinal, 0);
    const hrLain = state.lkCart.filter(x => x.mode === "HR" && x.perolehan === "2").reduce((a, b) => a + b.nilaiFinal, 0);
    const blTot = state.lkCart.filter(x => x.mode === "BL").reduce((a, b) => a + b.nilaiFinal, 0);
    const estBln = blTot + ((hrBeli + hrLain) * (30 / 7));

    if ($("cart-hr-beli")) $("cart-hr-beli").textContent = fmtRp(hrBeli);
    if ($("cart-hr-lain")) $("cart-hr-lain").textContent = fmtRp(hrLain);
    if ($("cart-bl-tot")) $("cart-bl-tot").textContent = fmtRp(blTot);
    if ($("cart-est-bln")) $("cart-est-bln").textContent = fmtRp(estBln);

    const wrap = $("lk-cart-body");
    if (!wrap) return;
    if (!state.lkCart.length) {
      wrap.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:18px;">Keranjang masih kosong. Hitung komoditas di atas lalu klik <strong>+ Simpan ke Keranjang</strong>.</td></tr>';
      return;
    }
    wrap.innerHTML = state.lkCart.map((it) =>
      '<tr>' +
        '<td><strong>' + esc(it.nama) + '</strong>' + (it.kode ? '<div class="mono item-sub">' + esc(it.kode) + '</div>' : '') + (it.prorataLabel ? '<div class="badge badge-amber" style="margin-top:3px;">' + esc(it.prorataLabel) + '</div>' : '') + '</td>' +
        '<td><span class="badge ' + (it.mode === "HR" ? "badge-emerald" : "badge-sky") + '">' + esc(it.mode) + '</span></td>' +
        '<td>' + (it.perolehan === "1" ? "1 · Beli" : "2 · Lainnya") + '</td>' +
        '<td class="num">' + fmtNum(it.qtyStdFinal) + ' ' + esc(it.satStd) + '</td>' +
        '<td class="num"><strong>' + fmtRp(it.nilaiFinal) + '</strong></td>' +
        '<td class="no-print"><button type="button" class="btn btn-sm btn-danger" data-del-cart="' + esc(it.id) + '">Hapus</button></td>' +
      '</tr>'
    ).join("");
  }

  function buildLkWaText() {
    const lines = [
      "*REKAP KALKULATOR VPKRT27-LK/BL — KOTA TEGAL (3376)*",
      "Waktu: " + new Date().toLocaleString("id-ID"),
      "----------------------------------"
    ];
    state.lkCart.forEach((it, i) => {
      lines.push((i + 1) + ". [" + it.mode + "] " + it.nama + (it.kode ? " (" + it.kode + ")" : "") +
        " | Kode Perolehan: " + it.perolehan +
        " | Qty Std: " + fmtNum(it.qtyStdFinal) + " " + (it.satStd || "") +
        " | Nilai: " + fmtRp(it.nilaiFinal) +
        (it.prorataLabel ? " [" + it.prorataLabel + "]" : ""));
    });
    const hrTot = state.lkCart.filter(x => x.mode === "HR").reduce((a, b) => a + b.nilaiFinal, 0);
    const blTot = state.lkCart.filter(x => x.mode === "BL").reduce((a, b) => a + b.nilaiFinal, 0);
    lines.push("----------------------------------");
    lines.push("Total HR (7 hari): " + fmtRp(hrTot));
    lines.push("Total BL (bulanan): " + fmtRp(blTot));
    lines.push("Estimasi Setara Bulanan (BL + HR×30/7): " + fmtRp(blTot + hrTot * 30 / 7));
    lines.push("_Alat bantu pendamping tidak resmi — Kamus SPKRT 3376 v2_");
    return lines.join("\n");
  }

  function exportLkCSV() {
    const header = ["Mode", "Kode", "Komoditas", "Kode Perolehan", "Qty Lokal", "Satuan Lokal", "Faktor Konversi", "Qty Standar", "Satuan Standar", "Nilai Asli", "Nilai Final", "Prorata", "Harga Rata2/Std"];
    const rows = state.lkCart.map((it) => [
      it.mode, it.kode, it.nama, it.perolehan, it.qtyLokal, it.satLokal, it.faktor,
      it.qtyStdFinal.toFixed(4), it.satStd, Math.round(it.nilaiRaw), Math.round(it.nilaiFinal),
      it.prorataLabel, Math.round(it.avgPriceStd)
    ].map(csvCell).join(","));
    downloadFile("rekap-vpkrt27-lk-3376.csv", "\uFEFF" + header.join(",") + "\n" + rows.join("\n"), "text/csv;charset=utf-8");
    toast("CSV Keranjang LK diunduh");
  }

  // ---------- Kalkulator VPKRT27-KK Pasar ----------
  function updateKkPreview() {
    const hLokal = num($("kk-harga-lokal").value);
    const faktor = num($("kk-faktor").value);
    const satLokal = ($("kk-sat-lokal").value || "satuan lokal").trim();
    const satStd = ($("kk-sat-std").value || "satuan standar").trim();
    const preview = $("kk-formula-preview");
    if (!preview) return;
    if (hLokal <= 0 || faktor <= 0) {
      preview.innerHTML = 'Rumus: <strong>Harga Satuan Standar = Harga per 1 ' + esc(satLokal) + ' ÷ Faktor (' + esc(satStd) + ' per 1 ' + esc(satLokal) + ')</strong>';
      return;
    }
    const hStd = hLokal / faktor;
    preview.innerHTML = '<div>Rumus: ' + fmtRp(hLokal) + ' ÷ ' + fmtNum(faktor, 4) + ' ' + esc(satStd) + '/' + esc(satLokal) + ' =</div>' +
      '<div class="formula-big">' + fmtRp(hStd) + ' / ' + esc(satStd) + '</div>' +
      '<div class="item-sub">Cek logika: jika 1 ' + esc(satLokal) + ' &lt; 1 ' + esc(satStd) + ', maka harga per ' + esc(satStd) + ' menjadi <em>lebih besar</em>.</div>';
  }

  function saveKkHeader() {
    state.kkHeader = {
      kec: $("kk-kec").value,
      kel: $("kk-kel").value,
      pasar: $("kk-pasar").value,
      tgl: $("kk-tgl").value
    };
    STORE.writeLS(K.kkHeader, state.kkHeader);
  }

  function addKkItem() {
    const nama = ($("kk-nama").value || "").trim();
    const hLokal = num($("kk-harga-lokal").value);
    const faktor = num($("kk-faktor").value);
    const satLokal = ($("kk-sat-lokal").value || "").trim() || "lokal";
    const satStd = ($("kk-sat-std").value || "").trim() || "kg";
    if (!nama || hLokal <= 0 || faktor <= 0) {
      toast("Lengkapi nama barang, harga lokal (>0), dan faktor konversi (>0).");
      return;
    }
    saveKkHeader();
    const hStd = hLokal / faktor;
    state.kkItems.push({ id: uid(), nama, satLokal, satStd, hLokal, faktor, hStd });
    STORE.writeLS(K.kkItems, state.kkItems);
    $("kk-nama").value = "";
    $("kk-harga-lokal").value = "";
    renderKkTable();
    updateKkPreview();
    toast("Tersimpan ke daftar VPKRT27-KK");
  }

  function renderKkTable() {
    if ($("kk-kec")) $("kk-kec").value = state.kkHeader.kec || "010";
    if ($("kk-kel")) $("kk-kel").value = state.kkHeader.kel || "";
    if ($("kk-pasar")) $("kk-pasar").value = state.kkHeader.pasar || "";
    if ($("kk-tgl")) $("kk-tgl").value = state.kkHeader.tgl || "";

    const body = $("kk-table-body");
    if (!body) return;
    if (!state.kkItems.length) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:18px;">Belum ada baris VPKRT27-KK. Tambahkan barang bukan pembelian (kode 2 di VPKRT27-HR kol. 6).</td></tr>';
      return;
    }
    body.innerHTML = state.kkItems.map((it, i) =>
      '<tr>' +
        '<td class="num">' + (i + 1) + '</td>' +
        '<td><strong>' + esc(it.nama) + '</strong><div class="item-sub">1 ' + esc(it.satLokal) + ' = ' + fmtNum(it.faktor, 4) + ' ' + esc(it.satStd) + '</div></td>' +
        '<td class="num">' + fmtRp(it.hLokal) + '/' + esc(it.satLokal) + '</td>' +
        '<td class="num">' + fmtNum(it.faktor, 4) + '</td>' +
        '<td class="num"><strong>' + fmtRp(it.hStd) + '/' + esc(it.satStd) + '</strong></td>' +
        '<td class="no-print"><div class="btn-row" style="gap:4px;">' +
          '<button type="button" class="btn btn-sm btn-primary" data-kk-to-lk="' + esc(it.id) + '">Pakai di LK</button>' +
          '<button type="button" class="btn btn-sm btn-danger" data-del-kk="' + esc(it.id) + '">×</button>' +
        '</div></td>' +
      '</tr>'
    ).join("");
  }

  function renderKkPresets() {
    const wrap = $("kk-presets");
    if (!wrap) return;
    wrap.innerHTML = CORE.conversionPresets.map((p, idx) =>
      '<button type="button" class="chip" data-kk-preset="' + idx + '">' + esc(p.nama) + '</button>'
    ).join("");
  }

  function exportKkCSV() {
    const header = ["No (1)", "Nama Barang/Kualitas (2)", "Satuan Lokal", "Harga Satuan Lokal (3)", "Faktor Konversi ke LK (4)", "Satuan Standar", "Harga Satuan Standar (5)"];
    const rows = state.kkItems.map((it, i) => [
      i + 1, it.nama, it.satLokal, Math.round(it.hLokal), it.faktor, it.satStd, Math.round(it.hStd)
    ].map(csvCell).join(","));
    downloadFile("vpkrt27-kk-3376.csv", "\uFEFF" + header.join(",") + "\n" + rows.join("\n"), "text/csv;charset=utf-8");
    toast("CSV VPKRT27-KK diunduh");
  }

  function buildKkWaText() {
    const h = state.kkHeader;
    const dist = CFG.DISTRICTS.find(d => d.code === h.kec);
    const lines = [
      "*DAFTAR VPKRT27-KK (KONVERSI & HARGA PASAR)*",
      "Kota Tegal (3376) · Kec: " + (dist ? dist.name : h.kec) + (h.kel ? " · Kel: " + h.kel : ""),
      "Pasar: " + (h.pasar || "-") + " · Tanggal: " + (h.tgl || "-"),
      "----------------------------------"
    ];
    state.kkItems.forEach((it, i) => {
      lines.push((i + 1) + ". " + it.nama + " | Lokal: " + fmtRp(it.hLokal) + "/" + it.satLokal +
        " | Faktor: " + fmtNum(it.faktor, 4) + " | Std: " + fmtRp(it.hStd) + "/" + it.satStd);
    });
    lines.push("_Alat bantu pendamping tidak resmi — Kamus SPKRT 3376 v2_");
    return lines.join("\n");
  }

  // ---------- Checklist VPKRT27-S & Cek Imbangan ----------
  function renderChecklist() {
    const wrap = $("checklist-s-wrap");
    if (!wrap) return;
    const groups = [];
    CORE.checklistS.forEach((c) => {
      if (!groups.includes(c.grup)) groups.push(c.grup);
    });

    const doneCnt = CORE.checklistS.filter((c) => state.checklist[c.id]).length;
    const pct = Math.round((doneCnt / CORE.checklistS.length) * 100);
    if ($("s-progress-text")) $("s-progress-text").textContent = doneCnt + " / " + CORE.checklistS.length + " langkah selesai (" + pct + "%)";
    if ($("s-progress-bar")) $("s-progress-bar").style.width = pct + "%";

    wrap.innerHTML = groups.map((g) => {
      const items = CORE.checklistS.filter((x) => x.grup === g);
      return '<div style="margin-bottom:12px;"><h4 style="color:var(--primary);margin:8px 0 6px;">' + esc(g) + '</h4>' +
        '<div class="list">' + items.map((it) => {
          const checked = !!state.checklist[it.id];
          return '<label class="check-item ' + (checked ? "done" : "") + '">' +
            '<input type="checkbox" data-check-s="' + esc(it.id) + '" ' + (checked ? "checked" : "") + '/>' +
            '<span>' + esc(it.teks) + '</span></label>';
        }).join("") + '</div></div>';
    }).join("");
  }

  function updateBalanceCalc() {
    const hrAuto = state.lkCart.filter(x => x.mode === "HR").reduce((a, b) => a + b.nilaiFinal, 0);
    const blAuto = state.lkCart.filter(x => x.mode === "BL").reduce((a, b) => a + b.nilaiFinal, 0);
    const hrInput = $("bal-hr");
    const blInput = $("bal-bl");
    if (hrInput && !hrInput.dataset.touched && hrAuto > 0) hrInput.value = Math.round(hrAuto);
    if (blInput && !blInput.dataset.touched && blAuto > 0) blInput.value = Math.round(blAuto);

    const hr7 = num(hrInput ? hrInput.value : 0);
    const bl = num(blInput ? blInput.value : 0);
    const inc = num($("bal-inc") ? $("bal-inc").value : 0);
    const estExp = bl + (hr7 * (30 / 7));
    const selisih = inc - estExp;

    if ($("bal-est-exp")) $("bal-est-exp").textContent = fmtRp(estExp);
    if ($("bal-diff")) $("bal-diff").textContent = (selisih >= 0 ? "+" : "") + fmtRp(selisih);

    const callout = $("bal-callout");
    if (!callout) return;
    if (inc <= 0 && estExp <= 0) {
      callout.className = "callout callout-sky";
      callout.innerHTML = "<span>💡</span><div>Masukkan estimasi pendapatan bulanan & pengeluaran (atau klik tombol <strong>Tarik dari Keranjang LK</strong>).</div>";
    } else if (inc > 0 && selisih < 0) {
      callout.className = "callout callout-amber";
      callout.innerHTML = "<span>⚠️</span><div><strong>Pengeluaran melebihi pendapatan sebesar " + fmtRp(Math.abs(selisih)) + "/bulan</strong>. Lakukan probing sopan: apakah ada tabungan terpakai, pinjaman/utang, kiriman keluarga, hasil usaha sampingan, atau ada pembelian besar sekali waktu (stok)?</div>";
    } else if (inc > 0 && estExp < inc * 0.25) {
      callout.className = "callout callout-sky";
      callout.innerHTML = "<span>🔎</span><div>Pengeluaran tercatat kurang dari 25% pendapatan. Pastikan tidak ada pengeluaran rutin (rokok, jajan luar, listrik, pulsa, cicilan, transfer) yang terlewat di BL/HR.</div>";
    } else {
      callout.className = "callout callout-emerald";
      callout.innerHTML = "<span>✅</span><div>Imbangan pengeluaran terhadap pendapatan tampak proporsional (pengeluaran ≈ " + (inc > 0 ? Math.round((estExp / inc) * 100) + "% dari pendapatan" : "tercatat") + "). Ini indikator bantu probing, bukan batas resmi BPS.</div>";
    }
  }

  // ---------- Jadwal 2027 ----------
  function renderSchedule() {
    const all = CORE.scheduleTw1.concat(state.customSchedule).sort((a, b) => (a.tanggal || "").localeCompare(b.tanggal || ""));
    const filtered = all.filter((s) => state.scheduleFilter === "all" || s.fase === state.scheduleFilter);
    const wrap = $("schedule-list");
    if (!wrap) return;
    wrap.innerHTML = filtered.map((s) => {
      const done = !!state.scheduleDone[s.id];
      const isCustom = String(s.id).startsWith("cust-");
      const bCls = s.fase === "HR" ? "badge-emerald" : (s.fase === "BL" ? "badge-sky" : (s.fase === "Updating" ? "badge-amber" : "badge-violet"));
      return '<div class="item" style="' + (done ? "opacity:0.7;" : "") + '">' +
        '<div class="item-top">' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
            '<span class="badge ' + bCls + '">' + esc(s.kode || s.fase) + '</span>' +
            '<span class="badge badge-muted">' + esc(s.tw || "Kustom") + '</span>' +
            '<span class="item-sub"><strong>' + esc(s.rentang || s.tanggal) + '</strong></span>' +
          '</div>' +
          '<label style="display:flex;align-items:center;gap:5px;font-size:0.8rem;cursor:pointer;">' +
            '<input type="checkbox" data-sched-done="' + esc(s.id) + '" ' + (done ? "checked" : "") + '/> Selesai</label>' +
        '</div>' +
        '<div class="item-title" style="' + (done ? "text-decoration:line-through;" : "") + '">' + esc(s.judul) + '</div>' +
        '<div style="font-size:0.84rem;color:var(--text-soft);margin-top:3px;">' + esc(s.detail || "") + '</div>' +
        (s.libur ? '<div class="badge badge-rose" style="margin-top:6px;white-space:normal;">Libur/Catatan: ' + esc(s.libur) + '</div>' : '') +
        '<div class="btn-row" style="margin-top:8px;">' +
          (s.tanggal ? '<button type="button" class="btn btn-sm btn-sky" data-ics="' + esc(s.id) + '">+ Kalender HP (.ics)</button>' : '') +
          (isCustom ? '<button type="button" class="btn btn-sm btn-danger" data-del-sched="' + esc(s.id) + '">Hapus</button>' : '') +
        '</div></div>';
    }).join("");
  }

  function downloadICS(item) {
    const d = (item.tanggal || "").replace(/-/g, "");
    if (!d) return;
    const nextDate = new Date(item.tanggal + "T00:00:00Z");
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const dEnd = nextDate.toISOString().slice(0, 10).replace(/-/g, "");
    const cleanText = (s) => String(s || "").replace(/\r?\n/g, "\\n").replace(/[,;]/g, " ");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Kamus SPKRT 3376 v2//ID",
      "BEGIN:VEVENT",
      "UID:" + item.id + "@spkrt3376.local",
      "DTSTART;VALUE=DATE:" + d,
      "DTEND;VALUE=DATE:" + dEnd,
      "SUMMARY:[SPKRT 2027] " + cleanText(item.kode + " - " + item.judul),
      "DESCRIPTION:" + cleanText(item.detail),
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    downloadFile("jadwal-" + item.id + ".ics", ics, "text/calendar;charset=utf-8");
    toast("File pengingat kalender .ics diunduh");
  }

  // ---------- Settings & Importer ----------
  function renderSettings() {
    const status = $("import-current-status");
    if (status) {
      if (state.importedRows.length > 0 && state.importedMeta) {
        status.className = "callout callout-emerald";
        status.innerHTML = "<span>✅</span><div><strong>Database Impor Aktif:</strong> " +
          state.importedRows.length.toLocaleString("id-ID") + " baris<br>" +
          "Sumber: " + esc(state.importedMeta.fileName) + " (" + esc(state.importedMeta.method) + ")<br>" +
          "Diimpor: " + new Date(state.importedMeta.importedAt).toLocaleString("id-ID") + "</div>";
      } else {
        status.className = "callout callout-sky";
        status.innerHTML = "<span>ℹ️</span><div>Saat ini memakai <strong>Dataset Inti Terverifikasi</strong> (12 Kelompok Buku 5 + 30 sampel Beras). Impor file HTML v1, JSON, atau CSV untuk mengaktifkan seluruh master kode Buku 5.</div>";
      }
    }
    const iosBox = $("ios-install-hint");
    if (iosBox) {
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      iosBox.style.display = isIos ? "flex" : "none";
    }
    runIntegrityCheck();
  }

  async function handleImportFile(file) {
    if (!file) return;
    const msg = $("import-progress");
    const show = (t) => {
      if (msg) {
        msg.style.display = "flex";
        msg.className = "callout callout-sky";
        msg.innerHTML = "<span>⏳</span><div>" + esc(t) + "</div>";
      }
    };
    try {
      const res = await IMP.importFile(file, show);
      state.importedRows = res.rows;
      state.importedMeta = res.meta;
      if (msg) {
        msg.className = "callout callout-emerald";
        msg.innerHTML = "<span>✅</span><div>Berhasil mengimpor <strong>" + res.meta.count.toLocaleString("id-ID") +
          " baris</strong> melalui metode <em>" + esc(res.meta.method) + "</em>! Tersimpan lokal di IndexedDB.</div>";
      }
      renderSettings();
      toast("Impor sukses: " + res.meta.count.toLocaleString("id-ID") + " baris");
    } catch (err) {
      if (msg) {
        msg.className = "callout callout-rose";
        msg.innerHTML = "<span>❌</span><div>" + esc(err.message || String(err)) + "</div>";
      }
      toast("Gagal mengimpor file");
    }
  }

  // ---------- PWA Install & Service Worker ----------
  function updateInstallUI() {
    const btns = document.querySelectorAll("[data-install-pwa]");
    btns.forEach((b) => {
      b.style.display = state.deferredInstallPrompt ? "inline-flex" : "none";
    });
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then((reg) => {
        state.swReg = reg;
        if (reg.waiting) {
          state.waitingSW = reg.waiting;
          $("update-banner").classList.add("show");
        }
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              state.waitingSW = nw;
              $("update-banner").classList.add("show");
            }
          });
        });
      }).catch(() => {});

      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    });
  }

  // ---------- Wire Events ----------
  function bindEvents() {
    // Theme
    $("btn-theme").addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark"));
    $("set-theme").addEventListener("change", (e) => applyTheme(e.target.value));

    // Online/Offline
    window.addEventListener("online", () => { updateNetStatus(); toast("Kembali online"); });
    window.addEventListener("offline", () => { updateNetStatus(); toast("Offline — aplikasi tetap bisa dipakai"); });

    // Install prompt
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      updateInstallUI();
    });
    window.addEventListener("appinstalled", () => {
      state.deferredInstallPrompt = null;
      updateInstallUI();
      toast("Aplikasi terpasang di perangkat!");
    });

    // Global delegated clicks
    document.addEventListener("click", (e) => {
      const target = e.target.closest("button, a");
      if (!target) return;

      if (target.dataset.route) { navigate(target.dataset.route); return; }
      if (target.dataset.go) { navigate(target.dataset.go); return; }
      if (target.id === "bnav-more") { openMoreModal(); return; }
      if (target.id === "more-close") { closeMoreModal(); return; }

      if (target.dataset.installPwa !== undefined && state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        state.deferredInstallPrompt.userChoice.finally(() => {
          state.deferredInstallPrompt = null;
          updateInstallUI();
        });
        return;
      }

      if (target.dataset.groupJump) {
        state.searchGroup = target.dataset.groupJump;
        navigate("cari");
        return;
      }
      if (target.dataset.sg) {
        state.searchGroup = target.dataset.sg;
        renderSearch();
        return;
      }
      if (target.dataset.recent) {
        state.searchQuery = target.dataset.recent;
        $("search-input").value = state.searchQuery;
        renderSearch();
        return;
      }
      if (target.dataset.fav) {
        toggleFav(target.dataset.fav);
        return;
      }
      if (target.dataset.copyCode) {
        copyText(target.dataset.copyCode, "Kode " + target.dataset.copyCode + " disalin");
        return;
      }
      if (target.dataset.sendLk) {
        try {
          const payload = JSON.parse(decodeURIComponent(target.dataset.sendLk));
          setLkMode(payload.mode || "HR");
          $("lk-nama").value = payload.nama || "";
          $("lk-kode").value = payload.kode || "";
          if (payload.satuan) {
            $("lk-sat-lokal").value = payload.satuan;
            $("lk-sat-std").value = payload.satuan;
          }
          navigate("lk");
          toast("Dikirim ke Kalkulator LK");
        } catch (err) {}
        return;
      }
      if (target.dataset.sendKk) {
        try {
          const payload = JSON.parse(decodeURIComponent(target.dataset.sendKk));
          $("kk-nama").value = payload.nama || "";
          if (payload.standar) $("kk-sat-std").value = payload.standar;
          navigate("kk");
          toast("Dikirim ke Daftar VPKRT27-KK");
        } catch (err) {}
        return;
      }
      if (target.dataset.wizard) { runWizard(target.dataset.wizard); return; }
      if (target.dataset.delCart) {
        state.lkCart = state.lkCart.filter((x) => x.id !== target.dataset.delCart);
        STORE.writeLS(K.lkCart, state.lkCart);
        renderLkCart();
        return;
      }
      if (target.dataset.kkPreset !== undefined) {
        const p = CORE.conversionPresets[parseInt(target.dataset.kkPreset, 10)];
        if (p) {
          $("kk-sat-lokal").value = p.lokal;
          $("kk-sat-std").value = p.standar;
          $("kk-faktor").value = String(p.faktor);
          updateKkPreview();
          toast(p.note);
        }
        return;
      }
      if (target.dataset.delKk) {
        state.kkItems = state.kkItems.filter((x) => x.id !== target.dataset.delKk);
        STORE.writeLS(K.kkItems, state.kkItems);
        renderKkTable();
        return;
      }
      if (target.dataset.kkToLk) {
        const it = state.kkItems.find((x) => x.id === target.dataset.kkToLk);
        if (it) {
          setLkMode("HR");
          $("lk-nama").value = it.nama;
          $("lk-perolehan").value = "2";
          $("lk-sat-lokal").value = it.satLokal;
          $("lk-sat-std").value = it.satStd;
          $("lk-faktor").value = String(it.faktor);
          $("lk-harga-kk").value = String(Math.round(it.hStd));
          navigate("lk");
          toast("Harga KK dimuat ke Kalkulator LK (kode 2)");
        }
        return;
      }
      if (target.dataset.schedFilter) {
        state.scheduleFilter = target.dataset.schedFilter;
        document.querySelectorAll("[data-sched-filter]").forEach((b) =>
          b.classList.toggle("active", b.dataset.schedFilter === state.scheduleFilter)
        );
        renderSchedule();
        return;
      }
      if (target.dataset.ics) {
        const it = CORE.scheduleTw1.concat(state.customSchedule).find((x) => x.id === target.dataset.ics);
        if (it) downloadICS(it);
        return;
      }
      if (target.dataset.delSched) {
        state.customSchedule = state.customSchedule.filter((x) => x.id !== target.dataset.delSched);
        STORE.writeLS(K.customSchedule, state.customSchedule);
        renderSchedule();
        return;
      }
    });

    // Modal backdrop close
    $("more-modal").addEventListener("click", (e) => {
      if (e.target.id === "more-modal") closeMoreModal();
    });

    // Update banner reload
    $("btn-reload-sw").addEventListener("click", () => {
      if (state.waitingSW) state.waitingSW.postMessage({ type: "SKIP_WAITING" });
      else window.location.reload();
    });

    // Search inputs
    let searchTimer = null;
    $("search-input").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        renderSearch();
        if (state.searchQuery.trim().length >= 3) addRecentSearch(state.searchQuery);
      }, 120);
    });
    $("search-source").addEventListener("change", (e) => {
      state.searchSource = e.target.value;
      renderSearch();
    });
    $("search-only-fav").addEventListener("change", (e) => {
      state.searchOnlyFav = e.target.checked;
      renderSearch();
    });
    $("btn-search-reset").addEventListener("click", () => {
      state.searchQuery = "";
      state.searchGroup = "all";
      state.searchSource = "all";
      state.searchOnlyFav = false;
      $("search-input").value = "";
      $("search-source").value = "all";
      $("search-only-fav").checked = false;
      renderSearch();
    });

    // Pemilah & Duplikat
    $("pemilah-search").addEventListener("input", renderPemilah);
    $("btn-check-dup").addEventListener("click", checkDuplicates);
    $("btn-sample-dup").addEventListener("click", () => {
      $("dup-blp").value = "Listrik token PLN 200000\nGas LPG 3 kg 22000\nSabun cuci Rinso 35000\nPulsa HP anak 50000";
      $("dup-bl").value = "Token listrik PLN 200.000\nGas elpiji 3kg 22000\nDetergen Rinso cair 35000";
      checkDuplicates();
    });

    // LK Calculator
    $("lk-mode-hr").addEventListener("click", () => setLkMode("HR"));
    $("lk-mode-bl").addEventListener("click", () => setLkMode("BL"));
    $("lk-prorata-toggle").addEventListener("change", (e) => {
      state.lkProrata = e.target.checked;
      $("lk-prorata-box").style.display = state.lkProrata ? "grid" : "none";
      updateLkPreview();
    });
    document.querySelectorAll("#view-lk input, #view-lk select").forEach((el) => {
      if (el.id !== "lk-prorata-toggle") {
        el.addEventListener("input", updateLkPreview);
        el.addEventListener("change", updateLkPreview);
      }
    });
    $("btn-lk-add").addEventListener("click", addLkToCart);
    $("btn-lk-reset").addEventListener("click", resetLkForm);
    $("btn-cart-wa").addEventListener("click", () => {
      if (!state.lkCart.length) return toast("Keranjang masih kosong.");
      copyText(buildLkWaText(), "Ringkasan WA LK disalin!");
    });
    $("btn-cart-csv").addEventListener("click", () => {
      if (!state.lkCart.length) return toast("Keranjang masih kosong.");
      exportLkCSV();
    });
    $("btn-cart-json").addEventListener("click", () => {
      if (!state.lkCart.length) return toast("Keranjang masih kosong.");
      downloadFile("rekap-vpkrt27-lk-3376.json", JSON.stringify(state.lkCart, null, 2), "application/json");
      toast("JSON Keranjang LK diunduh");
    });
    $("btn-cart-clear").addEventListener("click", () => {
      if (!state.lkCart.length) return;
      if (!confirm("Kosongkan semua item di Keranjang LK?")) return;
      state.lkCart = [];
      STORE.writeLS(K.lkCart, state.lkCart);
      renderLkCart();
    });

    // KK Calculator
    ["kk-kec", "kk-kel", "kk-pasar", "kk-tgl"].forEach((id) => {
      $(id).addEventListener("input", saveKkHeader);
      $(id).addEventListener("change", saveKkHeader);
    });
    ["kk-harga-lokal", "kk-faktor", "kk-sat-lokal", "kk-sat-std"].forEach((id) => {
      $(id).addEventListener("input", updateKkPreview);
    });
    $("btn-kk-add").addEventListener("click", addKkItem);
    $("btn-kk-wa").addEventListener("click", () => {
      if (!state.kkItems.length) return toast("Daftar KK masih kosong.");
      copyText(buildKkWaText(), "Format WA VPKRT27-KK disalin!");
    });
    $("btn-kk-csv").addEventListener("click", () => {
      if (!state.kkItems.length) return toast("Daftar KK masih kosong.");
      exportKkCSV();
    });
    $("btn-kk-json").addEventListener("click", () => {
      if (!state.kkItems.length) return toast("Daftar KK masih kosong.");
      downloadFile("vpkrt27-kk-3376.json", JSON.stringify({ header: state.kkHeader, items: state.kkItems }, null, 2), "application/json");
      toast("JSON VPKRT27-KK diunduh");
    });
    $("btn-kk-print").addEventListener("click", () => window.print());
    $("btn-kk-clear").addEventListener("click", () => {
      if (!state.kkItems.length) return;
      if (!confirm("Kosongkan semua baris VPKRT27-KK?")) return;
      state.kkItems = [];
      STORE.writeLS(K.kkItems, state.kkItems);
      renderKkTable();
    });

    // Checklist VPKRT27-S & Balance
    document.addEventListener("change", (e) => {
      if (e.target.dataset && e.target.dataset.checkS) {
        state.checklist[e.target.dataset.checkS] = e.target.checked;
        STORE.writeLS(K.checklist, state.checklist);
        renderChecklist();
      }
      if (e.target.dataset && e.target.dataset.schedDone) {
        state.scheduleDone[e.target.dataset.schedDone] = e.target.checked;
        STORE.writeLS(K.scheduleDone, state.scheduleDone);
        renderSchedule();
      }
    });
    $("btn-s-reset").addEventListener("click", () => {
      if (!confirm("Reset semua centang checklist VPKRT27-S?")) return;
      state.checklist = {};
      STORE.writeLS(K.checklist, state.checklist);
      renderChecklist();
    });
    ["bal-hr", "bal-bl", "bal-inc"].forEach((id) => {
      $(id).addEventListener("input", () => {
        $(id).dataset.touched = "1";
        updateBalanceCalc();
      });
    });
    $("btn-bal-pull").addEventListener("click", () => {
      const hrAuto = state.lkCart.filter(x => x.mode === "HR").reduce((a, b) => a + b.nilaiFinal, 0);
      const blAuto = state.lkCart.filter(x => x.mode === "BL").reduce((a, b) => a + b.nilaiFinal, 0);
      $("bal-hr").value = Math.round(hrAuto);
      $("bal-bl").value = Math.round(blAuto);
      updateBalanceCalc();
      toast("Angka ditarik dari Keranjang LK");
    });

    // Schedule add custom
    $("btn-sched-add").addEventListener("click", () => {
      const tgl = $("sched-new-tgl").value;
      const fase = $("sched-new-fase").value;
      const judul = ($("sched-new-judul").value || "").trim();
      const detail = ($("sched-new-detail").value || "").trim();
      if (!tgl || !judul) {
        toast("Isi tanggal dan judul kegiatan terlebih dahulu.");
        return;
      }
      state.customSchedule.push({
        id: "cust-" + uid(),
        tw: "Kustom",
        fase,
        kode: fase,
        tanggal: tgl,
        rentang: tgl,
        libur: "",
        judul,
        detail
      });
      STORE.writeLS(K.customSchedule, state.customSchedule);
      $("sched-new-judul").value = "";
      $("sched-new-detail").value = "";
      renderSchedule();
      toast("Agenda lokal ditambahkan");
    });

    // Importer dropzone & file input
    const dz = $("import-dropzone");
    const fi = $("import-file-input");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("drag"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("drag");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleImportFile(e.dataTransfer.files[0]);
    });
    fi.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) handleImportFile(e.target.files[0]);
      e.target.value = "";
    });

    $("btn-import-clear").addEventListener("click", async () => {
      if (!confirm("Hapus database impor lokal dan kembali ke Dataset Inti Terverifikasi?")) return;
      await STORE.clearImportedDataset();
      state.importedRows = [];
      state.importedMeta = null;
      renderSettings();
      toast("Kembali ke Dataset Inti Terverifikasi");
    });

    $("btn-autofetch").addEventListener("click", async () => {
      const msg = $("import-progress");
      msg.style.display = "flex";
      msg.className = "callout callout-sky";
      msg.innerHTML = "<span>⏳</span><div>Memeriksa file database di folder <code>./data/</code>...</div>";
      const res = await IMP.tryAutoFetchHostedData((t) => {
        msg.innerHTML = "<span>⏳</span><div>" + esc(t) + "</div>";
      });
      if (res) {
        state.importedRows = res.rows;
        state.importedMeta = res.meta;
        msg.className = "callout callout-emerald";
        msg.innerHTML = "<span>✅</span><div>Berhasil memuat " + res.meta.count.toLocaleString("id-ID") + " baris dari server.</div>";
        renderSettings();
      } else {
        msg.className = "callout callout-amber";
        msg.innerHTML = "<span>ℹ️</span><div>Belum ditemukan file <code>data/komoditas-full.json</code> di hosting ini. Unggah file v1/JSON lewat kotak impor di atas atau lihat <code>README.md</code>.</div>";
      }
    });

    // Backup & restore
    $("btn-backup-export").addEventListener("click", () => {
      const dump = STORE.exportAllLocalData();
      downloadFile("backup-spkrt3376-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(dump, null, 2), "application/json");
      toast("Backup lokal diunduh");
    });
    $("btn-backup-import").addEventListener("click", () => $("backup-file-input").click());
    $("backup-file-input").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dump = JSON.parse(await file.text());
        STORE.importAllLocalData(dump);
        state.lkCart = STORE.readLS(K.lkCart, []);
        state.kkItems = STORE.readLS(K.kkItems, []);
        state.kkHeader = STORE.readLS(K.kkHeader, { kec: "010", kel: "", pasar: "", tgl: "" });
        state.checklist = STORE.readLS(K.checklist, {});
        state.scheduleDone = STORE.readLS(K.scheduleDone, {});
        state.customSchedule = STORE.readLS(K.customSchedule, []);
        state.favorites = STORE.readLS(K.favorites, []);
        state.blCompare = STORE.readLS(K.blCompare, { blp: "", bl: "" });
        applyTheme(STORE.readLS(K.theme, "dark"));
        renderDashboard();
        toast("Backup berhasil dipulihkan!");
      } catch (err) {
        toast("File backup tidak valid.");
      }
      e.target.value = "";
    });

    // Clear SW cache & check update
    $("btn-clear-cache").addEventListener("click", async () => {
      try {
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if (state.swReg) await state.swReg.update();
        toast("Cache offline dibersihkan. Memuat ulang...");
        setTimeout(() => window.location.reload(), 900);
      } catch (err) {
        toast("Gagal membersihkan cache.");
      }
    });

    // Hash change navigation
    window.addEventListener("hashchange", () => {
      const r = (location.hash || "").replace("#", "");
      if (VALID_ROUTES.includes(r)) navigate(r, { skipHash: true });
    });
  }

  // ---------- Init ----------
  async function init() {
    applyTheme(state.theme);
    updateNetStatus();
    renderKkPresets();
    bindEvents();
    registerSW();
    runIntegrityCheck();

    // Load cached IndexedDB dataset (if user imported Buku 5 previously)
    const cached = await STORE.loadImportedDataset();
    if (cached && cached.rows && cached.rows.length) {
      state.importedRows = cached.rows;
      state.importedMeta = cached.meta;
    } else if (navigator.onLine) {
      // Silently check optional ./data/komoditas-full.json if hosted in repo
      IMP.tryAutoFetchHostedData().then((res) => {
        if (res && res.rows && res.rows.length) {
          state.importedRows = res.rows;
          state.importedMeta = res.meta;
          toast("Database online Buku 5 otomatis dimuat (" + res.meta.count.toLocaleString("id-ID") + " baris)");
          if (state.route === "beranda") renderDashboard();
          if (state.route === "cari") renderSearch();
        }
      });
    }

    const hashRoute = (location.hash || "").replace("#", "");
    const initialRoute = VALID_ROUTES.includes(hashRoute) ? hashRoute : "beranda";
    navigate(initialRoute, { skipHash: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
