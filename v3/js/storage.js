/* =====================================================================
 * Storage Layer — IndexedDB (database Buku 5 besar) + localStorage (catatan)
 * 100% lokal di perangkat pengguna, tidak mengirim data ke server mana pun.
 * ===================================================================== */
(function () {
  const DB_NAME = "spkrt_3376_v2_db";
  const DB_VERSION = 1;
  const STORE_ITEMS = "komoditas";
  const STORE_META = "meta";

  const KEYS = {
    theme: "spkrt3376_theme",
    lkCart: "spkrt3376_lk_cart",
    kkItems: "spkrt3376_kk_items",
    kkHeader: "spkrt3376_kk_header",
    checklist: "spkrt3376_checklist_s",
    scheduleDone: "spkrt3376_schedule_done",
    customSchedule: "spkrt3376_custom_schedule",
    favorites: "spkrt3376_favorites",
    recent: "spkrt3376_recent",
    blCompare: "spkrt3376_bl_compare",
    lastRoute: "spkrt3376_last_route"
  };

  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeLS(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB tidak didukung di browser ini"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_ITEMS)) {
          db.createObjectStore(STORE_ITEMS, { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Gagal membuka IndexedDB"));
    });
  }

  async function saveImportedDataset(rows, meta) {
    const db = await openIDB();
    // Clear old items first
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_ITEMS, STORE_META], "readwrite");
      tx.objectStore(STORE_ITEMS).clear();
      tx.objectStore(STORE_META).put({ key: "dataset", value: meta });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Insert in chunks to stay gentle on 4GB RAM / Android devices
    const CHUNK = 1500;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ITEMS, "readwrite");
        const st = tx.objectStore(STORE_ITEMS);
        for (let j = 0; j < slice.length; j++) {
          st.add(slice[j]);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    db.close();
  }

  async function loadImportedDataset() {
    try {
      const db = await openIDB();
      const meta = await new Promise((resolve) => {
        const tx = db.transaction(STORE_META, "readonly");
        const req = tx.objectStore(STORE_META).get("dataset");
        req.onsuccess = () => resolve(req.result ? req.result.value : null);
        req.onerror = () => resolve(null);
      });
      if (!meta || !meta.count) {
        db.close();
        return { rows: [], meta: null };
      }
      const rows = await new Promise((resolve) => {
        const tx = db.transaction(STORE_ITEMS, "readonly");
        const req = tx.objectStore(STORE_ITEMS).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
      db.close();
      return { rows, meta };
    } catch (e) {
      return { rows: [], meta: null };
    }
  }

  async function clearImportedDataset() {
    try {
      const db = await openIDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_ITEMS, STORE_META], "readwrite");
        tx.objectStore(STORE_ITEMS).clear();
        tx.objectStore(STORE_META).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportAllLocalData() {
    const dump = {
      app: "kamus-spkrt-3376-v2",
      version: window.SPKRT_CONFIG.VERSION,
      exportedAt: new Date().toISOString(),
      data: {}
    };
    Object.keys(KEYS).forEach((k) => {
      dump.data[k] = readLS(KEYS[k], null);
    });
    return dump;
  }

  function importAllLocalData(dump) {
    if (!dump || !dump.data || typeof dump.data !== "object") {
      throw new Error("Format backup JSON tidak valid.");
    }
    Object.keys(KEYS).forEach((k) => {
      if (dump.data[k] !== undefined && dump.data[k] !== null) {
        writeLS(KEYS[k], dump.data[k]);
      }
    });
    return true;
  }

  window.SPKRT_STORE = {
    KEYS,
    readLS,
    writeLS,
    saveImportedDataset,
    loadImportedDataset,
    clearImportedDataset,
    exportAllLocalData,
    importAllLocalData
  };
})();
