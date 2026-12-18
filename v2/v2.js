(function () {
  "use strict";

  const api = window.__SPKRT_V2_API__;
  if (!api) {
    console.error("Versi 2 tidak dapat dimulai: mesin pencarian SPKRT tidak ditemukan.");
    return;
  }

  const MASTER_KEY = "spkrt27_v2_master";
  const MASTER_PREVIOUS_KEY = "spkrt27_v2_master_previous";
  const RESOURCE_KEYS = {
    units: "spkrt27_v2_units",
    limits: "spkrt27_v2_limits",
    probing: "spkrt27_v2_probing",
    fish: "spkrt27_v2_fish"
  };
  const RESOURCE_INFO = {
    units: {
      label: "Satuan standar",
      template: "satuan-template.csv",
      headers: ["kode_komoditas", "satuan_standar", "sumber", "versi"]
    },
    limits: {
      label: "Batas kewajaran konsumsi",
      template: "kewajaran-template.csv",
      headers: ["kode_komoditas", "batas_maksimum_per_kapita_mingguan", "satuan", "sumber", "versi"]
    },
    probing: {
      label: "Aturan probing",
      template: "probing-template.csv",
      headers: ["kuesioner", "pemicu", "pertanyaan_lanjutan", "kode_komoditas", "sumber", "versi"]
    },
    fish: {
      label: "Referensi ikan",
      template: "ikan-template.csv",
      headers: ["nama_ikan", "kode_komoditas", "foto_lokal", "catatan", "sumber"]
    }
  };

  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) manifestLink.href = "./manifest.webmanifest";

  function addInterface() {
    const nav = document.querySelector(".nav-bar");
    const main = document.querySelector(".main-wrap");
    if (!nav || !main) throw new Error("Elemen navigasi aplikasi tidak ditemukan.");

    const button = document.createElement("button");
    button.type = "button";
    button.className = "nav-btn";
    button.dataset.tab = "lapangan";
    button.setAttribute("aria-label", "Alat lapangan");
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg><span>Lapangan</span>';
    nav.appendChild(button);

    const panel = document.createElement("section");
    panel.id = "tab-lapangan";
    panel.className = "tab-panel";
    panel.setAttribute("aria-label", "Pencocokan daftar dan alat bantu lapangan");
    panel.innerHTML = `
      <div class="panel">
        <h2 class="panel-title">Alat bantu lapangan · versi 2</h2>
        <p class="v2-note">Alat ini membantu pencarian dan pemeriksaan awal. Keputusan pencacahan tetap mengikuti pedoman dan kuesioner resmi. Isian serta data impor tersimpan di browser perangkat ini.</p>
        <div id="v2-master-status" class="v2-status" role="status">Memeriksa sumber data…</div>
      </div>

      <div class="v2-grid two">
        <div class="panel">
          <h2 class="panel-title">Pencocokan daftar barang</h2>
          <p class="v2-note">Tempel satu barang per baris (maksimal 500 baris). Hasil berisi tiga kandidat teratas; peringkat bukan probabilitas dan wajib diperiksa petugas.</p>
          <div class="v2-control">
            <label for="v2-batch-input">Daftar barang</label>
            <textarea id="v2-batch-input" placeholder="beras premium&#10;ikan bandeng&#10;elpiji 3 kg"></textarea>
          </div>
          <button type="button" class="btn primary" id="v2-batch-run">Cocokkan daftar</button>
          <div id="v2-batch-status" class="v2-meta" aria-live="polite"></div>
          <div id="v2-batch-results" class="v2-results" aria-live="polite"></div>
        </div>

        <div class="panel">
          <h2 class="panel-title">Pemeriksaan kewajaran konsumsi</h2>
          <p class="v2-note">Masukkan satu baris: <code>kode_komoditas,jumlah_per_kapita_mingguan,satuan</code>. Pemeriksaan hanya tersedia setelah tabel acuan resmi diimpor.</p>
          <div class="v2-control">
            <label for="v2-limits-input">Konsumsi yang akan diperiksa</label>
            <textarea id="v2-limits-input" placeholder="0111001,2,kg&#10;0101001,1.5,liter"></textarea>
          </div>
          <button type="button" class="btn" id="v2-limits-run">Periksa acuan</button>
          <div id="v2-limits-status" class="v2-meta" aria-live="polite"></div>
          <div id="v2-limits-results" class="v2-results" aria-live="polite"></div>
        </div>

        <div class="panel">
          <h2 class="panel-title">Probing konsumsi</h2>
          <p class="v2-note">Ketik situasi atau jawaban responden. Saran hanya muncul dari aturan yang Anda impor, beserta sumber dan versinya.</p>
          <div class="v2-control">
            <label for="v2-probe-input">Kata atau situasi yang ingin ditindaklanjuti</label>
            <input id="v2-probe-input" type="search" placeholder="Contoh: konsumsi ikan segar">
          </div>
          <button type="button" class="btn" id="v2-probe-run">Cari pertanyaan lanjutan</button>
          <div id="v2-probe-results" class="v2-results" aria-live="polite"></div>
        </div>

        <div class="panel">
          <h2 class="panel-title">Satuan standar &amp; referensi ikan</h2>
          <div class="v2-control">
            <label for="v2-unit-input">Cari kode atau nama komoditas</label>
            <input id="v2-unit-input" type="search" placeholder="Kode 7 digit, nama barang, atau kualitas">
          </div>
          <div id="v2-unit-results" class="v2-results"></div>
          <div class="v2-control">
            <label for="v2-fish-input">Cari nama ikan atau hasil laut</label>
            <input id="v2-fish-input" type="search" placeholder="Misalnya nama lokal ikan">
          </div>
          <div id="v2-fish-results" class="v2-results"></div>
        </div>
      </div>

      <div class="panel">
        <h2 class="panel-title">Data acuan &amp; pembaruan master</h2>
        <p class="v2-note">Template hanya berisi kolom, bukan angka atau aturan resmi. Isi dari dokumen yang berwenang. Data impor disimpan lokal; aplikasi tidak mengautentikasi keaslian sumbernya.</p>
        <div id="v2-import-list" class="v2-import-list"></div>
        <div class="v2-import-row">
          <strong>Master Buku 5</strong>
          <span class="v2-meta">Impor JSON berisi <code>schema_version</code>, <code>version</code>, <code>updated_at</code>, <code>source</code>, dan <code>data</code> (seluruh master dalam format TSV bawaan). Aplikasi membandingkan jumlah entri dan perubahan nama dengan data yang sedang aktif.</span>
          <a href="./templates/master-update-template.json" download>Unduh template pembaruan master</a>
          <label for="v2-master-file" class="v2-meta">Pilih berkas pembaruan JSON</label>
          <input id="v2-master-file" type="file" accept=".json,application/json">
          <label class="v2-meta"><input id="v2-master-confirm" type="checkbox"> Saya memastikan berkas memuat seluruh master Buku 5 dari sumber yang berwenang.</label>
          <div id="v2-master-change-summary" class="v2-status" aria-live="polite"></div>
          <button type="button" class="btn" id="v2-master-rollback">Pulihkan versi master sebelumnya / bawaan</button>
          <div class="v2-candidate">
            <button type="button" class="btn sm" id="v2-export-backup">Ekspor backup data v2</button>
            <label class="btn sm" for="v2-import-backup">Pulihkan backup v2</label>
            <input id="v2-import-backup" type="file" accept=".json,application/json" hidden>
          </div>
        </div>
      </div>
      <div id="v2-feedback" class="v2-status v2-alert" role="status" aria-live="polite"></div>`;
    main.appendChild(panel);

    for (const [key, info] of Object.entries(RESOURCE_INFO)) {
      const row = document.createElement("div");
      row.className = "v2-import-row";
      row.innerHTML = `
        <strong>${info.label}</strong>
        <span class="v2-meta" id="v2-resource-status-${key}">Belum ada data impor.</span>
        <a href="./templates/${info.template}" download>Unduh template CSV</a>
        <label class="v2-meta" for="v2-resource-file-${key}">Pilih berkas CSV</label>
        <input id="v2-resource-file-${key}" type="file" accept=".csv,text/csv" data-v2-resource="${key}">`;
      document.getElementById("v2-import-list").appendChild(row);
    }
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    const input = String(text || "").replace(/^\uFEFF/, "");
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (quoted) {
        if (ch === '"' && input[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          quoted = false;
        } else {
          field += ch;
        }
      } else if (ch === '"' && field === "") {
        quoted = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && input[i + 1] === "\n") i++;
        row.push(field.trim());
        if (row.some(cell => cell !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some(cell => cell !== "")) rows.push(row);
    if (quoted) throw new Error("CSV memiliki tanda kutip yang tidak berpasangan.");
    return rows;
  }

  function normalizeCode(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function parseLocaleNumber(value) {
    let text = String(value || "").trim().replace(/\s/g, "");
    if (!text) return NaN;
    if (text.includes(",") && text.includes(".")) text = text.replace(/\./g, "").replace(",", ".");
    else if (text.includes(",")) text = text.replace(",", ".");
    const number = Number(text);
    return Number.isFinite(number) ? number : NaN;
  }

  function readResource(key) {
    try {
      const saved = localStorage.getItem(RESOURCE_KEYS[key]);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed.rows) ? parsed.rows : [];
    } catch (error) {
      setFeedback(`Data ${RESOURCE_INFO[key].label} tidak dapat dibaca: ${error.message}`);
      return [];
    }
  }

  function importResource(key, content) {
    const info = RESOURCE_INFO[key];
    const csv = parseCSV(content);
    if (csv.length < 2) throw new Error("CSV harus memiliki baris header dan sedikitnya satu baris data.");
    const headers = csv[0].map(value => value.toLowerCase().trim());
    const missing = info.headers.filter(header => !headers.includes(header));
    if (missing.length) throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(", ")}.`);
    const index = Object.fromEntries(headers.map((header, i) => [header, i]));
    const records = [];
    for (let i = 1; i < csv.length; i++) {
      const cells = csv[i];
      const record = Object.fromEntries(info.headers.map(header => [header, cells[index[header]] || ""]));
      const line = i + 1;
      const code = normalizeCode(record.kode_komoditas);
      if (!/^\d{7}$/.test(code)) throw new Error(`Baris ${line}: kode_komoditas harus 7 digit.`);
      record.kode_komoditas = code;
      if (key === "units" && (!record.satuan_standar || !record.sumber || !record.versi)) {
        throw new Error(`Baris ${line}: satuan, sumber, dan versi wajib diisi.`);
      }
      if (key === "limits") {
        const amount = parseLocaleNumber(record.batas_maksimum_per_kapita_mingguan);
        if (!Number.isFinite(amount) || amount < 0 || !record.satuan || !record.sumber || !record.versi) {
          throw new Error(`Baris ${line}: batas harus angka nonnegatif dan satuan, sumber, serta versi wajib diisi.`);
        }
        record.batas_maksimum_per_kapita_mingguan = amount;
      }
      if (key === "probing" && (!record.kuesioner || !record.pemicu || !record.pertanyaan_lanjutan || !record.sumber || !record.versi)) {
        throw new Error(`Baris ${line}: kuesioner, pemicu, pertanyaan, sumber, dan versi wajib diisi.`);
      }
      if (key === "probing" && record.kode_komoditas && !/^\d{7}$/.test(code)) {
        throw new Error(`Baris ${line}: kode_komoditas probing harus kosong atau 7 digit.`);
      }
      if (key === "probing" && record.kode_komoditas) record.kode_komoditas = code;
      if (key === "fish") {
        if (!record.nama_ikan || !record.sumber || !/^\d{7}$/.test(code)) {
          throw new Error(`Baris ${line}: nama_ikan, kode komoditas 7 digit, dan sumber wajib diisi.`);
        }
        record.kode_komoditas = code;
        if (record.foto_lokal && !isSafeFishPath(record.foto_lokal)) {
          throw new Error(`Baris ${line}: foto_lokal harus berupa path relatif di folder ikan/ tanpa ".." atau URL eksternal.`);
        }
      }
      records.push(record);
    }
    localStorage.setItem(RESOURCE_KEYS[key], JSON.stringify({ importedAt: new Date().toISOString(), rows: records }));
  }

  function isSafeFishPath(path) {
    const value = String(path || "").trim().replace(/^\.\//, "");
    return /^ikan\/[A-Za-z0-9._/-]+$/.test(value) && !value.split("/").includes("..");
  }

  function setFeedback(message, isError) {
    const target = document.getElementById("v2-feedback");
    if (!target) return;
    target.textContent = message || "";
    target.classList.toggle("warn", !!isError);
    target.classList.toggle("ok", !!message && !isError);
  }

  function appendText(parent, tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function getMasterRecords(text) {
    const lines = String(text || "").split(/\r?\n/);
    const records = [];
    let code7 = "";
    let commodity = "";
    let sequence = 0;
    for (const line of lines) {
      if (!line) continue;
      if (line.charCodeAt(0) === 35) {
        const tab = line.indexOf("\t");
        if (!/^#\d{7}\t.+/.test(line)) throw new Error("Format master tidak cocok: header komoditas harus diawali # dan kode 7 digit.");
        code7 = line.slice(1, tab);
        commodity = line.slice(tab + 1);
        sequence = 0;
        continue;
      }
      if (!code7) throw new Error("Format master tidak cocok: ditemukan baris kualitas sebelum header komoditas.");
      let qualityCode;
      let quality;
      if (line.charCodeAt(0) === 9) {
        const tab = line.indexOf("\t", 1);
        if (tab < 0) throw new Error("Format master tidak cocok: baris kualitas berkode harus memiliki dua kolom.");
        qualityCode = line.slice(1, tab);
        quality = line.slice(tab + 1);
        if (!/^\d+$/.test(qualityCode) || !quality) throw new Error("Format master memiliki kode atau nama kualitas kosong.");
      } else {
        sequence++;
        qualityCode = String(sequence).padStart(3, "0");
        quality = line;
      }
      records.push({ code7, code10: code7 + qualityCode, commodity, quality });
    }
    if (!records.length) throw new Error("Data master tidak berisi rincian kualitas.");
    return records;
  }

  function compareMasterData(oldRows, newRows) {
    function indexed(records, isAppRows) {
      const counts = new Map();
      const map = new Map();
      for (const row of records) {
        const code = isAppRows ? row[8] : row.code10;
        const commodity = isAppRows ? row[4] : row.commodity;
        const quality = isAppRows ? row[6] : row.quality;
        const occurrence = (counts.get(code) || 0) + 1;
        counts.set(code, occurrence);
        map.set(`${code}#${occurrence}`, `${commodity}\u0000${quality}`);
      }
      return map;
    }
    const oldMap = indexed(oldRows, true);
    const newMap = indexed(newRows, false);
    let added = 0;
    let removed = 0;
    let changed = 0;
    for (const [key, value] of newMap) {
      if (!oldMap.has(key)) added++;
      else if (oldMap.get(key) !== value) changed++;
    }
    for (const key of oldMap.keys()) if (!newMap.has(key)) removed++;
    return { added, removed, changed, total: newRows.length };
  }

  function updateMasterStatus() {
    const status = document.getElementById("v2-master-status");
    const summary = document.getElementById("v2-master-change-summary");
    const rollback = document.getElementById("v2-master-rollback");
    if (!status || !summary || !rollback) return;
    if (!api.ready) {
      status.textContent = `Basis data Buku 5 gagal dimuat: ${api.loadError || "belum tersedia"}. Pulihkan master bawaan atau versi sebelumnya sebelum memakai fitur pencarian.`;
      status.classList.add("warn");
      summary.textContent = "Pembaruan master tidak dapat diterapkan sampai basis data berhasil dimuat.";
      rollback.disabled = !localStorage.getItem(MASTER_PREVIOUS_KEY);
      return;
    }
    const meta = api.masterMeta;
    if (meta) {
      status.textContent = `Master aktif: versi ${meta.version}; sumber: ${meta.source}; tanggal: ${meta.updated_at || "tidak dicantumkan"}. Data impor belum diverifikasi otomatis.`;
      status.classList.add("warn");
      const changes = meta.changes;
      if (changes) summary.textContent = `Perubahan dibanding master sebelumnya: ${changes.added} entri ditambahkan, ${changes.removed} dihapus, ${changes.changed} nama berubah; total ${changes.total} rincian.`;
    } else {
      status.textContent = `Master bawaan aktif: ${api.rows.length.toLocaleString("id-ID")} rincian.`;
      status.classList.add("ok");
    }
    summary.textContent = summary.textContent || "Belum ada pembaruan master yang diimpor.";
    rollback.disabled = !localStorage.getItem(MASTER_PREVIOUS_KEY);
  }

  function renderResourceStatus() {
    for (const [key, info] of Object.entries(RESOURCE_INFO)) {
      const status = document.getElementById(`v2-resource-status-${key}`);
      if (!status) continue;
      const saved = readResource(key);
      if (!saved.length) {
        status.textContent = "Belum ada data. Fitur berbasis acuan ini belum aktif.";
      } else {
        const first = saved[0];
        const source = first.sumber || "sumber tidak dicantumkan";
        const version = first.versi ? ` · versi ${first.versi}` : "";
        status.textContent = `${saved.length} entri diimpor · ${source}${version}.`;
      }
    }
  }

  function makeCandidate(row, rank) {
    const item = document.createElement("div");
    item.className = "v2-candidate";
    const info = document.createElement("div");
    appendText(info, "div", "v2-result-title", `${row[4]} — ${row[6]}`);
    appendText(info, "div", "v2-meta", `Peringkat ${rank} · kode kualitas ${row[5]}`);
    const code = document.createElement("span");
    code.className = "v2-code";
    code.textContent = row[8];
    item.append(info, code);
    return item;
  }

  function findBestMatches(query, rows) {
    const top = [];
    for (const row of rows) {
      const match = api.matchRow(query, row);
      if (!match) continue;
      const candidate = { row, score: match.score };
      if (top.length < 3) top.push(candidate);
      else if (candidate.score > top[top.length - 1].score) top[top.length - 1] = candidate;
      else continue;
      top.sort((a, b) => b.score - a.score || a.row[8].localeCompare(b.row[8]));
    }
    return top;
  }

  function addScanResult(container, query, candidates) {
    const card = document.createElement("article");
    card.className = "v2-result";
    const head = document.createElement("div");
    head.className = "v2-result-head";
    appendText(head, "span", "v2-result-title", query);
    appendText(head, "span", "v2-meta", candidates.length ? `${candidates.length} kandidat` : "Tidak ditemukan");
    card.appendChild(head);
    for (let i = 0; i < candidates.length; i++) card.appendChild(makeCandidate(candidates[i].row, i + 1));
    container.appendChild(card);
  }

  async function runBatchMatch() {
    const button = document.getElementById("v2-batch-run");
    const status = document.getElementById("v2-batch-status");
    const output = document.getElementById("v2-batch-results");
    const lines = document.getElementById("v2-batch-input").value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    output.replaceChildren();
    if (!api.ready) {
      status.textContent = "Basis data belum siap. Tunggu sampai pemuatan selesai.";
      return;
    }
    if (!lines.length) {
      status.textContent = "Masukkan sedikitnya satu nama barang.";
      return;
    }
    if (lines.length > 500) {
      status.textContent = "Maksimal 500 baris dalam satu proses.";
      return;
    }
    button.disabled = true;
    const rows = api.rows;
    try {
      for (let i = 0; i < lines.length; i++) {
        const candidates = findBestMatches(lines[i], rows);
        addScanResult(output, lines[i], candidates);
        status.textContent = `Memproses ${i + 1} dari ${lines.length} baris…`;
        if (i % 3 === 2) await new Promise(resolve => setTimeout(resolve, 0));
      }
      status.textContent = `Selesai: ${lines.length} baris. Periksa nama dan kode yang disarankan sebelum digunakan.`;
    } catch (error) {
      status.textContent = `Pencocokan gagal: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  }

  function renderLimitChecks() {
    const output = document.getElementById("v2-limits-results");
    const status = document.getElementById("v2-limits-status");
    output.replaceChildren();
    const refs = readResource("limits");
    if (!refs.length) {
      status.textContent = "Belum aktif: impor acuan resmi menggunakan template batas kewajaran.";
      return;
    }
    const limits = new Map(refs.map(ref => [ref.kode_komoditas, ref]));
    const parsed = parseCSV(document.getElementById("v2-limits-input").value);
    const rows = parsed.filter(row => row.some(cell => cell));
    if (rows[0] && String(rows[0][0]).toLowerCase().includes("kode")) rows.shift();
    if (!rows.length) {
      status.textContent = "Masukkan baris konsumsi dengan format kode,jumlah,satuan.";
      return;
    }
    if (rows.length > 500) {
      status.textContent = "Maksimal 500 baris per pemeriksaan.";
      return;
    }
    status.textContent = "Hasil adalah penanda pemeriksaan awal, bukan penilaian otomatis.";
    for (const [index, row] of rows.entries()) {
      const code = normalizeCode(row[0]);
      const amount = parseLocaleNumber(row[1]);
      const unit = String(row[2] || "").trim();
      const card = document.createElement("article");
      card.className = "v2-result";
      if (!/^\d{7,10}$/.test(code) || !Number.isFinite(amount) || amount < 0) {
        appendText(card, "div", "v2-result-title", `Baris ${index + 1}: format kode atau jumlah tidak valid.`);
      } else {
        const ref = limits.get(code.slice(0, 7));
        if (!ref) {
          appendText(card, "div", "v2-result-title", `${code}: tidak ada acuan yang diimpor.`);
        } else {
          const unitMismatch = !unit || api.normalize(unit) !== api.normalize(ref.satuan);
          const message = unitMismatch
            ? !unit
              ? `Satuan masukan belum diisi; acuan memakai "${ref.satuan}". Nilai belum dibandingkan.`
              : `Periksa satuan: input "${unit}", acuan "${ref.satuan}". Nilai belum dibandingkan.`
            : amount > ref.batas_maksimum_per_kapita_mingguan
              ? "Melebihi batas acuan; perlu ditinjau petugas."
              : "Tidak melebihi batas acuan ini; tetap periksa konteks dan pedoman.";
          appendText(card, "div", "v2-result-title", `${code}: ${message}`);
          appendText(card, "div", "v2-meta", `Jumlah ${amount} ${unit || ref.satuan}; batas ${ref.batas_maksimum_per_kapita_mingguan} ${ref.satuan}. ${ref.sumber} · ${ref.versi}`);
        }
      }
      output.appendChild(card);
    }
  }

  function runProbing() {
    const output = document.getElementById("v2-probe-results");
    output.replaceChildren();
    const query = api.normalize(document.getElementById("v2-probe-input").value);
    const rules = readResource("probing");
    if (!rules.length) {
      appendText(output, "div", "v2-status warn", "Belum aktif: impor aturan probing yang telah ditinjau dan bersumber jelas.");
      return;
    }
    if (!query) {
      appendText(output, "div", "v2-status", "Masukkan kata atau situasi terlebih dahulu.");
      return;
    }
    const matches = rules.filter(rule => {
      const trigger = api.normalize(rule.pemicu);
      return trigger && query.includes(trigger);
    }).slice(0, 20);
    if (!matches.length) {
      appendText(output, "div", "v2-status", "Tidak ada pemicu yang cocok pada aturan yang diimpor. Ini bukan berarti pertanyaan lanjutan tidak diperlukan.");
      return;
    }
    for (const rule of matches) {
      const card = document.createElement("article");
      card.className = "v2-result";
      appendText(card, "div", "v2-meta", `${rule.kuesioner} · pemicu: ${rule.pemicu}`);
      appendText(card, "div", "v2-result-title", rule.pertanyaan_lanjutan);
      appendText(card, "div", "v2-meta", `Saran kode komoditas: ${rule.kode_komoditas || "tidak dicantumkan"} · ${rule.sumber} · ${rule.versi}`);
      output.appendChild(card);
    }
  }

  function renderUnitResults() {
    const output = document.getElementById("v2-unit-results");
    output.replaceChildren();
    const query = api.normalize(document.getElementById("v2-unit-input").value);
    const units = new Map(readResource("units").map(item => [item.kode_komoditas, item]));
    if (!query) {
      appendText(output, "div", "v2-meta", "Masukkan kode atau nama untuk mencari satuan.");
      return;
    }
    const rows = [];
    const seen = new Set();
    for (const row of api.rows) {
      const byCode = row[7].includes(query) || row[8].includes(query);
      const byName = row[10].includes(query) || row[11].includes(query);
      if ((byCode || byName) && !seen.has(row[7])) {
        rows.push(row);
        seen.add(row[7]);
        if (rows.length === 12) break;
      }
    }
    if (!rows.length) appendText(output, "div", "v2-result", "Tidak ada komoditas yang cocok.");
    for (const row of rows) {
      const card = document.createElement("article");
      card.className = "v2-result";
      appendText(card, "div", "v2-result-title", `${row[4]} — ${row[6]}`);
      appendText(card, "div", "v2-code", row[7]);
      const unit = units.get(row[7]);
      appendText(card, "div", "v2-meta", unit
        ? `Satuan standar: ${unit.satuan_standar} · ${unit.sumber} · ${unit.versi}`
        : "Satuan standar belum tersedia di data impor.");
      output.appendChild(card);
    }
  }

  function renderFishResults() {
    const output = document.getElementById("v2-fish-results");
    output.replaceChildren();
    const query = api.normalize(document.getElementById("v2-fish-input").value);
    const fish = readResource("fish");
    if (!fish.length) {
      appendText(output, "div", "v2-meta", "Katalog belum tersedia. Impor data yang memiliki sumber yang jelas.");
      return;
    }
    const matches = query ? fish.filter(item => api.normalize(`${item.nama_ikan} ${item.catatan}`).includes(query)).slice(0, 20) : fish.slice(0, 20);
    if (!matches.length) appendText(output, "div", "v2-result", "Tidak ada nama yang cocok.");
    for (const item of matches) {
      const card = document.createElement("article");
      card.className = "v2-result v2-fish";
      if (item.foto_lokal && isSafeFishPath(item.foto_lokal)) {
        const image = document.createElement("img");
        image.src = `./${item.foto_lokal.replace(/^\.\//, "")}`;
        image.alt = `Referensi ${item.nama_ikan}`;
        image.loading = "lazy";
        image.onerror = () => {
          const placeholder = document.createElement("div");
          placeholder.className = "v2-fish-placeholder";
          placeholder.textContent = "Foto tidak ada";
          image.replaceWith(placeholder);
        };
        card.appendChild(image);
      } else {
        appendText(card, "div", "v2-fish-placeholder", "Tanpa foto");
      }
      const detail = document.createElement("div");
      appendText(detail, "div", "v2-result-title", item.nama_ikan);
      appendText(detail, "div", "v2-code", item.kode_komoditas || "Kode belum dicantumkan");
      appendText(detail, "div", "v2-meta", `${item.catatan || ""}${item.catatan ? " · " : ""}${item.sumber}`);
      card.appendChild(detail);
      output.appendChild(card);
    }
  }

  function validateMasterPackage(pkg) {
    if (!pkg || pkg.schema_version !== 1 || !String(pkg.version || "").trim() ||
        !String(pkg.updated_at || "").trim() || !String(pkg.source || "").trim()) {
      throw new Error("JSON harus memuat schema_version 1, version, updated_at, dan source.");
    }
    const records = getMasterRecords(pkg.data);
    return { records, data: String(pkg.data) };
  }

  async function importMasterFile(file) {
    if (!api.ready) throw new Error("Basis data aktif tidak siap. Pulihkan master sebelumnya terlebih dahulu.");
    if (!document.getElementById("v2-master-confirm").checked) {
      throw new Error("Centang konfirmasi bahwa berkas berisi seluruh master resmi.");
    }
    const pkg = JSON.parse(await file.text());
    const validated = validateMasterPackage(pkg);
    const currentRows = api.rows;
    const changes = compareMasterData(currentRows, validated.records);
    if (changes.total < 1) throw new Error("Tidak ada rincian master untuk diimpor.");
    if (changes.total < currentRows.length * 0.5 &&
        !window.confirm(`Pembaruan ini hanya berisi ${changes.total.toLocaleString("id-ID")} rincian, sementara master aktif memiliki ${currentRows.length.toLocaleString("id-ID")}. Pastikan ini bukan ekspor yang terpotong. Tetap lanjutkan?`)) {
      return;
    }
    const savedCurrent = localStorage.getItem(MASTER_KEY);
    localStorage.setItem(MASTER_PREVIOUS_KEY, savedCurrent || JSON.stringify({ builtin: true }));
    const savedPackage = {
      schema_version: 1,
      version: String(pkg.version).trim(),
      updated_at: String(pkg.updated_at).trim(),
      source: String(pkg.source).trim(),
      data: validated.data,
      changes
    };
    localStorage.setItem(MASTER_KEY, JSON.stringify(savedPackage));
    document.getElementById("v2-master-change-summary").textContent =
      `Akan mengganti master aktif dengan ${changes.total} rincian: ${changes.added} tambahan, ${changes.removed} dihapus, ${changes.changed} nama berubah. Memuat ulang aplikasi…`;
    setTimeout(() => window.location.reload(), 700);
  }

  function rollbackMaster() {
    const previous = localStorage.getItem(MASTER_PREVIOUS_KEY);
    if (!previous) {
      setFeedback("Tidak ada versi master sebelumnya untuk dipulihkan.", true);
      return;
    }
    if (!window.confirm("Pulihkan master sebelumnya? Master yang aktif akan diganti.")) return;
    try {
      const saved = JSON.parse(previous);
      if (saved && saved.builtin) localStorage.removeItem(MASTER_KEY);
      else localStorage.setItem(MASTER_KEY, previous);
      localStorage.removeItem(MASTER_PREVIOUS_KEY);
      window.location.reload();
    } catch (error) {
      setFeedback(`Pemulihan master gagal: ${error.message}`, true);
    }
  }

  function exportV2Backup() {
    const resources = {};
    for (const key of Object.keys(RESOURCE_INFO)) {
      try {
        resources[key] = JSON.parse(localStorage.getItem(RESOURCE_KEYS[key]) || "null");
      } catch (error) {
        throw new Error(`Data ${RESOURCE_INFO[key].label} tidak dapat dibaca: ${error.message}`);
      }
    }
    const payload = {
      schema_version: 1,
      exported_at: new Date().toISOString(),
      master: localStorage.getItem(MASTER_KEY),
      resources
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spkrt-v2-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback("Backup data v2 berhasil dibuat. Simpan berkas di lokasi aman.");
  }

  async function importV2Backup(file) {
    const payload = JSON.parse(await file.text());
    if (!payload || payload.schema_version !== 1 || !payload.resources || typeof payload.resources !== "object") {
      throw new Error("Struktur backup v2 tidak dikenali.");
    }
    for (const key of Object.keys(RESOURCE_INFO)) {
      const pack = payload.resources[key];
      if (pack !== null && (!pack || !Array.isArray(pack.rows))) {
        throw new Error(`Bagian backup ${RESOURCE_INFO[key].label} tidak valid.`);
      }
    }
    let masterPackage = null;
    if (payload.master) {
      masterPackage = JSON.parse(payload.master);
      validateMasterPackage(masterPackage);
    }
    if (!window.confirm("Backup akan mengganti data impor v2 di perangkat ini. Lanjutkan?")) return;
    const currentMaster = localStorage.getItem(MASTER_KEY);
    localStorage.setItem(MASTER_PREVIOUS_KEY, currentMaster || JSON.stringify({ builtin: true }));
    for (const key of Object.keys(RESOURCE_INFO)) {
      const pack = payload.resources[key];
      if (pack) localStorage.setItem(RESOURCE_KEYS[key], JSON.stringify(pack));
      else localStorage.removeItem(RESOURCE_KEYS[key]);
    }
    if (masterPackage) localStorage.setItem(MASTER_KEY, payload.master);
    else localStorage.removeItem(MASTER_KEY);
    window.location.reload();
  }

  function bindEvents() {
    document.getElementById("v2-batch-run").addEventListener("click", runBatchMatch);
    document.getElementById("v2-limits-run").addEventListener("click", renderLimitChecks);
    document.getElementById("v2-probe-run").addEventListener("click", runProbing);
    document.getElementById("v2-unit-input").addEventListener("input", renderUnitResults);
    document.getElementById("v2-fish-input").addEventListener("input", renderFishResults);
    document.getElementById("v2-master-rollback").addEventListener("click", rollbackMaster);
    document.getElementById("v2-export-backup").addEventListener("click", () => {
      try {
        exportV2Backup();
      } catch (error) {
        setFeedback(`Ekspor backup gagal: ${error.message}`, true);
      }
    });

    document.getElementById("v2-import-backup").addEventListener("change", async event => {
      const input = event.target;
      if (!input.files || !input.files[0]) return;
      try {
        await importV2Backup(input.files[0]);
      } catch (error) {
        setFeedback(`Pemulihan backup gagal: ${error.message}`, true);
      } finally {
        input.value = "";
      }
    });

    document.getElementById("v2-import-list").addEventListener("change", async event => {
      const input = event.target.closest("[data-v2-resource]");
      if (!input || !input.files || !input.files[0]) return;
      const key = input.dataset.v2Resource;
      try {
        importResource(key, await input.files[0].text());
        renderResourceStatus();
        renderUnitResults();
        renderFishResults();
        setFeedback(`${RESOURCE_INFO[key].label} berhasil diimpor. Data tersimpan hanya di browser ini.`);
      } catch (error) {
        setFeedback(`Impor ${RESOURCE_INFO[key].label} gagal: ${error.message}`, true);
      } finally {
        input.value = "";
      }
    });

    document.getElementById("v2-master-file").addEventListener("change", async event => {
      const input = event.target;
      if (!input.files || !input.files[0]) return;
      try {
        await importMasterFile(input.files[0]);
      } catch (error) {
        setFeedback(`Pembaruan master gagal: ${error.message}`, true);
      } finally {
        input.value = "";
      }
    });
  }

  function initialize() {
    try {
      addInterface();
      bindEvents();
      updateMasterStatus();
      renderResourceStatus();
      renderUnitResults();
      renderFishResults();
      const meta = api.masterMeta;
      if (meta && meta.changes) {
        document.getElementById("v2-master-change-summary").textContent =
          `Perubahan dibanding versi sebelumnya: ${meta.changes.added} tambahan, ${meta.changes.removed} dihapus, ${meta.changes.changed} nama berubah; total ${meta.changes.total} rincian.`;
      }
    } catch (error) {
      console.error("Inisialisasi alat lapangan versi 2 gagal.", error);
    }
  }

  if (api.ready || api.loadError) initialize();
  else {
    window.addEventListener("spkrt-db-ready", initialize, { once: true });
    window.addEventListener("spkrt-db-error", initialize, { once: true });
  }
})();
