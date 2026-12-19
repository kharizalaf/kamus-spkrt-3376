#!/usr/bin/env python3
"""
Ekstrak payload GZIP+Base64 (atau array JSON) dari file HTML Kamus SPKRT v1
menjadi data/komoditas-full.json dan data/komoditas-full.json.gz agar seluruh
40.989 baris Buku 5 otomatis dapat dimuat online oleh semua petugas.

Penggunaan di Windows 11 (Command Prompt / PowerShell):
    python scripts/ekstrak_data_dari_v1.py "Kamus_SPKRT_2027_Kota_Tegal_3376_PWA.html"
"""
import sys, re, base64, gzip, json, os

def extract_array(parsed):
    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict):
        for k in ["data", "items", "rows", "komoditas", "records", "master", "list"]:
            if isinstance(parsed.get(k), list) and len(parsed[k]) > 0:
                return parsed[k]
        for v in parsed.values():
            if isinstance(v, list) and len(v) > 10:
                return v
    return []

def main():
    if len(sys.argv) < 2:
        print("Pemakaian: python scripts/ekstrak_data_dari_v1.py <path_file_html_v1>")
        sys.exit(1)

    src = sys.argv[1]
    if not os.path.exists(src):
        print(f"File tidak ditemukan: {src}")
        sys.exit(1)

    with open(src, "r", encoding="utf-8", errors="ignore") as f:
        html = f.read()

    rows = None
    method = ""

    # 1. Scan Base64 GZIP blobs (header 0x1f 0x8b 0x08 -> 'H4sI')
    candidates = sorted(re.findall(r"H4sI[A-Za-z0-9+/=\s]{100,}", html), key=len, reverse=True)
    for c in candidates:
        clean = re.sub(r"\s+", "", c)
        try:
            raw = gzip.decompress(base64.b64decode(clean))
            parsed = json.loads(raw.decode("utf-8"))
            arr = extract_array(parsed)
            if arr:
                rows = arr
                method = "GZIP+Base64"
                break
        except Exception:
            continue

    # 2. Fallback: raw JSON array inside script
    if rows is None:
        blocks = sorted(re.findall(r"\[\s*\{[\s\S]{200,}?\}\s*\]", html), key=len, reverse=True)
        for b in blocks:
            try:
                parsed = json.loads(b)
                if isinstance(parsed, list) and len(parsed) > 5:
                    rows = parsed
                    method = "JSON tertanam"
                    break
            except Exception:
                continue

    if not rows:
        print("GAGAL: Tidak ditemukan payload GZIP+Base64 (H4sI...) atau array JSON di file tersebut.")
        sys.exit(2)

    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    os.makedirs(out_dir, exist_ok=True)
    out_json = os.path.join(out_dir, "komoditas-full.json")
    out_gz = os.path.join(out_dir, "komoditas-full.json.gz")

    payload_bytes = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with open(out_json, "wb") as f:
        f.write(payload_bytes)
    with gzip.open(out_gz, "wb", compresslevel=9) as f:
        f.write(payload_bytes)

    print(f"BERHASIL ({method}): {len(rows):,} baris diekstrak!")
    print(f" - {out_json} ({len(payload_bytes)/1024/1024:.2f} MB)")
    print(f" - {out_gz} ({os.path.getsize(out_gz)/1024/1024:.2f} MB)")
    print("Langkah berikutnya: unggah data/komoditas-full.json.gz (atau .json) ke GitHub di folder data/.")

if __name__ == "__main__":
    main()
