/* =====================================================================
 * Importer Database Buku 5 / File HTML v1 (GZIP+Base64) / JSON / CSV
 * Mendekompresi langsung di browser menggunakan DecompressionStream('gzip')
 * ===================================================================== */
(function () {
  function normKey(k) {
    return String(k || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function pad(v, n) {
    const s = String(v == null ? "" : v).trim();
    if (!s) return "";
    return /^\d+$/.test(s) ? s.padStart(n, "0") : s;
  }

  function normalizeRow(raw) {
    if (!raw) return null;

    // Support compact array formats from v1 exports
    if (Array.isArray(raw)) {
      if (raw.length < 2) return null;
      const joined = raw.map(x => String(x == null ? "" : x).trim());
      // Heuristics: if first looks like code digits
      const code = joined[0].replace(/\s+/g, "");
      const kel = code.slice(0, 2);
      return {
        kode: code,
        kelompok: /^\d{2}/.test(kel) ? kel : "",
        nama: joined[1] || "",
        kualitas: joined[2] || "",
        satuan: joined[3] || "",
        dokumen: joined[4] || (kel === "01" ? "HR" : (kel ? "BL" : "")),
        level: joined[5] || "KOMODITAS",
        verified: true,
        source: "Impor v1/Buku 5"
      };
    }

    if (typeof raw !== "object") return null;

    const map = {};
    Object.keys(raw).forEach((k) => {
      map[normKey(k)] = raw[k];
    });

    const kel = pad(map.kodekelompok || map.kelompok || map.kel || map.kdkel, 2);
    const sub = String(map.kodesubkelompok || map.subkelompok || map.sub || "").trim();
    const kls = String(map.kodekelas || map.kelas || map.kls || "").trim();
    const kkom = pad(map.kodekomoditas || map.kdkom || map.komoditasid, 3);
    const kkua = pad(map.kodekualitas || map.kdkual || map.kualitasid, 3);

    let kode = String(map.kode || map.code || map.idkomoditas || map.fullcode || "").replace(/\s+/g, "");
    if (!kode && kel) {
      kode = [kel, sub, kls, kkom, kkua].filter(Boolean).join("");
    }
    const derivedKel = kel || (kode.length >= 2 && /^\d{2}/.test(kode) ? kode.slice(0, 2) : "");

    const nama = String(
      map.namakomoditas || map.nama || map.name || map.komoditas || map.item || map.deskripsi || ""
    ).trim();
    const kualitas = String(
      map.namakualitas || map.kualitas || map.merek || map.quality || map.varian || ""
    ).trim();
    const satuan = String(map.satuan || map.unit || map.satuanstandar || "").trim();
    const level = String(map.level || "KOMODITAS").trim().toUpperCase();
    let dokumen = String(map.dokumen || map.kuesioner || map.form || "").trim().toUpperCase();
    if (!dokumen && derivedKel) {
      dokumen = derivedKel === "01" ? "HR" : (derivedKel === "10" ? "HR/BL" : "BL");
    }

    if (!kode && !nama) return null;

    return {
      kode,
      kelompok: derivedKel,
      nama: nama || "(Tanpa nama)",
      kualitas,
      satuan,
      dokumen,
      level,
      verified: true,
      source: "Impor Buku 5"
    };
  }

  function extractArray(parsed) {
    if (Array.isArray(parsed)) return parsed;
    if (!parsed || typeof parsed !== "object") return [];
    const candidateKeys = ["data", "items", "rows", "komoditas", "records", "master", "list"];
    for (const key of candidateKeys) {
      if (Array.isArray(parsed[key]) && parsed[key].length > 0) return parsed[key];
    }
    // Check nested
    for (const key of Object.keys(parsed)) {
      if (Array.isArray(parsed[key]) && parsed[key].length > 10) return parsed[key];
    }
    return [];
  }

  async function gunzipBase64(b64) {
    const clean = b64.replace(/\s+/g, "");
    const binStr = atob(clean);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return gunzipBytes(bytes);
  }

  async function gunzipBytes(bytes) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Browser ini belum mendukung DecompressionStream GZIP. Gunakan Chrome/Edge/Firefox terbaru atau ekstrak dulu dengan scripts/ekstrak_data_dari_v1.py.");
    }
    const ds = new DecompressionStream("gzip");
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    const resp = new Response(stream);
    return resp.text();
  }

  function parseCSV(text) {
    const firstLine = (text.split(/\r?\n/)[0] || "");
    const delim = (firstLine.split(";").length > firstLine.split(",").length) ? ";" : ",";
    const rows = [];
    let row = [];
    let cur = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(cur);
          cur = "";
        } else if (ch === "\n") {
          row.push(cur.replace(/\r$/, ""));
          rows.push(row);
          row = [];
          cur = "";
        } else {
          cur += ch;
        }
      }
    }
    if (cur.length || row.length) {
      row.push(cur.replace(/\r$/, ""));
      rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0].map(h => h.trim());
    const out = [];
    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      if (!cols.length || (cols.length === 1 && !cols[0].trim())) continue;
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = cols[c] != null ? cols[c] : "";
      }
      out.push(obj);
    }
    return out;
  }

  async function extractFromHtml(htmlText, onStatus) {
    // 1. Scan for GZIP+Base64 blob (GZIP header in Base64 starts with H4sI)
    onStatus("Memindai payload GZIP+Base64 di dalam file HTML...");
    const gzMatches = htmlText.match(/H4sI[A-Za-z0-9+/=\s]{100,}/g) || [];
    gzMatches.sort((a, b) => b.length - a.length);

    for (const candidate of gzMatches) {
      try {
        onStatus("Mendekompresi blok GZIP+Base64 (" + Math.round(candidate.length / 1024) + " KB)...");
        const jsonText = await gunzipBase64(candidate);
        const parsed = JSON.parse(jsonText);
        const arr = extractArray(parsed);
        if (arr.length > 0) return { rawRows: arr, method: "GZIP+Base64 dari HTML v1" };
      } catch (e) {
        // Try next candidate
      }
    }

    // 2. Fallback: look for large embedded JSON array script
    onStatus("Memindai array JSON tertanam...");
    const jsonBlocks = htmlText.match(/\[\s*\{[\s\S]{200,}?\}\s*\]/g) || [];
    jsonBlocks.sort((a, b) => b.length - a.length);
    for (const jb of jsonBlocks) {
      try {
        const parsed = JSON.parse(jb);
        if (Array.isArray(parsed) && parsed.length > 5) {
          return { rawRows: parsed, method: "Array JSON tertanam dari HTML" };
        }
      } catch (e) {}
    }

    throw new Error("Tidak ditemukan data komoditas GZIP+Base64 (H4sI...) atau JSON yang valid di file HTML tersebut. Pastikan file yang dipilih adalah file HTML Kamus SPKRT v1.");
  }

  async function importFile(file, onStatus) {
    const status = onStatus || function () {};
    const name = (file.name || "").toLowerCase();
    let rawRows = [];
    let method = "";

    if (name.endsWith(".gz")) {
      status("Membaca & mendekompresi file .gz...");
      const buf = new Uint8Array(await file.arrayBuffer());
      const text = await gunzipBytes(buf);
      if (name.endsWith(".csv.gz")) {
        rawRows = parseCSV(text);
        method = "CSV terkompresi (.csv.gz)";
      } else {
        rawRows = extractArray(JSON.parse(text));
        method = "JSON terkompresi (.json.gz)";
      }
    } else if (name.endsWith(".json")) {
      status("Membaca file JSON...");
      const text = await file.text();
      rawRows = extractArray(JSON.parse(text));
      method = "JSON";
    } else if (name.endsWith(".csv")) {
      status("Mengurai file CSV...");
      const text = await file.text();
      rawRows = parseCSV(text);
      method = "CSV";
    } else if (name.endsWith(".html") || name.endsWith(".htm")) {
      const text = await file.text();
      const res = await extractFromHtml(text, status);
      rawRows = res.rawRows;
      method = res.method;
    } else {
      throw new Error("Ekstensi file tidak didukung. Gunakan .html, .json, .json.gz, atau .csv.");
    }

    status("Menormalisasi " + rawRows.length.toLocaleString("id-ID") + " baris...");
    const normalized = [];
    for (let i = 0; i < rawRows.length; i++) {
      const nr = normalizeRow(rawRows[i]);
      if (nr) normalized.push(nr);
    }

    if (!normalized.length) {
      throw new Error("File terbaca, namun tidak ada baris komoditas valid yang dapat dinormalisasi.");
    }

    const meta = {
      fileName: file.name,
      method,
      count: normalized.length,
      importedAt: new Date().toISOString()
    };

    status("Menyimpan " + normalized.length.toLocaleString("id-ID") + " baris ke IndexedDB lokal...");
    await window.SPKRT_STORE.saveImportedDataset(normalized, meta);
    return { rows: normalized, meta };
  }

  async function tryAutoFetchHostedData(onStatus) {
    const paths = window.SPKRT_CONFIG.AUTO_DATA_PATHS || [];
    for (const p of paths) {
      try {
        const res = await fetch(p, { cache: "no-cache" });
        if (!res.ok) continue;
        let text = "";
        if (p.endsWith(".gz")) {
          const buf = new Uint8Array(await res.arrayBuffer());
          text = await gunzipBytes(buf);
        } else {
          text = await res.text();
        }
        const parsed = JSON.parse(text);
        const arr = extractArray(parsed);
        if (!arr.length) continue;
        if (onStatus) onStatus("Memuat database online " + p + "...");
        const normalized = [];
        for (let i = 0; i < arr.length; i++) {
          const nr = normalizeRow(arr[i]);
          if (nr) normalized.push(nr);
        }
        if (normalized.length > 0) {
          const meta = {
            fileName: p,
            method: "Auto-load online dari repo",
            count: normalized.length,
            importedAt: new Date().toISOString()
          };
          await window.SPKRT_STORE.saveImportedDataset(normalized, meta);
          return { rows: normalized, meta };
        }
      } catch (e) {
        // Silent — optional hosted file simply not present
      }
    }
    return null;
  }

  window.SPKRT_IMPORTER = {
    importFile,
    tryAutoFetchHostedData,
    normalizeRow
  };
})();
