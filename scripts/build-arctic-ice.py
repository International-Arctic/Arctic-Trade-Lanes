#!/usr/bin/env python3
"""Build public/atlas/arctic-ice-sept-median.json: the September median sea-ice
edge (climatology 1981-2010) from the NSIDC Sea Ice Index v4.0 polyline.

Source: NSIDC Sea Ice Index v4.0, monthly median extent, September 1981-2010
(NSIDC-0051, National Snow and Ice Data Center, public data with citation).
The shapefile is in the NSIDC polar stereographic grid (Hughes 1980 ellipsoid,
lat_ts 70, lon_0 -45); this script reprojects it to WGS84 lon/lat with pyproj
and stores the parts as plain arrays for the inline polar map.

Requires: pyshp (shapefile) and pyproj, both already used by the repo's
Python GIS tooling.

    python3 scripts/build-arctic-ice.py <median_extent_N_09_1981-2010_polyline_v4.0.shp>
"""
import json
import os
import sys
from pathlib import Path

import shapefile
from pyproj import CRS, Transformer

SRC_CRS = CRS.from_proj4(
    "+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 "
    "+a=6378273 +b=6356889.449 +units=m +no_defs"
)
OUT = Path(__file__).resolve().parent.parent / "public" / "atlas" / "arctic-ice-sept-median.json"
DEFAULT_SRC = (
    Path(__file__).resolve().parent.parent
    / "data" / "sources" / "nsidc-sea-ice-index"
    / "median_extent_N_09_1981-2010_polyline_v4.0.shp"
)


def main() -> int:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    if not src.exists():
        print(f"missing NSIDC shapefile: {src}", file=sys.stderr)
        print(__doc__.strip().splitlines()[-1], file=sys.stderr)
        return 2
    to_wgs84 = Transformer.from_crs(SRC_CRS, "EPSG:4326", always_xy=True)
    shape = shapefile.Reader(str(src)).shapes()[0]
    bounds = list(shape.parts) + [len(shape.points)]
    parts = []
    for k in range(len(shape.parts)):
        ring = []
        for x, y in shape.points[bounds[k]:bounds[k + 1]]:
            lon, lat = to_wgs84.transform(x, y)
            ring.append([round(lon, 3), round(lat, 3)])
        if len(ring) >= 2:
            parts.append(ring)
    payload = {
        "source": "NSIDC Sea Ice Index v4.0 -- September median sea-ice edge, 1981-2010",
        "citation": "Fetterer et al., Sea Ice Index v4.0, NSIDC: National Snow and Ice Data Center, doi:10.7265/9h8j-4f16",
        "month": 9,
        "period": "1981-2010",
        "grid": "NSIDC polar stereographic, Hughes 1980 ellipsoid, lat_ts 70, lon_0 -45",
        "parts": parts,
    }
    OUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf8")
    print(f"{OUT}: {len(parts)} parts, {sum(len(p) for p in parts)} points")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
