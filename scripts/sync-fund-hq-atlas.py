#!/usr/bin/env python3
"""
SYNC-FUND-HQ-ATLAS-20261220 -- carry the meter-close fund headquarters point
from the register CSV into every published atlas copy.

The funds CSV is the source of truth (scripts/fund-hq-geo.mjs fills
latitude/longitude from the head-office address). The atlas had kept its own
city-centroid copies of the same 48 funds, so the same fund sat on two
different points depending on the surface. This script rewrites each
ARC-FUND feature's geometry (and city / hq_address / geo_precision /
geo_source properties) in:

  atlas.4326.geojson, atlas.geojson, atlas.wgs84.geojson          (repo root)
  public/atlas.4326.geojson, public/atlas.geojson, ...            (served)
  public/atlas/atlas.4326.geojson, ...                            (served)

and re-projects the ARC-FUND points in the EPSG:3996 copies with pyproj
(the same transformation the published polar file already used).

Usage:
  python3 scripts/sync-fund-hq-atlas.py --check   fail if any copy differs
  python3 scripts/sync-fund-hq-atlas.py --apply   rewrite the files
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / "dataset" / "arctic_pension_sovereign_funds.csv"

WGS84_FILES = [
    "atlas.4326.geojson",
    "atlas.geojson",
    "atlas.wgs84.geojson",
    "public/atlas.4326.geojson",
    "public/atlas.geojson",
    "public/atlas.wgs84.geojson",
    "public/atlas/atlas.4326.geojson",
    "public/atlas/atlas.geojson",
    "public/atlas/atlas.wgs84.geojson",
]
POLAR_FILES = [
    "atlas.3996.geojson",
    "public/atlas.3996.geojson",
    "public/atlas/atlas.3996.geojson",
]


def load_rows():
    with CSV.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    out = {}
    for r in rows:
        if not r.get("hq_address"):
            raise SystemExit(f"{r['program_id']}: no hq_address -- run scripts/fund-hq-geo.mjs --apply first")
        out[r["program_id"]] = r
    return out


def patch(doc, rows, transformer=None):
    changed = 0
    for feat in doc.get("features", []):
        fid = str(feat.get("properties", {}).get("id", ""))
        row = rows.get(fid)
        if not row:
            continue
        lat, lng = float(row["latitude"]), float(row["longitude"])
        if transformer is not None:
            x, y = transformer.transform(lng, lat)
            feat["geometry"]["coordinates"] = [round(x, 3), round(y, 3)]
        else:
            feat["geometry"]["coordinates"] = [lng, lat]
        p = feat["properties"]
        p["city"] = row["city"]
        p["hq_address"] = row["hq_address"]
        p["geo_precision"] = row["geo_precision"]
        p["geo_source"] = row["geo_source"]
        changed += 1
    return changed


def main():
    apply = "--apply" in sys.argv
    rows = load_rows()
    transformer = None
    if any((ROOT / f).exists() for f in POLAR_FILES):
        from pyproj import Transformer

        transformer = Transformer.from_crs(4326, 3996, always_xy=True)
    drift = []
    for rel in WGS84_FILES + POLAR_FILES:
        path = ROOT / rel
        if not path.exists():
            continue
        original = path.read_text(encoding="utf-8")
        doc = json.loads(original)
        n = patch(doc, rows, transformer if rel in POLAR_FILES else None)
        if n != len(rows):
            drift.append(f"{rel}: patched {n} of {len(rows)} fund features")
            continue
        text = json.dumps(doc, ensure_ascii=False)
        if text != original.rstrip("\n"):
            drift.append(rel)
            if apply:
                path.write_text(text + "\n", encoding="utf-8")
    if apply:
        print(f"synced {len(WGS84_FILES) + len(POLAR_FILES)} atlas copies" if not drift else "synced with notes: " + "; ".join(drift))
        return 0
    if drift:
        print("DRIFT:", "; ".join(drift))
        return 1
    print(f"OK all atlas copies carry the register's HQ point ({len(rows)} funds)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
