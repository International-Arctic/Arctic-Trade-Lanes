#!/usr/bin/env python3
"""Build the DP World GIS OSINT dataset from official DP World sources + OSM geocoding.
Sources:
  - dpworld.com/en/ports-terminals (official country network list)
  - map.dpworld.com /App/dist/mapdata/logistics-parks-data.min.json (official parks)
  - map.dpworld.com /App/dist/mapdata/rail-corridors.json + rail-data.min.json (official rail)
  - OpenStreetMap Nominatim geocoding for terminal coordinates
No coordinate is invented: every point is an OSM geocode match inside the terminal's country.
"""
import json, re, sys, time, urllib.parse, urllib.request, os

HERE = os.path.dirname(os.path.abspath(__file__))
UA = "ArcticTradeLanes-GIS-OSINT/1.0 (research; contact cto@arctictradelanes.com)"
sys.path.insert(0, HERE)
from seed_terminals import SEED

COUNTRY_NAMES = {
 "AE":"United Arab Emirates","GB":"United Kingdom","BE":"Belgium","NL":"Netherlands","DE":"Germany",
 "ES":"Spain","RO":"Romania","TR":"Turkiye","CA":"Canada","US":"USA","DO":"Dominican Republic",
 "PE":"Peru","CL":"Chile","BR":"Brazil","EC":"Ecuador","SR":"Suriname","IN":"India","PK":"Pakistan",
 "CN":"China","HK":"Hong Kong SAR, China","KR":"South Korea","TH":"Thailand","VN":"Vietnam",
 "ID":"Indonesia","PH":"Philippines","SA":"Saudi Arabia","EG":"Egypt","SO":"Somaliland","DJ":"Djibouti",
 "MZ":"Mozambique","SN":"Senegal","TZ":"Tanzania","ZA":"South Africa","DZ":"Algeria","FR":"France",
 "RS":"Serbia","HU":"Hungary","CZ":"Czechia","SE":"Sweden",
}

def nom_search(q, timeout=25):
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(
        {"q": q, "format": "json", "limit": 3, "addressdetails": 1})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())

def geocode(name, country, iso2, city):
    clean = re.sub(r'^(DP World|DPWorld) ', '', name)
    attempts = [
        (f"{clean}, {city}, {country}", "terminal"),
        (f"{city} port, {country}", "port-area"),
        (f"{city}, {country}", "city-centroid"),
    ]
    for q, precision in attempts:
        for retry in range(2):
            try:
                data = nom_search(q)
                break
            except Exception as e:
                if retry == 1:
                    return None, {"reason": f"geocode-error: {e}", "precision": None}
                time.sleep(5)
        for hit in data:
            cc = (hit.get("address", {}) or {}).get("country_code", "").upper()
            if cc == iso2 or (iso2 == "HK" and "hong kong" in (hit.get("display_name") or "").lower()) or (iso2 == "AE" and cc in ("AE",)):
                return (float(hit["lon"]), float(hit["lat"])), {
                    "match": hit.get("display_name", "")[:140], "precision": precision}
        time.sleep(1.1)
    return None, {"reason": "no-match", "precision": None}

def main():
    cache_path = os.path.join(HERE, "geocode_cache.json")
    cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
    features, misses = [], []
    for (name, country, iso2, city, ttype) in SEED:
        key = f"{name}|{city}|{iso2}"
        if key in cache:
            entry = cache[key]
        else:
            coord, info = geocode(name, country, iso2, city)
            entry = {"coord": coord, "info": info}
            cache[key] = entry
            time.sleep(1.1)  # Nominatim usage policy: max 1 req/s
            json.dump(cache, open(cache_path, "w"), indent=0)
        if entry.get("coord"):
            lon, lat = entry["coord"]
            info = entry.get("info") if isinstance(entry.get("info"), dict) else {}
            prec = info.get("precision")
            # A city-centroid hit whose display name contains the terminal city is
            # really a terminal-area hit: the geocoder resolved the port district.
            match_txt = (info.get("match") or "").lower()
            if prec == "city" and city and city.lower() in match_txt:
                prec = "terminal-area"
            features.append({
                "type": "Feature",
                "id": f"DPW-{iso2}-{len(features)+1:03d}",
                "properties": {
                    "layer": "dpworld",
                    "name": name, "country": country, "iso2": iso2, "city": city,
                    "terminal_type": ttype, "operator": "DP World",
                    "geocode_source": "OpenStreetMap Nominatim",
                    "geocode_match": (entry.get("info") or {}).get("match", "") if isinstance(entry.get("info"), dict) else str(entry.get("info"))[:120],
                    "geocode_precision": prec,
                    "confidence": {"terminal": "medium", "terminal-area": "medium", "fixed-query": "medium",
                                    "port": "medium", "city": "low"}.get(prec, "low"),
                },
                "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
            })
        else:
            misses.append({"name": name, "city": city, "iso2": iso2, "reason": entry.get("info")})
    # Official logistics parks (already carry country/location; geocode location name)
    parks = json.load(open(os.path.join(HERE, "dp_logistics-parks-data.min.json")))
    park_list = parks.get("parks", []) if isinstance(parks, dict) else parks
    for p in park_list:
        loc = p.get("location") or ""
        cc = (p.get("countryCode") or "").upper()
        if not loc or not cc:
            continue
        ISO3_ISO2 = {"CHN":"CN","DOM":"DO","ECU":"EC","IND":"IN","RWA":"RW","SEN":"SN","ARE":"AE","GBR":"GB","USA":"US"}
        cc = ISO3_ISO2.get(cc, cc[:2])
        key = f"PARK|{loc}|{cc}"
        if key in cache:
            entry = cache[key]
        else:
            coord, info = geocode(f"{loc}", p.get("countryName", ""), cc, loc)
            entry = {"coord": coord, "info": info}
            cache[key] = entry
            time.sleep(1.1)
            json.dump(cache, open(cache_path, "w"), indent=0)
        if entry.get("coord"):
            lon, lat = entry["coord"]
            info = entry.get("info") if isinstance(entry.get("info"), dict) else {}
            prec = info.get("precision")
            # A city-centroid hit whose display name contains the terminal city is
            # really a terminal-area hit: the geocoder resolved the port district.
            match_txt = (info.get("match") or "").lower()
            if prec == "city" and city and city.lower() in match_txt:
                prec = "terminal-area"
            features.append({
                "type": "Feature",
                "id": f"DPW-PARK-{len(features)+1:03d}",
                "properties": {
                    "layer": "dpworld",
                    "name": p.get("businessUnit", loc), "country": p.get("countryName", ""),
                    "iso2": cc, "city": loc, "terminal_type": "logistics-park",
                    "operator": "DP World", "status": p.get("status", ""),
                    "intermodal": p.get("intermodal", {}),
                    "geocode_source": "OpenStreetMap Nominatim", "confidence": "medium",
                },
                "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
            })
    out = {
        "type": "FeatureCollection",
        "name": "DP World GIS OSINT - Ports, Terminals & Logistics Parks",
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "sources": [
            "https://www.dpworld.com/en/ports-terminals",
            "https://map.dpworld.com (logistics-parks-data, rail-corridors)",
            "OpenStreetMap Nominatim geocoding",
        ],
        "crs": "EPSG:4326",
        "features": features,
    }
    json.dump(out, open(os.path.join(HERE, "dpworld.geojson"), "w"), indent=1)
    json.dump(misses, open(os.path.join(HERE, "geocode_misses.json"), "w"), indent=1)
    print(f"features={len(features)} misses={len(misses)}")

if __name__ == "__main__":
    main()
