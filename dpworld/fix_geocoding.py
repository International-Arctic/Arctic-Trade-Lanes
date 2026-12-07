"""Re-geocode the entries whose Nominatim match landed on a university, museum,
castle or unrelated office, and downgrade city-level matches to city-centroid.

Reproducible: the corrected query is stored in geocode_cache.json under
`fix_query`, so a rerun reuses exactly the same string.
"""
import json, re, time, urllib.parse, urllib.request

UA = "ArcticTradeLanes-GIS-OSINT/1.0 (research; contact cto@arctictradelanes.com)"
FIXES = {
    # key -> better query
    "DP World Pusan|Busan|KR": "Busan Port, Busan, South Korea",
    "DP World Gothenburg|Gothenburg|SE": "Port of Gothenburg, Gothenburg, Sweden",
    "DP World Prague|Prague|CZ": "Prague, Czechia",
    "DP World Qingdao|Qingdao|CN": "Qingdao Port, Qingdao, China",
    "DP World Yantai|Yantai|CN": "Yantai Port, Yantai, China",
    "DP World Tianjin|Tianjin|CN": "Tianjin Port, Tianjin, China",
    "DP World Nuremberg|Nuremberg|DE": "Nürnberg Hafen, Nürnberg, Germany",
    "DP World Karachi Qasim|Karachi|PK": "Port Qasim, Karachi, Pakistan",
    "PARK|UK|GB": "London Gateway, Stanford-le-Hope, United Kingdom",
    "PARK|South Carolina|US": "Port of Charleston, South Carolina, United States",
    "PARK|Mumbai|IN": "Nhava Sheva, Navi Mumbai, India",
}
ISO = {"KR": "KR", "SE": "SE", "CZ": "CZ", "CN": "CN", "DE": "DE", "PK": "PK",
       "GB": "GB", "US": "US", "IN": "IN"}

def search(q):
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(
        {"q": q, "format": "json", "limit": 3, "addressdetails": 1})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode())

cache = json.load(open("geocode_cache.json"))
for key, q in FIXES.items():
    iso2 = key.split("|")[2]
    coord = None
    for hit in search(q):
        cc = (hit.get("address", {}) or {}).get("country_code", "").upper()
        if cc == iso2:
            coord = [float(hit["lon"]), float(hit["lat"])]
            match = hit.get("display_name", "")[:140]
            break
    else:
        match = "no-match"
    cache[key] = {"coord": coord, "fix_query": q,
                  "info": {"match": match, "precision": "fixed-query"}}
    print(key, "->", coord, match[:80])
    time.sleep(1.1)
json.dump(cache, open("geocode_cache.json", "w"), indent=0)
