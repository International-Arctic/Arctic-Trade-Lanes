#!/usr/bin/env python3
"""Assemble the DP World GIS OSINT bundle for ArcticTradeLanes.com.
Inputs (all already local, fetched from official DP World endpoints / OSM):
  dpworld.geojson               - terminals + logistics parks (geocoded)
  dp_rail-data.min.json         - official rail intermodal hub data
  dp_shipping-line-generated.json, dp_unifeeder-generated.json
  countries_ports.txt           - country list from dpworld.com/en/ports-terminals
Outputs in ../public/dpworld/:
  dpworld.geojson, dpworld-rail.geojson, dpworld-routes.json,
  dpworld-coverage.geojson, dpworld-manifest.json
"""
import json, os, time, collections

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "public", "dpworld"))
os.makedirs(OUT, exist_ok=True)
now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

def dump(name, obj):
    path = os.path.join(OUT, name)
    with open(path, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    print(name, os.path.getsize(path), "bytes")

terminals = json.load(open(os.path.join(HERE, "dpworld.geojson")))
tfeats = terminals["features"]

# --- rail intermodal layer (official coordinates) ---
rail = json.load(open(os.path.join(HERE, "dp_rail-data.min.json")))
rfeats, seen = [], set()
for hubk, hub in rail["railHubs"].items():
    for c in hub["countries"]:
        for loc in c["locations"]:
            for t in loc["terminals"]:
                key = (t.get("name"), t["position"]["lat"], t["position"]["lng"])
                if key in seen:
                    continue
                seen.add(key)
                rfeats.append({
                    "type": "Feature",
                    "id": f"DPW-RAIL-{len(rfeats)+1:03d}",
                    "properties": {
                        "layer": "dpworld-rail", "name": t.get("name", ""),
                        "aka": t.get("aka", ""), "operator": t.get("operator", ""),
                        "country": c["countryCode"], "iso3": c["countryCode"],
                        "city": loc.get("name", ""), "hub": hubk,
                        "terminal_type": "rail-intermodal",
                        "operator_network": "DP World multimodal rail",
                        "coordinate_source": "map.dpworld.com rail-data (official)",
                    },
                    "geometry": {"type": "Point",
                                 "coordinates": [round(t["position"]["lng"], 6), round(t["position"]["lat"], 6)]},
                })
dump("dpworld-rail.geojson", {
    "type": "FeatureCollection", "name": "DP World rail intermodal network",
    "generated": now,
    "source": "https://map.dpworld.com/App/dist/mapdata/rail-data.min.json",
    "features": rfeats})

# --- shipping routes network (locode topology, no geometry invented) ---
routes = json.load(open(os.path.join(HERE, "dp_shipping-line-generated.json"), encoding="utf-8-sig"))
uni = json.load(open(os.path.join(HERE, "dp_unifeeder-generated.json"), encoding="utf-8-sig"))
services, locode_calls, dpw_calls = [], collections.Counter(), collections.Counter()
for line in routes.get("lines", []):
    cps = line.get("callingPoints", [])
    seq = [cp.get("locode") for cp in cps if cp.get("locode")]
    for cp in cps:
        lc = cp.get("locode")
        if lc:
            locode_calls[lc] += 1
            if cp.get("isDpWorld"):
                dpw_calls[lc] += 1
    if seq:
        services.append({"operator": "DP World shipping line", "abbr": line.get("abbr", ""),
                         "name": line.get("name", ""), "calling_points": seq,
                         "dpworld_calls": [cp["locode"] for cp in cps if cp.get("isDpWorld") and cp.get("locode")]})
uni_services = []
for svc in uni.get("services", []):
    cps = svc.get("callingPoints", [])
    seq = [cp.get("locode") for cp in cps if cp.get("locode")]
    if seq:
        uni_services.append({"operator": "Unifeeder",
                             "calling_points": seq,
                             "terminals": [cp.get("terminalName") for cp in cps if cp.get("terminalName")]})
dump("dpworld-routes.json", {
    "generated": now,
    "source": "https://map.dpworld.com/App/dist/mapdata/shipping-line-generated.json + unifeeder-generated.json",
    "note": "Locode call sequences as published by DP World; geometry intentionally omitted.",
    "services": services, "unifeeder_services": uni_services,
    "top_called_ports": locode_calls.most_common(50),
    "top_dpworld_ports": dpw_calls.most_common(50),
    "stats": {"services": len(services), "unifeeder_services": len(uni_services),
              "unique_ports_called": len(locode_calls)}})

# --- country coverage layer (official live list) ---
countries = json.load(open(os.path.join(HERE, "countries_ports.json")))
region_of = {c["iso2"]: c["region"] for c in countries}
for f in tfeats:
    f["properties"]["region"] = region_of.get(f["properties"].get("iso2"), "")
by_cc = collections.Counter(f["properties"].get("iso2") for f in tfeats)
cfeats = []
for c in countries:
    cc = c["iso2"]
    pts = [f["geometry"]["coordinates"] for f in tfeats if f["properties"].get("iso2") == cc]
    if pts:
        lon = sum(p[0] for p in pts) / len(pts)
        lat = sum(p[1] for p in pts) / len(pts)
        anchored = True
    else:
        lon, lat, anchored = 0.0, 0.0, False
    prop = {"layer": "dpworld-coverage", "name": c["country"], "iso2": cc, "region": c["region"],
            "terminal_count": by_cc.get(cc, 0),
            "source": "https://www.dpworld.com/en/ports-terminals (By Location menu, fetched live)",
            "has_coordinates": anchored}
    if anchored:
        cfeats.append({"type": "Feature", "id": f"DPW-COV-{cc}", "properties": prop,
                       "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]}})
    else:
        cfeats.append({"type": "Feature", "id": f"DPW-COV-{cc}", "properties": prop, "geometry": None})
dump("dpworld-coverage.geojson", {
    "type": "FeatureCollection", "name": "DP World country coverage (official country list)",
    "generated": now, "features": cfeats})

# --- manifest ---
types = collections.Counter(f["properties"].get("terminal_type") for f in tfeats)
regions = collections.Counter(f["properties"].get("region") for f in tfeats)
dump("dpworld-manifest.json", {
    "name": "DP World GIS OSINT bundle", "generated": now,
    "sources": [
        "https://www.dpworld.com/en/ports-terminals (country coverage)",
        "https://map.dpworld.com (logistics parks, rail, shipping lines, unifeeder)",
        "OpenStreetMap Nominatim (terminal geocoding)",
        "https://searates.com (terminal enumeration cross-reference)"],
    "counts": {"terminals_and_parks": len(tfeats), "rail_terminals": len(rfeats),
               "countries_official_list": len(countries),
               "countries_with_points": sum(1 for f in cfeats if f["geometry"]),
               "shipping_services": len(services), "unifeeder_services": len(uni_services),
               "unique_ports_called": len(locode_calls)},
    "terminal_types": dict(types), "regions": dict(regions)})
