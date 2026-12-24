#!/usr/bin/env python3
"""Build the Arctic public assets register.

The register is a curated OSINT dataset of publicly owned or publicly funded
Arctic assets: nuclear icebreakers and nuclear cargo ships, scientific
stations, satellite ground stations, spaceports, Norwegian public structures,
icebreakers, coast guard vessels and research vessels.

Every fact carries the source indexes behind it and a grade:
  A -- primary record (operator, government, institute, official register)
  B -- reliable secondary record (Wikipedia, OSM object, press, filed report)
  C -- our own inference or a settlement-level placement

Coordinates are never invented. A mobile vessel is pinned at its homeport or
build yard and says so in location.role; a station inside a research village
is pinned at the village with precision "locality" unless a distinct OSM
object or published coordinate exists.

Outputs (written at the end):
  data/arctic-public-assets.json
  data/arctic-public-assets.geojson
  dataset/arctic_public_assets.csv

Run: python3 scripts/build-arctic-public-assets.py
"""
from __future__ import annotations

import csv
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
AS_OF = "2026-12-19"
SCHEMA = "atl-arctic-public-assets/1"
ORIGIN = "https://arctictradelanes.com"

KINDS = {
    "nuclear_icebreaker", "nuclear_cargo_ship", "research_station",
    "satellite_ground_station", "spaceport", "public_structure",
    "coast_guard_vessel", "icebreaker", "research_vessel",
}
STATUSES = {
    "in_service", "under_construction", "launched", "laid_up", "museum",
    "decommissioned", "seasonal", "planned",
}
OWNERSHIP = {
    "state", "state_enterprise", "university", "research_institute",
    "military", "intergovernmental", "community_corporation", "mixed",
}
PRECISION = {"site", "facility", "locality", "port", "region"}
ROLES = {"site", "homeport", "builder", "operator_hq", "museum_berth", "mothball"}
BANDS = {"arctic", "subarctic", "gateway"}


def wiki(title: str, lang: str = "en") -> dict:
    return {
        "publisher": "Wikipedia",
        "title": title,
        "url": f"https://{lang}.wikipedia.org/wiki/{title.replace(' ', '_')}",
        "retrieved": AS_OF,
        "kind": "encyclopedia",
        "license": "CC BY-SA 4.0",
    }


def osm(oid: str, what: str) -> dict:
    kind, num = oid.split("/")
    return {
        "publisher": "OpenStreetMap contributors",
        "title": what,
        "url": f"https://www.openstreetmap.org/{kind}/{num}",
        "retrieved": AS_OF,
        "kind": "map",
        "license": "ODbL 1.0",
    }


def web(publisher: str, title: str, url: str, kind: str = "primary",
        license: str | None = None) -> dict:
    out = {"publisher": publisher, "title": title, "url": url,
           "retrieved": AS_OF, "kind": kind}
    if license:
        out["license"] = license
    return out


def loc(lat: float, lon: float, place: str, role: str = "site",
        precision: str = "site", precision_m: int | None = None,
        band: str | None = None, note: str | None = None) -> dict:
    if band is None:
        band = "arctic" if lat >= 66.5622 else ("subarctic" if lat >= 60 else "gateway")
    out = {
        "lat": round(float(lat), 6), "lon": round(float(lon), 6), "place": place,
        "role": role, "precision": precision, "precision_m": precision_m,
        "arctic_band": band,
    }
    if note:
        out["note"] = note
    return out


def F(k: str, v: str, *sources: dict, grade: str = "B") -> tuple:
    if not sources:
        raise ValueError(f"fact {k!r} has no source")
    return (k, v, list(sources), grade)


class Entry:
    def __init__(self, id: str, kind: str, name: str, country: str, iso2: str,
                 operator: str, ownership: str, status: str, *,
                 location: dict, name_local: str | None = None,
                 klass: str | None = None, commissioned: int | None = None,
                 tags: tuple[str, ...] = (), note: str | None = None,
                 vessel: dict | None = None, station: dict | None = None,
                 structure: dict | None = None, sources: tuple = (),
                 facts: tuple = ()):
        if kind not in KINDS:
            raise ValueError(f"{id}: unknown kind {kind}")
        if status not in STATUSES:
            raise ValueError(f"{id}: unknown status {status}")
        if ownership not in OWNERSHIP:
            raise ValueError(f"{id}: unknown ownership {ownership}")
        if location["role"] not in ROLES:
            raise ValueError(f"{id}: unknown location role {location['role']}")
        self.id = id
        self.kind = kind
        self.name = name
        self.name_local = name_local
        self.country = country
        self.iso2 = iso2
        self.operator = operator
        self.ownership = ownership
        self.status = status
        self.klass = klass
        self.commissioned = commissioned
        self.location = location
        self.tags = list(tags)
        self.note = note
        self.vessel = vessel
        self.station = station
        self.structure = structure
        self.sources: list[dict] = []
        self.facts: list[dict] = []
        for s in sources:
            self.source(s)
        for k, v, ss, grade in facts:
            self.fact(k, v, *ss, grade=grade)
        if not self.facts:
            raise ValueError(f"{id}: at least one fact is required")

    def source(self, s: dict) -> int:
        for i, existing in enumerate(self.sources):
            if existing["url"] == s["url"]:
                return i
        self.sources.append(s)
        return len(self.sources) - 1

    def fact(self, key: str, value: str, *sources: dict, grade: str = "B") -> int:
        idx = [self.source(s) for s in sources]
        self.facts.append({"k": key, "v": value, "grade": grade, "src": idx})
        return len(self.facts) - 1

    def to_dict(self) -> dict:
        d = {
            "id": self.id, "kind": self.kind, "name": self.name,
            "country": self.country, "iso2": self.iso2,
            "operator": self.operator, "ownership": self.ownership,
            "status": self.status, "location": self.location,
            "facts": self.facts, "sources": self.sources, "tags": self.tags,
        }
        if self.name_local:
            d["name_local"] = self.name_local
        if self.klass:
            d["class"] = self.klass
        if self.commissioned is not None:
            d["commissioned"] = self.commissioned
        if self.note:
            d["note"] = self.note
        for key in ("vessel", "station", "structure"):
            value = getattr(self, key)
            if value:
                d[key] = value
        return d


REG: list[Entry] = []


def add(*args, **kwargs) -> Entry:
    e = Entry(*args, **kwargs)
    REG.append(e)
    return e


# --------------------------------------------------------------------------
# Shared sources
# --------------------------------------------------------------------------
WNA_RU = web(
    "World Nuclear Association", "Nuclear Power in Russia",
    "https://world-nuclear.org/information-library/country-profiles/countries-o-s/russia-nuclear-power",
)
WNA_SHIPS = web(
    "World Nuclear Association", "Nuclear-Powered Ships",
    "https://world-nuclear.org/information-library/non-power-nuclear-applications/transport/nuclear-powered-ships",
)
OSM_ATOMFLOT = osm("way/67790285", "Atomflot base, Murmansk")
OSM_BALTIC = osm("relation/8702900", "Baltic Shipyard, Saint Petersburg")
OSM_LENIN = osm("way/544468106", "Icebreaker Lenin, Murmansk")
OSM_BOLSHOY = osm("relation/6039852", "Bolshoy Kamen, Primorsky Krai")

ATOMFLOT = loc(69.043463, 33.073306, "Atomflot base, Murmansk, Murmansk Oblast, Russia",
               role="homeport", precision="port", precision_m=5000,
               note="Vessel homeport. A mobile asset is never given a fake live position here.")
BALTIC = loc(59.923534, 30.260156, "Baltic Shipyard, Saint Petersburg, Russia",
             role="builder", precision="facility", precision_m=800)
MURMANSK_MUSEUM = loc(68.974695, 33.059435, "Icebreaker Lenin museum berth, Murmansk, Russia",
                     role="museum_berth", precision="site", precision_m=120)
BOLSHOY = loc(43.112119, 132.350910, "Bolshoy Kamen, Primorsky Krai, Russia",
              role="builder", precision="locality", precision_m=8000, band="gateway")

# --------------------------------------------------------------------------
# Nuclear icebreakers and nuclear cargo ships
# --------------------------------------------------------------------------
add(
    "ARC-PA-ARKTIKA", "nuclear_icebreaker", "NS Arktika", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Арктика", klass="Project 22220 (LK-60Ya)",
    commissioned=2020, tags=("nuclear", "icebreaker", "northern-sea-route", "22220"),
    vessel={"ice_class": "RMRS Icebreaker9", "length_m": 173.3, "beam_m": 34,
            "displacement_t": 33327, "propulsion_mw": 60,
            "reactors": [{"type": "RITM-200", "count": 2, "thermal_mw": 175}]},
    note="Pinned at the Atomflot base. A vessel is a mobile asset: this is a homeport, not a live AIS position.",
    facts=(
        F("class", "Lead ship of Project 22220; the largest and most powerful icebreaker class built at the time",
          wiki("Arktika (2016 icebreaker)")),
        F("builder", "Baltic Shipyard, Saint Petersburg",
          wiki("Arktika (2016 icebreaker)"), OSM_BALTIC),
        F("service", "Entered service in October 2020; 60 MW on shafts; 40-year design life", WNA_RU, grade="A"),
        F("vessel.reactors", "Two RITM-200 reactors, 175 MW thermal each", wiki("Arktika (2016 icebreaker)")),
        F("vessel.propulsion_mw", "60 MW", WNA_RU, grade="A"),
        F("vessel.length_m", "173.3 m", wiki("Arktika (2016 icebreaker)")),
        F("vessel.beam_m", "34 m", wiki("Arktika (2016 icebreaker)")),
        F("vessel.displacement_t", "33,327 t", wiki("Arktika (2016 icebreaker)")),
        F("vessel.ice_class", "RMRS Icebreaker9", wiki("Arktika (2016 icebreaker)")),
    ),
)

add(
    "ARC-PA-SIBIR", "nuclear_icebreaker", "NS Sibir", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Сибирь", klass="Project 22220 (LK-60Ya)",
    commissioned=2021, tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg; laid down 2015, launched 2017, delivered December 2021",
          wiki("Sibir (2017 icebreaker)"), OSM_BALTIC),
        F("service", "Second Project 22220 ship; entered service in 2021", WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-URAL", "nuclear_icebreaker", "NS Ural", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Урал", klass="Project 22220 (LK-60Ya)",
    commissioned=2022, tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg; laid down 2016, launched 2019, delivered 2022",
          wiki("Ural (icebreaker)"), OSM_BALTIC),
        F("service", "Third Project 22220 ship; entered service in 2022", WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-YAKUTIA", "nuclear_icebreaker", "NS Yakutia", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Якутия", klass="Project 22220 (LK-60Ya)",
    commissioned=2025, tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg; laid down 2020, launched 2022, delivered in early 2025",
          wiki("Yakutiya (icebreaker)"), WNA_RU, OSM_BALTIC),
        F("service", "Fourth Project 22220 ship", WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-CHUKOTKA", "nuclear_icebreaker", "NS Chukotka", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "under_construction",
    location=BALTIC, name_local="Чукотка", klass="Project 22220 (LK-60Ya)",
    tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the building yard while under construction.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg; laid down December 2020, launched November 2024",
          wiki("Chukotka (icebreaker)"), WNA_RU),
        F("schedule", "Mooring trials under way in March 2026; delivery deadline deferred to 2027 by a June 2026 government decree",
          WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-LENINGRAD", "nuclear_icebreaker", "NS Leningrad", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "under_construction",
    location=BALTIC, name_local="Ленинград", klass="Project 22220 (LK-60Ya)",
    tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the building yard while under construction.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg", wiki("Leningrad (2028 icebreaker)")),
        F("schedule", "Commissioning scheduled for December 2028", WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-STALINGRAD", "nuclear_icebreaker", "NS Stalingrad", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "under_construction",
    location=BALTIC, name_local="Сталинград", klass="Project 22220 (LK-60Ya)",
    tags=("nuclear", "icebreaker", "22220"),
    note="Pinned at the building yard while under construction.",
    facts=(
        F("builder", "Baltic Shipyard, Saint Petersburg", wiki("Stalingrad (icebreaker)")),
        F("schedule", "Commissioning scheduled for December 2030", WNA_RU, grade="A"),
    ),
)

add(
    "ARC-PA-50LET", "nuclear_icebreaker", "NS 50 Let Pobedy", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="50 лет Победы", klass="Project 10521 (Arktika class)",
    commissioned=2007, tags=("nuclear", "icebreaker", "arctic-class"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("history", "Laid down 1989, construction halted 1994, restarted 2003, completed 2007",
          wiki("50 Let Pobedy")),
        F("homeport", "Murmansk", wiki("50 Let Pobedy")),
    ),
)

add(
    "ARC-PA-YAMAL", "nuclear_icebreaker", "NS Yamal", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Ямал", klass="Project 10521 (Arktika class)",
    commissioned=1992, tags=("nuclear", "icebreaker", "arctic-class"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("history", "Laid down in Leningrad in 1986; commissioned October 1992 after the Soviet breakup",
          wiki("Yamal (icebreaker)")),
        F("hull", "Double hull with a polymer coating and shiftable water ballast for icebreaking",
          wiki("Yamal (icebreaker)")),
    ),
)

add(
    "ARC-PA-TAYMYR", "nuclear_icebreaker", "NS Taymyr", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Таймыр", klass="Project 10521 (Taymyr class)",
    commissioned=1989, tags=("nuclear", "icebreaker", "shallow-draft"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("builder", "Helsinki Shipyard (Wärtsilä Marine) for the Soviet Union; delivered 7 April 1988",
          wiki("Taymyr (1987 icebreaker)")),
        F("role", "Shallow-draft nuclear icebreaker for river-mouth and estuarine work; sister ship Vaygach",
          wiki("Taymyr (1987 icebreaker)")),
    ),
)

add(
    "ARC-PA-VAYGACH", "nuclear_icebreaker", "NS Vaygach", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "in_service",
    location=ATOMFLOT, name_local="Вайгач", klass="Project 10521 (Taymyr class)",
    commissioned=1990, tags=("nuclear", "icebreaker", "shallow-draft"),
    note="Pinned at the Atomflot base, not at sea.",
    facts=(
        F("builder", "Helsinki Shipyard (Wärtsilä Marine); KLT-40 reactor installed at Baltic Shipyard, Saint Petersburg",
          wiki("Vaygach (1989 icebreaker)"), OSM_BALTIC),
        F("role", "Shallow-draught nuclear icebreaker; sister ship Taymyr",
          wiki("Vaygach (1989 icebreaker)")),
    ),
)

MARINELINK_10510 = web(
    "MarineLink", "Commissioning of Russia's 120MW Nuclear Icebreaker Postponed",
    "https://www.marinelink.com/news/commissioning-russias-mw-nuclear-513869", "press",
)
add(
    "ARC-PA-ROSSIYA", "nuclear_icebreaker", "NS Rossiya", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "under_construction",
    location=BOLSHOY, name_local="Россия", klass="Project 10510 (Leader)",
    tags=("nuclear", "icebreaker", "leader", "10510"),
    note="Pinned at the town of Bolshoy Kamen (Zvezda yard area), a locality-level placement, while under construction.",
    facts=(
        F("class", "Lead ship of the Project 10510 Leader series, intended to supersede Project 22220",
          MARINELINK_10510),
        F("builder", "Zvezda shipbuilding complex, Bolshoy Kamen, Primorsky Krai; construction underway since 2020",
          MARINELINK_10510, OSM_BOLSHOY),
        F("schedule", "Commissioning now scheduled for 2030, three years later than originally planned",
          MARINELINK_10510),
    ),
)

add(
    "ARC-PA-LENIN", "nuclear_icebreaker", "NS Lenin", "Russia", "RU",
    "Murmansk Shipping Company (historic); museum", "state", "museum",
    location=MURMANSK_MUSEUM, name_local="Ленин", klass="Project 1493",
    commissioned=1959, tags=("nuclear", "icebreaker", "museum", "historic"),
    note="Pinned on the OSM museum-berth object.",
    facts=(
        F("first", "The world's first nuclear-powered surface ship and first nuclear-powered civilian vessel",
          wiki("Lenin (1957 icebreaker)")),
        F("service", "Entered operation in 1959; worked the northern sea routes; decommissioned 1989",
          wiki("Lenin (1957 icebreaker)")),
        F("museum", "Preserved as a museum ship permanently based at Murmansk",
          wiki("Lenin (1957 icebreaker)"), OSM_LENIN),
    ),
)

add(
    "ARC-PA-SEVMORPUT", "nuclear_cargo_ship", "NS Sevmorput", "Russia", "RU",
    "FSUE Atomflot (Rosatom)", "state_enterprise", "laid_up",
    location=ATOMFLOT, name_local="Севморпуть", klass="LASH nuclear cargo ship",
    commissioned=1988, tags=("nuclear", "cargo", "lighter-aboard-ship"),
    note="Wikipedia records her as laid up; other trackers have listed her in operation. No live AIS fix is kept here. Pinned at the Atomflot homeport.",
    facts=(
        F("rare", "One of only four nuclear-powered merchant ships ever built", wiki("Sevmorput")),
        F("history", "Completed 31 December 1988; returned to service in 2016 after an extensive refit",
          wiki("Sevmorput")),
    ),
)

# ============================ scientific stations ============================
# Ny-Alesund is a research village, not a single asset: the national stations
# below are separate operators inside it. Where a station has a public OSM
# object or a published coordinate it gets that fix; otherwise the village
# coordinate is used and the row says "locality".
WIKI_NYAL = wiki("Ny-Ålesund")
WIKI_STATIONS = wiki("List of research stations in the Arctic")
NPI_SVERDRUP = web("Norwegian Polar Institute", "Sverdrup Station", "https://npolar.no/en/sverdrup")
AWIPEV = web("AWIPEV Arctic Research Station", "AWIPEV: About", "https://www.awipev.eu/about")
NYAL_PORTAL = web("Ny-Ålesund Research Station", "Ny-Ålesund Research Station", "https://nyalesundresearch.no")
OSM_ZEPPELIN = osm("node/14188805468", "Zeppelin Observatory, Ny-Ålesund")
WIKI_YELLOW = wiki("Yellow River Station")
WIKI_HIMADRI = wiki("Himadri (research station)")
WIKI_DIRIGIBILE = wiki("Dirigibile Italia Arctic Station")
BAS_UK = web("British Antarctic Survey", "UK Arctic Research Station",
             "https://www.bas.ac.uk/polar-capabilities/supporting-scientific-discovery/uk-arctic-research-station")
WIKI_HORNSUND = wiki("Polish Polar Station, Hornsund")
WIKI_UNIS = wiki("University Centre in Svalbard")

add(
    "ARC-PA-SVERDRUP", "research_station", "Sverdrup Station", "Norway", "NO",
    "Norwegian Polar Institute", "research_institute", "in_service",
    location=loc(78.92553, 11.92917, "Ny-Ålesund, Svalbard, Norway", "site", "locality", 1500),
    name_local="Sverdrupstasjonen", tags=("svalbard", "research", "ny-alesund"),
    note="Inside the Ny-Ålesund research village; the register keeps the published settlement coordinate rather than inventing a building fix.",
    facts=(
        F("role", "The Norwegian Polar Institute's research station in Ny-Ålesund, one of the national stations in the international research village.", NPI_SVERDRUP, grade="A"),
        F("community", "Ny-Ålesund is an international research village run by Kings Bay AS, with facilities for 19 institutions from 11 countries.", WIKI_NYAL),
        F("population", "A permanent population of 30-35, rising to 114 in summer.", WIKI_NYAL),
    ),
)

add(
    "ARC-PA-AWIPEV", "research_station", "AWIPEV Arctic Research Station", "Norway", "NO",
    "Alfred Wegener Institute (AWI) and French Polar Institute (IPEV)", "research_institute", "in_service",
    location=loc(78.92553, 11.92917, "Ny-Ålesund, Svalbard, Norway", "site", "locality", 1500),
    name_local="Station AWIPEV", tags=("svalbard", "research", "ny-alesund", "fr", "de"),
    note="French-German station inside the Ny-Ålesund village; the settlement coordinate is used.",
    facts=(
        F("partnership", "A French-German station run jointly by the Alfred Wegener Institute and the French Polar Institute (IPEV).", AWIPEV, grade="A"),
        F("programme", "The station supports atmospheric, glaciological, marine and terrestrial research in Kongsfjorden.", AWIPEV, grade="A"),
        F("host", "Ny-Ålesund facilities are operated by Kings Bay AS under the Norwegian Ministry of Climate and Environment.", WIKI_NYAL),
    ),
)

add(
    "ARC-PA-ZEPPELIN", "research_station", "Zeppelin Observatory", "Norway", "NO",
    "NILU (Norwegian Institute for Air Research) with the Norwegian Meteorological Institute and Stockholm University",
    "research_institute", "in_service",
    location=loc(78.906721, 11.888810, "Zeppelin Mountain, Ny-Ålesund, Svalbard, Norway", "site", "site", 100),
    name_local="Zeppelinobservatoriet", tags=("svalbard", "atmosphere", "observatory", "ny-alesund"),
    note="OSM node 14188805468 (Zeppelinobservatoriet).",
    facts=(
        F("setting", "An atmospheric observatory on Zeppelin Mountain above the Ny-Ålesund research village.", OSM_ZEPPELIN, NYAL_PORTAL),
        F("coordinate", "The pin is the OSM-mapped observatory building, not the village centre.", OSM_ZEPPELIN),
    ),
)

add(
    "ARC-PA-YELLOW-RIVER", "research_station", "Yellow River Station", "China", "CN",
    "Polar Research Institute of China (PRIC)", "state", "in_service",
    location=loc(78.9232, 11.9347, "Ny-Ålesund, Svalbard, Norway", "site", "site", 100),
    name_local="黄河站", tags=("svalbard", "research", "ny-alesund", "cn"),
    note="Hosted in Norway; the ISO2 code is the operating country, not the host country.",
    facts=(
        F("country", "China's scientific research station in Ny-Ålesund, Svalbard.", WIKI_YELLOW),
        F("capacity", "A permanent, year-round station with accommodation for 18 staff, hosting about 50 researchers a year.", WIKI_YELLOW),
    ),
)

add(
    "ARC-PA-HIMADRI", "research_station", "Himadri Station", "India", "IN",
    "National Centre for Polar and Ocean Research (NCPOR)", "state", "in_service",
    location=loc(78.9167, 11.9333, "Ny-Ålesund, Svalbard, Norway", "site", "site", 500),
    name_local="हिमाद्रि", tags=("svalbard", "research", "ny-alesund", "in"),
    note="Hosted in Norway; the ISO2 code is the operating country.",
    facts=(
        F("role", "India's first permanent Arctic research station, at the International Arctic Research base in Ny-Ålesund.", WIKI_HIMADRI),
        F("inaugurated", "1 July 2008, during India's second Arctic expedition.", WIKI_HIMADRI),
        F("distance", "About 1,200 km from the North Pole.", WIKI_HIMADRI),
    ),
)

add(
    "ARC-PA-DIRIGIBILE", "research_station", "Dirigibile Italia Arctic Station", "Italy", "IT",
    "National Research Council of Italy (CNR)", "research_institute", "in_service",
    location=loc(78.923513, 11.925347, "Ny-Ålesund, Svalbard, Norway", "site", "site", 100),
    name_local="Base artica Dirigibile Italia", tags=("svalbard", "research", "ny-alesund", "it"),
    note="OSM research object at the station; hosted in Norway, operated by Italy.",
    facts=(
        F("operator", "Managed by the National Research Council of Italy (CNR); inaugurated in May 1997 in memory of the Italia airship expedition.", WIKI_DIRIGIBILE),
        F("facility", "A 330 m2 permanent station with laboratories and offices, able to host up to seven people during active projects.", WIKI_DIRIGIBILE),
        F("climate tower", "Runs the Amundsen-Nobile Climate Change Tower, inaugurated 30 April 2009.", WIKI_DIRIGIBILE),
    ),
)

add(
    "ARC-PA-UK-ARCTIC", "research_station", "UK Arctic Research Station", "United Kingdom", "GB",
    "Natural Environment Research Council (NERC), managed by the British Antarctic Survey", "research_institute", "seasonal",
    location=loc(78.916667, 11.933333, "Ny-Ålesund, Svalbard, Norway", "site", "site", 100),
    name_local="Harland-Cox Huset", tags=("svalbard", "research", "ny-alesund", "gb"),
    note="Primarily March-September; hosted in Norway.",
    facts=(
        F("history", "The UK has maintained a research station at Ny-Ålesund continuously since 1972; the NERC station opened in 1991.", BAS_UK),
        F("capacity", "Supports roughly 10-15 projects and 40-50 scientists a year.", BAS_UK),
        F("coordinate", "Published station coordinate 78.916667 N, 11.933333 E.", BAS_UK, grade="A"),
    ),
)

add(
    "ARC-PA-HORNSUND", "research_station", "Polish Polar Station, Hornsund", "Poland", "PL",
    "Polish Academy of Sciences", "research_institute", "in_service",
    location=loc(77.0, 15.55, "Isbjørnhamna, Hornsund, Svalbard, Norway", "site", "site", 2000),
    name_local="Polska Stacja Polarna Hornsund", tags=("svalbard", "research", "hornsund", "pl"),
    note="Hosted in Norway; the ISO2 code is the operating country. Coordinate is the Wikipedia station value.",
    facts=(
        F("operating_since", "A Polish research station at Isbjørnhamna in Hornsund fjord, operated since 1957.", WIKI_HORNSUND),
    ),
)

add(
    "ARC-PA-UNIS", "research_station", "University Centre in Svalbard", "Norway", "NO",
    "University Centre in Svalbard AS (state-owned)", "university", "in_service",
    location=loc(78.222259, 15.657308, "Longyearbyen, Svalbard, Norway", "site", "site", 100),
    name_local="Universitetssenteret på Svalbard", tags=("svalbard", "education", "research", "longyearbyen"),
    note="OSM object for the UNIS campus in Longyearbyen.",
    facts=(
        F("status", "A Norwegian state-owned limited company, wholly owned by the Ministry of Education and Research.", WIKI_UNIS),
        F("position", "The world's northernmost research and higher-education institution, at 78 N in Longyearbyen.", WIKI_UNIS),
        F("disciplines", "Courses in Arctic biology, geology, geophysics, technology and safety.", WIKI_UNIS),
    ),
)

WIKI_ABISKO = wiki("Abisko Scientific Research Station")
WIKI_TARFALA = wiki("Tarfala research station")
FMI_ARC = web("Finnish Meteorological Institute", "Arctic Space Centre (FMI-ARC), Sodankylä",
              "https://space.fmi.fi/en/")
SGO_OFFICIAL = web("Sodankylä Geophysical Observatory", "Sodankylä Geophysical Observatory",
                   "https://www.sgo.fi/")
WIKI_KILPIS = wiki("Kilpisjärvi Biological Station")
WIKI_TOOLIK = wiki("Toolik Lake")
TOOLIK_OFFICIAL = web("University of Alaska Fairbanks", "Toolik Field Station",
                     "https://toolik.uaf.edu/")
UIC = web("Ukpeaġvik Iñupiat Corporation", "UIC Science / Barrow Arctic Research Center",
          "https://www.uicscience.com/")
NOAA_OBS = web("NOAA Global Monitoring Laboratory", "Barrow Observatory",
               "https://gml.noaa.gov/obop/brw/")
CHARS_OFFICIAL = web("Polar Knowledge Canada", "Canadian High Arctic Research Station (CHARS)",
                    "https://www.polarknowledge.ca/chars")
ASTRONOMY_ALERT = web("Astronomy North", "Alert Observatory, Nunavut",
                     "https://www.astronomynorth.com/")
PEARL_OFFICIAL = web("Canadian Network for the Detection of Atmospheric Change", "PEARL at Eureka",
                    "https://www.candac.ca/pearl/")

add(
    "ARC-PA-ABISKO", "research_station", "Abisko Scientific Research Station", "Sweden", "SE",
    "Swedish Polar Research Secretariat", "state", "in_service",
    location=loc(68.354565, 18.815692, "Abisko, Kiruna Municipality, Norrbotten, Sweden", "site", "site", 150),
    name_local="Abisko vetenskapliga forskningsstation", tags=("research", "subarctic", "se"),
    note="OSM object for the station.",
    facts=(
        F("founded", "The scientific research station at Abisko was founded in 1913.", WIKI_ABISKO),
        F("operator", "Operated by the Swedish Polar Research Secretariat.", WIKI_ABISKO, grade="A"),
    ),
)

add(
    "ARC-PA-TARFALA", "research_station", "Tarfala Research Station", "Sweden", "SE",
    "Stockholm University", "university", "in_service",
    location=loc(67.911111, 18.611111, "Tarfala Valley, Kebnekaise, Sweden", "site", "site", 500),
    name_local="Tarfala forskningsstation", tags=("research", "glaciology", "se"),
    station={"elevation_m": 1135},
    facts=(
        F("operator", "Run by Stockholm University, in the Kebnekaise massif.", WIKI_TARFALA, grade="A"),
        F("history", "Scientific activity began in the 1940s; the station building was inaugurated in 1961.", WIKI_TARFALA),
        F("elevation_m", "1,135 m above sea level.", WIKI_TARFALA),
    ),
)

add(
    "ARC-PA-SODANKYLA-SPACE", "research_station", "Sodankylä Arctic Space Centre", "Finland", "FI",
    "Finnish Meteorological Institute (FMI)", "state", "in_service",
    location=loc(67.368, 26.633, "Sodankylä, Lapland, Finland", "site", "locality", 2000),
    name_local="Sodankylän arktinen avaruuskeskus", tags=("research", "space", "atmosphere", "fi"),
    note="Placed at the Sodankylä observatory area (67.368 N, 26.633 E); a locality-level fix, not a building outline.",
    facts=(
        F("role", "FMI's Arctic Space Centre (FMI-ARC) in Sodankylä. FMI describes it as a research station for space and atmospheric observations.", FMI_ARC, grade="A"),
        F("network", "Pallas-Sodankylä is listed as an INTERACT observation station in the EU-funded AWARE project's infrastructure list.", FMI_ARC),
        F("coordinate", "67.368 N, 26.633 E, the Sodankylä geophysical observatory area.", SGO_OFFICIAL),
    ),
)

add(
    "ARC-PA-SGO", "research_station", "Sodankylä Geophysical Observatory", "Finland", "FI",
    "University of Oulu", "university", "in_service",
    location=loc(67.3667, 26.6333, "Sodankylä, Lapland, Finland", "site", "site", 500),
    name_local="Sodankylän geofysiikan observatorio", tags=("research", "geophysics", "aurora", "fi"),
    facts=(
        F("status", "A research institute and a separate institute of the University of Oulu.", SGO_OFFICIAL, grade="A"),
        F("coordinate", "67°22' N, 26°38' E.", SGO_OFFICIAL, grade="A"),
    ),
)

add(
    "ARC-PA-KILPISJARVI", "research_station", "Kilpisjärvi Biological Station", "Finland", "FI",
    "University of Helsinki", "university", "in_service",
    location=loc(69.05, 20.8333, "Kilpisjärvi, Enontekiö, Lapland, Finland", "site", "site", 1000),
    name_local="Kilpisjärven biologinen asema", tags=("research", "biology", "fi"),
    facts=(
        F("operator", "A biological research station of the University of Helsinki.", WIKI_KILPIS, grade="A"),
        F("coordinate", "69°03' N, 20°50' E.", WIKI_KILPIS),
    ),
)

add(
    "ARC-PA-TOOLIK", "research_station", "Toolik Field Station", "United States", "US",
    "University of Alaska Fairbanks, Institute of Arctic Biology", "university", "in_service",
    location=loc(68.627650, -149.594271, "Toolik Lake, North Slope Borough, Alaska, USA", "site", "site", 100),
    tags=("research", "tundra", "long-term", "us"),
    note="OSM object for Toolik Field Station.",
    facts=(
        F("operator", "Operated by the University of Alaska Fairbanks Institute of Arctic Biology.", TOOLIK_OFFICIAL, grade="A"),
        F("established", "Established in 1975; the station marked its 50th year in 2025.", TOOLIK_OFFICIAL, grade="A"),
        F("monitoring", "A Long-Term Ecological Monitoring site on Arctic tundra.", WIKI_TOOLIK),
    ),
)

add(
    "ARC-PA-BASC", "research_station", "Barrow Arctic Research Center", "United States", "US",
    "UIC Science (Ukpeaġvik Iñupiat Corporation)", "community_corporation", "in_service",
    location=loc(71.2906, -156.7887, "Utqiaġvik, Alaska, USA", "site", "locality", 1500),
    name_local="Barrow Arctic Science Center", tags=("research", "alaska", "iñupiat", "us"),
    note="Pinned at Utqiaġvik; the building itself is not separately mapped in the public dataset used here.",
    facts=(
        F("support", "The BASC/BARC complex supports fieldwork on the North Slope and Beaufort Sea coast.", UIC, grade="A"),
        F("capacity", "Year-round research support, with capacity for up to 50 people.", UIC, grade="A"),
        F("local_control", "Operated by UIC Science, a subsidiary of the Ukpeaġvik Iñupiat Corporation, the village corporation of Utqiaġvik.", UIC, grade="A"),
    ),
)

add(
    "ARC-PA-NOAA-BARROW", "research_station", "NOAA Barrow Observatory", "United States", "US",
    "NOAA Global Monitoring Laboratory", "state", "in_service",
    location=loc(71.3230, -156.6114, "Point Barrow, Alaska, USA", "site", "site", 50),
    tags=("research", "atmosphere", "observatory", "alaska", "us"),
    station={"elevation_m": 11},
    facts=(
        F("established", "Established in 1973.", NOAA_OBS, grade="A"),
        F("place", "About 8 km north-east of Utqiaġvik, at 11 m elevation.", NOAA_OBS, grade="A"),
        F("staffing", "Staffed by two people.", NOAA_OBS, grade="A"),
    ),
)

add(
    "ARC-PA-CHARS", "research_station", "Canadian High Arctic Research Station", "Canada", "CA",
    "Polar Knowledge Canada", "state", "in_service",
    location=loc(69.120581, -105.041691, "Cambridge Bay, Nunavut, Canada", "site", "site", 100),
    tags=("research", "canada", "high-arctic", "ca"),
    note="OSM research institute object in Cambridge Bay.",
    facts=(
        F("operator", "Polar Knowledge Canada, the federal polar research agency, operates the CHARS campus.", CHARS_OFFICIAL, grade="A"),
        F("position", "A High Arctic research campus in Cambridge Bay, Nunavut.", WIKI_STATIONS),
    ),
)

add(
    "ARC-PA-ALERT", "research_station", "Alert Atmospheric Observatory", "Canada", "CA",
    "Environment and Climate Change Canada at CFS Alert", "military", "in_service",
    location=loc(82.499167, -62.345833, "Alert, Ellesmere Island, Nunavut, Canada", "site", "site", 500),
    name_local="Dr. Neil Trivett Global Atmosphere Watch Observatory", tags=("research", "atmosphere", "observatory", "canada", "ca"),
    facts=(
        F("position", "CFS Alert is the northernmost permanently inhabited place in the world.", ASTRONOMY_ALERT),
        F("observatory", "The Dr. Neil Trivett Global Atmosphere Watch Observatory operates at Alert.", WIKI_STATIONS),
    ),
)

add(
    "ARC-PA-PEARL", "research_station", "Polar Environment Atmospheric Research Laboratory", "Canada", "CA",
    "Environment and Climate Change Canada (site) with university researchers", "mixed", "in_service",
    location=loc(80.053265, -86.417247, "Eureka, Ellesmere Island, Nunavut, Canada", "site", "site", 100),
    name_local="PEARL", tags=("research", "atmosphere", "observatory", "canada", "ca"),
    note="OSM research object at Eureka.",
    facts=(
        F("opened", "PEARL opened in 2006; the Eureka weather station ('Foggy') was established in 1947.", PEARL_OFFICIAL, grade="A"),
        F("position", "One of the northernmost atmospheric observatories, at about 80 N on Ellesmere Island.", PEARL_OFFICIAL),
    ),
)

SUMMIT_OFFICIAL = web("GEOSummit", "Summit Station", "https://geosummit.org/")
ZACKENBERG = web("Zackenberg Research Station", "Zackenberg", "https://zackenberg.dk/")
STATION_NORD = wiki("Station Nord, Greenland")
AARI = web("Arctic and Antarctic Research Institute", "AARI", "https://www.aari.ru/en/")
SEVERNY_POLYUS = web("Polar Journal", "Research platform Severny Polyus on test run",
                    "https://polarjournal.net/research-platform-severny-polyus-on-test-run", "press")
CAPE_BARANOV = web("MDPI Land", "Remote sensing of the Russian Arctic station network at Cape Baranov",
                   "https://www.mdpi.com/2073-445X/12/3/530", "report")
SAMOYLOV_AWI = web("Alfred Wegener Institute", "Research Station Samoylov Island",
                   "https://www.awi.de/", "primary")
CHOKURDAKH = web("INTERACT", "INTERACT Station Catalogue",
                 "https://epic.awi.de/32087/1/INTERACT_Station_Catalogue.pdf", "report")

add(
    "ARC-PA-SUMMIT", "research_station", "Summit Station", "Greenland (Denmark)", "GL",
    "U.S. National Science Foundation via Battelle ARO", "state", "in_service",
    location=loc(72.579689, -38.460405, "Summit Station, Greenland ice sheet", "site", "site", 100),
    name_local="Summit Station", tags=("research", "ice-sheet", "greenland", "us"),
    station={"elevation_m": 3216},
    facts=(
        F("position", "On the Greenland ice sheet, about 3,216 m (10,550 ft) above sea level and near the highest point of the ice sheet.", SUMMIT_OFFICIAL, grade="A"),
        F("population", "Winter staff of 5, summer staff of 52.", SUMMIT_OFFICIAL, grade="A"),
        F("operator", "Owned by the U.S. National Science Foundation and managed by Battelle ARO.", SUMMIT_OFFICIAL, grade="A"),
    ),
)

add(
    "ARC-PA-ZACKENBERG", "research_station", "Zackenberg Research Station", "Greenland (Denmark)", "GL",
    "Government of Greenland; Aarhus University", "state", "in_service",
    location=loc(74.469743, -20.573509, "Zackenberg, Northeast Greenland", "site", "site", 500),
    name_local="Zackenberg Forskningsstation", tags=("research", "ecosystem", "greenland", "dk"),
    facts=(
        F("established", "Established in 1995 as a high-Arctic ecosystem-monitoring station.", ZACKENBERG, grade="A"),
        F("owner", "Owned by the Government of Greenland.", ZACKENBERG, grade="A"),
        F("operator", "Station operations are run by the Department of Ecoscience, Aarhus University.", ZACKENBERG, grade="A"),
    ),
)

add(
    "ARC-PA-STATION-NORD", "research_station", "Station Nord", "Greenland (Denmark)", "GL",
    "Danish Defence Command", "military", "in_service",
    location=loc(81.599167, -16.636667, "Kronprins Christian Land, Northeast Greenland", "site", "site", 1000),
    name_local="Station Nord", tags=("military", "research-support", "greenland", "dk"),
    facts=(
        F("role", "A Danish Defence Command base in North Greenland, also used for scientific and logistical support.", STATION_NORD),
        F("staffing", "Five NCOs serve 26-month tours at the station.", STATION_NORD),
        F("facilities", "About 35 buildings on the site.", STATION_NORD),
    ),
)

add(
    "ARC-PA-AARI", "research_station", "Arctic and Antarctic Research Institute", "Russia", "RU",
    "Federal Service for Hydrometeorology and Environmental Monitoring (Roshydromet)", "state", "in_service",
    location=loc(59.946528, 30.233333, "Saint Petersburg, Russia", "operator_hq", "site", 200),
    name_local="Арктический и антарктический научно-исследовательский институт", tags=("research", "institute", "ice", "ru"),
    note="An institute headquarters south of the Arctic Circle, marked as a gateway node: it manages Arctic stations rather than sitting inside them.",
    facts=(
        F("role", "One of Russia's principal Arctic research institutes, under Roshydromet.", AARI, grade="A"),
        F("expeditions", "Has organised more than 1,000 Arctic expeditions, including dozens of North Pole drifting stations.", AARI, grade="A"),
    ),
)

add(
    "ARC-PA-SEVERNY-POLYUS", "research_station", "Severny Polyus drifting platform", "Russia", "RU",
    "Arctic and Antarctic Research Institute (AARI)", "state", "seasonal",
    location=loc(69.043463, 33.073306, "Homeport: Murmansk; drift position varies", "homeport", "port", 5000),
    name_local="Северный полюс", tags=("research", "drift", "ice", "ru"),
    note="A mobile drifting platform: this pin is the AARI/Murmansk homeport, not a live position. The register keeps no fabricated fix.",
    facts=(
        F("platform", "The first ice-resistant, self-propelled research platform, with up to 15 laboratories.", SEVERNY_POLYUS),
        F("endurance", "Designed to drift for up to two years, replacing the ice-floe stations that became unsafe as ice thinned.", SEVERNY_POLYUS),
        F("drift", "North Pole-41 began on 2 October 2022 at 82°37' N 155°31' E and completed after 19 months; North Pole-42 was planned for late summer 2024.", SEVERNY_POLYUS),
    ),
)

add(
    "ARC-PA-CAPE-BARANOV", "research_station", "Cape Baranov Ice Base", "Russia", "RU",
    "Arctic and Antarctic Research Institute (AARI)", "state", "in_service",
    location=loc(79.28, 101.62, "Bolshevik Island, Severnaya Zemlya, Russia", "site", "site", 1000),
    name_local="Ледовая база мыса Баранова", tags=("research", "ice-base", "severnaya-zemlya", "ru"),
    facts=(
        F("history", "Opened in 1986, abandoned in 1996 and reopened in 2013.", CAPE_BARANOV),
        F("staffing", "A year-round station with about 20 people at a time.", CAPE_BARANOV),
        F("position", "On Bolshevik Island in the Severnaya Zemlya archipelago.", CAPE_BARANOV),
    ),
)

add(
    "ARC-PA-SAMOYLOV", "research_station", "Samoylov Research Station", "Russia", "RU",
    "Trofimuk Institute of Petroleum Geology and Geophysics (SB RAS) with AWI coordination", "research_institute", "in_service",
    location=loc(72.3667, 126.4833, "Samoylov Island, Lena River Delta, Sakha Republic, Russia", "site", "site", 200),
    name_local="Исследовательская станция остров Самойлов", tags=("research", "permafrost", "lena-delta", "ru", "de"),
    facts=(
        F("position", "Southern coast of Samoylov Island, southern Lena River Delta, near Tiksi (72°22' N, 126°29' E).", SAMOYLOV_AWI),
        F("ownership", "The station is owned and run by the Trofimuk Institute, SB RAS.", SAMOYLOV_AWI),
        F("cooperation", "International work at the station has been coordinated with the Alfred Wegener Institute; the German-Russian programme was frozen after 2022.", SAMOYLOV_AWI),
    ),
)

add(
    "ARC-PA-CHOKURDAKH", "research_station", "Chokurdakh Tundra Station", "Russia", "RU",
    "INTERACT network member", "research_institute", "in_service",
    location=loc(70.618864, 147.900950, "Chokurdakh, Indigirka River, Sakha Republic, Russia", "site", "locality", 1500),
    name_local="Чокурдах", tags=("research", "tundra", "interact", "ru"),
    note="Pinned at the Chokurdakh settlement; the tundra station is a field site in the surrounding Indigirka lowland.",
    facts=(
        F("network", "Listed as an INTERACT Arctic research station.", CHOKURDAKH),
        F("setting", "Tundra field research near Chokurdakh on the Indigirka River, Sakha Republic.", CHOKURDAKH),
    ),
)

# ===================== Norwegian public structures =====================
WIKI_SEEDVAULT = wiki("Svalbard Global Seed Vault")
WIKI_CATHEDRAL = wiki("Arctic Cathedral")
WIKI_NORTHCAPE = wiki("North Cape (Norway)")
WIKI_STEILNESET = wiki("Steilneset Memorial")
WIKI_VARDOHUS = wiki("Vardøhus Fortress")
WIKI_HAMSUN = wiki("Knut Hamsun Centre")
WIKI_ALTA_CATHEDRAL = wiki("Northern Lights Cathedral")
OSM_SEEDVAULT = osm("way/438236362", "Svalbard Global Seed Vault")
OSM_CATHEDRAL = osm("node/1274836794", "Arctic Cathedral, Tromsø")
OSM_NORTHCAPE = osm("node/2374221447", "North Cape Hall visitor centre")
OSM_STEILNESET = osm("way/437984183", "Steilneset Memorial, Vardø")
OSM_VARDOHUS = osm("way/438020014", "Vardøhus Fortress")
OSM_ALTA_CATHEDRAL = osm("way/144511619", "Northern Lights Cathedral, Alta")

add(
    "ARC-PA-SEED-VAULT", "public_structure", "Svalbard Global Seed Vault", "Norway", "NO",
    "Government of Norway with the Crop Trust and NordGen", "state", "in_service",
    location=loc(78.234990, 15.491111, "Adventdalen, Svalbard, Norway", "site", "site", 30),
    name_local="Svalbard globale frøhvelv", tags=("norway", "structure", "food-security", "svalbard"),
    structure={"type": "seed storage"},
    facts=(
        F("type", "A secured seed storage facility.", WIKI_SEEDVAULT),
        F("purpose", "A secure backup for crop seed diversity held by genebanks around the world.", WIKI_SEEDVAULT),
        F("geometry", "A 130 m tunnel into permafrost rock, with the vault about 130 m (430 ft) above sea level.", WIKI_SEEDVAULT),
        F("governance", "Tripartite agreement between the Government of Norway, the Crop Trust and NordGen.", WIKI_SEEDVAULT),
        F("coordinate", "OSM way 438236362.", OSM_SEEDVAULT),
    ),
)

add(
    "ARC-PA-ARCTIC-CATHEDRAL", "public_structure", "Arctic Cathedral", "Norway", "NO",
    "Tromsdalen Church (Church of Norway)", "state", "in_service",
    location=loc(69.648032, 18.987421, "Tromsdalen, Tromsø, Norway", "site", "site", 30),
    name_local="Tromsdalen kirke / Ishavskatedralen", tags=("norway", "structure", "architecture", "tromso"),
    structure={"type": "church", "architect": "Jan Inge Hovig", "opened": 1965},
    facts=(
        F("type", "Church.", WIKI_CATHEDRAL),
        F("architect", "Jan Inge Hovig", WIKI_CATHEDRAL),
        F("opened", "1965", WIKI_CATHEDRAL),
        F("architecture", "A 1965 church of concrete and metal, designed by Jan Inge Hovig.", WIKI_CATHEDRAL),
        F("capacity", "Seats about 600 people.", WIKI_CATHEDRAL),
        F("coordinate", "OSM node 1274836794.", OSM_CATHEDRAL),
    ),
)

add(
    "ARC-PA-NORTH-CAPE", "public_structure", "North Cape Hall", "Norway", "NO",
    "North Cape visitor centre", "state", "in_service",
    location=loc(71.169818, 25.783443, "North Cape, Nordkapp, Finnmark, Norway", "site", "site", 50),
    name_local="Nordkapp", tags=("norway", "structure", "landmark", "tourism"),
    structure={"type": "cliff-top visitor centre"},
    facts=(
        F("type", "Visitor centre on the North Cape plateau.", OSM_NORTHCAPE),
        F("feature", "A cliff rising 307 m above the Arctic Ocean.", WIKI_NORTHCAPE),
        F("road", "The northern terminus of European route E69.", WIKI_NORTHCAPE),
        F("claim", "The northernmost point in Europe reachable by car.", WIKI_NORTHCAPE),
    ),
)

add(
    "ARC-PA-STEILNESET", "public_structure", "Steilneset Memorial", "Norway", "NO",
    "Vardø municipality / national heritage", "state", "in_service",
    location=loc(70.368806, 31.093308, "Vardø, Finnmark, Norway", "site", "site", 30),
    name_local="Steilneset minnested", tags=("norway", "structure", "memorial", "architecture"),
    structure={"type": "memorial", "architect": "Peter Zumthor with Louise Bourgeois", "opened": 2011},
    facts=(
        F("type", "Memorial.", WIKI_STEILNESET),
        F("architect", "Peter Zumthor with Louise Bourgeois", WIKI_STEILNESET),
        F("opened", "2011", WIKI_STEILNESET),
        F("commemoration", "Commemorates the 1621 witchcraft trial and execution of 91 people in Vardø.", WIKI_STEILNESET),
        F("design", "Designed by Peter Zumthor with artist Louise Bourgeois; opened in 2011.", WIKI_STEILNESET),
        F("coordinate", "OSM way 437984183.", OSM_STEILNESET),
    ),
)

add(
    "ARC-PA-VARDOHUS", "public_structure", "Vardøhus Fortress", "Norway", "NO",
    "Norwegian Armed Forces / museum", "state", "in_service",
    location=loc(70.372115, 31.095311, "Vardø, Finnmark, Norway", "site", "site", 50),
    name_local="Vardøhus festning", tags=("norway", "structure", "fortress", "vardø"),
    structure={"type": "fortress"},
    facts=(
        F("type", "Fortress.", WIKI_VARDOHUS),
        F("position", "A fortress in Vardø on the Barents Sea, near the Russian border.", WIKI_VARDOHUS),
        F("coordinate", "OSM way 438020014.", OSM_VARDOHUS),
    ),
)

add(
    "ARC-PA-HAMSUN", "public_structure", "Knut Hamsun Centre", "Norway", "NO",
    "Hamsun Centre Foundation", "state", "in_service",
    location=loc(68.0847, 15.6456, "Presteid, Hamarøy, Nordland, Norway", "site", "site", 50),
    name_local="Hamsunsenteret", tags=("norway", "structure", "museum", "architecture"),
    structure={"type": "museum and cultural centre", "architect": "Steven Holl"},
    facts=(
        F("type", "Museum and cultural centre.", WIKI_HAMSUN),
        F("architect", "Steven Holl", WIKI_HAMSUN),
        F("purpose", "A museum and educational centre devoted to the author Knut Hamsun, in Hamarøy.", WIKI_HAMSUN),
        F("architecture", "Designed by Steven Holl Architects.", WIKI_HAMSUN),
    ),
)

add(
    "ARC-PA-ALTA-CATHEDRAL", "public_structure", "Northern Lights Cathedral", "Norway", "NO",
    "Church of Norway, Alta", "state", "in_service",
    location=loc(69.965107, 23.266816, "Alta, Finnmark, Norway", "site", "site", 30),
    name_local="Nordlyskatedralen", tags=("norway", "structure", "architecture", "alta"),
    structure={"type": "church", "opened": 2013},
    facts=(
        F("type", "Church.", WIKI_ALTA_CATHEDRAL),
        F("opened", "2013", WIKI_ALTA_CATHEDRAL),
        F("architecture", "Designed by LINK arkitektur and Schmidt Hammer Lassen; built 2013.", WIKI_ALTA_CATHEDRAL),
        F("capacity", "Seats about 350 people.", WIKI_ALTA_CATHEDRAL),
        F("coordinate", "OSM way 144511619.", OSM_ALTA_CATHEDRAL),
    ),
)

# ===================== ground stations and launch =====================
WIKI_SVALSAT = wiki("Svalbard Satellite Station")
WIKI_TSS = wiki("Tromsø Satellite Station")
OSM_SVALSAT = osm("node/1633663904", "Svalbard Satellite Station")
OSM_TSS = osm("way/131086995", "Tromsø Satellite Station")
WIKI_ANDOYA = wiki("Andøya Spaceport")
OSM_ANDOYA = osm("way/1372369263", "Andøya Spaceport Pad A")

add(
    "ARC-PA-SVALSAT", "satellite_ground_station", "Svalbard Satellite Station", "Norway", "NO",
    "Space Norway / KSAT", "state_enterprise", "in_service",
    location=loc(78.228210, 15.399642, "Platåberget, Longyearbyen, Svalbard, Norway", "site", "site", 100),
    name_local="Svalbard satelittstasjon (SvalSat)", tags=("space", "ground-station", "svalbard", "norway"),
    facts=(
        F("opened", "Opened in 1997.", WIKI_SVALSAT),
        F("operator", "Operated by Kongsberg Satellite Services (KSAT).", WIKI_SVALSAT),
        F("capacity", "Had 100 antennas by 2021.", WIKI_SVALSAT),
        F("geometry", "Together with TrollSat, the only ground station able to see every polar-orbit revolution.", WIKI_SVALSAT),
    ),
)

add(
    "ARC-PA-TSS", "satellite_ground_station", "Tromsø Satellite Station", "Norway", "NO",
    "Space Norway / KSAT", "state_enterprise", "in_service",
    location=loc(69.662238, 18.941428, "Tromsø, Norway", "site", "site", 100),
    name_local="Tromsø satellittstasjon", tags=("space", "ground-station", "tromso", "norway"),
    facts=(
        F("established", "Established in 1967.", WIKI_TSS),
        F("operator", "Operated by Kongsberg Satellite Services (KSAT).", WIKI_TSS),
        F("capacity", "Serves about 30 satellites and is the backbone for SvalSat and TrollSat.", WIKI_TSS),
    ),
)

add(
    "ARC-PA-ANDOYA-SPACEPORT", "spaceport", "Andøya Spaceport", "Norway", "NO",
    "Andøya Space", "state_enterprise", "in_service",
    location=loc(69.108391, 15.589370, "Andøya, Nordland, Norway", "site", "site", 200),
    name_local="Andøya Spaceport", tags=("space", "launch-site", "norway"),
    facts=(
        F("milestone", "First successful orbital launch from Northern Europe: Isar Aerospace's Spectrum, September 2026.", WIKI_ANDOYA),
        F("operator", "Operated by Andøya Space.", WIKI_ANDOYA),
        F("coordinate", "OSM Pad A, way 1372369263.", OSM_ANDOYA),
    ),
)

# ===================== coast guard, icebreaker and research vessels =====================
WIKI_KVSVALBARD = wiki("NoCGV Svalbard")
WIKI_JANMAYEN = wiki("Jan Mayen-class patrol vessel")
VARD_JAN = web("VARD", "KV Jan Mayen", "https://www.vard.com/shipbuilding/references/kv-jan-mayen")
HNN_JAN = web("High North News", "Norway's newest coast guard vessel ready for operations in the High North",
              "https://www.highnorthnews.com/en/norways-newest-coast-guard-vessel-ready-operations-high-north", "press")
WIKI_HEALY = wiki("USCGC Healy")
WIKI_POLARSTAR = wiki("USCGC Polar Star")
WIKI_POLARSEA = wiki("USCGC Polar Sea")
WIKI_LOUIS = wiki("CCGS Louis S. St-Laurent")
WIKI_TERRY = wiki("CCGS Terry Fox")
WIKI_DIEF = wiki("CCGS Arpatuuq")
WIKI_ODEN = wiki("Oden (icebreaker)")
WIKI_Ymer = wiki("Ymer (1976 icebreaker)")
WIKI_POLARIS = wiki("Polaris (icebreaker)")
WIKI_URHO = wiki("Urho (icebreaker)")
WIKI_THOR = wiki("ICGV Þór")
WIKI_KNUD = wiki("HDMS Knud Rasmussen")
WIKI_SIKULIAQ = wiki("RV Sikuliaq")
WIKI_POLARSTERN = wiki("RV Polarstern")

OSM_SORTLAND = osm("relation/408484", "Sortland, Vesterålen")
OSM_SEATTLE_CG = osm("way/173365517", "USCG Base Seattle, Pier 36")
OSM_SUISUN = osm("way/860512098", "Suisun Bay Reserve Fleet")
OSM_STJOHNS = osm("way/352992443", "Canadian Coast Guard Southside Base, St. John's")
OSM_HELSINKI = osm("relation/34914", "Helsinki")
OSM_LULEA = osm("relation/175915", "Luleå")
OSM_REYKJAVIK_CG = osm("way/1563633900", "Landhelgisgæslan headquarters, Reykjavík")
OSM_NUUK = osm("node/992046822", "Nuuk")
OSM_SEWARD = osm("relation/16770731", "Seward, Alaska")
OSM_BREMERHAVEN = osm("relation/62658", "Bremerhaven")

SORTLAND = loc(68.767296, 15.367918, "Sortland, Vesterålen, Norway", "homeport", "port", 3000)
SEATTLE = loc(47.589859, -122.342815, "USCG Base Seattle, Pier 36, Seattle, Washington, USA", "homeport", "port", 500)
SUISUN = loc(38.071655, -122.097906, "Suisun Bay Reserve Fleet, California, USA", "mothball", "facility", 2000)
STJOHNS = loc(47.557253, -52.706488, "Canadian Coast Guard Southside Base, St. John's, Newfoundland, Canada", "homeport", "port", 500)
HELSINKI = loc(60.166620, 24.943541, "Helsinki, Finland", "homeport", "port", 5000)
LULEA = loc(65.583120, 22.145950, "Luleå, Sweden", "homeport", "port", 4000)
REYKJAVIK_CG = loc(64.123675, -21.932607, "Landhelgisgæslan headquarters, Reykjavík, Iceland", "homeport", "port", 800)
NUUK = loc(64.176705, -51.736144, "Nuuk, Greenland", "homeport", "port", 4000)
SEWARD = loc(60.101395, -149.440428, "Seward, Alaska, USA", "homeport", "port", 4000)
BREMERHAVEN = loc(53.550539, 8.585195, "Bremerhaven, Germany", "homeport", "port", 5000)

add(
    "ARC-PA-KV-SVALBARD", "coast_guard_vessel", "NoCGV Svalbard", "Norway", "NO",
    "Norwegian Coast Guard (Royal Norwegian Navy)", "military", "in_service",
    location=SORTLAND, name_local="KV Svalbard", klass="Svalbard-class offshore patrol vessel",
    commissioned=2002, tags=("coast-guard", "norway", "svalbard", "icebreaker"),
    note="Pinned at the Sortland coast guard base, not at sea.",
    facts=(
        F("role", "The Norwegian Coast Guard's icebreaker and offshore patrol vessel, operating off Norway, around Svalbard and in Arctic waters.", WIKI_KVSVALBARD),
        F("size", "6,375 t gross tonnage, 103.7 m length, 19.1 m beam, 6.5 m draught.", WIKI_KVSVALBARD),
        F("crew", "Crew of 48, with accommodation for 90.", WIKI_KVSVALBARD),
        F("delivered", "Delivered in 2002.", WIKI_KVSVALBARD),
        F("coordinate", "Sortland town object; the vessel is mobile.", OSM_SORTLAND),
    ),
)

add(
    "ARC-PA-KV-JAN-MAYEN", "coast_guard_vessel", "NoCGV Jan Mayen", "Norway", "NO",
    "Norwegian Coast Guard (Royal Norwegian Navy)", "military", "in_service",
    location=SORTLAND, name_local="KV Jan Mayen", klass="Jan Mayen class",
    commissioned=2023, tags=("coast-guard", "norway", "arctic"),
    note="Pinned at the Sortland coast guard base, not at sea.",
    facts=(
        F("class", "A Jan Mayen-class offshore patrol vessel; first of three built by VARD for the Norwegian Defence Materiel Agency.", VARD_JAN, grade="A"),
        F("size", "136.4 m long and 22 m wide.", HNN_JAN),
        F("base", "Home base is the coast guard station at Sortland, Vesterålen.", HNN_JAN),
        F("delivered", "Handed over in 2023; docked for the first time at Sortland on 19 June 2023.", HNN_JAN, WIKI_JANMAYEN),
    ),
)

add(
    "ARC-PA-HEALY", "icebreaker", "USCGC Healy", "United States", "US",
    "United States Coast Guard", "military", "in_service",
    location=SEATTLE, klass="WAGB-20", commissioned=1999,
    tags=("icebreaker", "usa", "coast-guard", "research"),
    note="Pinned at the Seattle homeport, not at sea.",
    facts=(
        F("role", "The largest United States icebreaker and a polar research platform.", WIKI_HEALY),
        F("homeport", "Seattle, Washington.", WIKI_HEALY, OSM_SEATTLE_CG),
        F("milestone", "In 2015 the first US surface vessel to reach the North Pole unaccompanied.", WIKI_HEALY),
    ),
)

add(
    "ARC-PA-POLAR-STAR", "icebreaker", "USCGC Polar Star", "United States", "US",
    "United States Coast Guard", "military", "in_service",
    location=SEATTLE, klass="Polar class (WAGB-10)", commissioned=1976,
    tags=("icebreaker", "usa", "coast-guard"),
    note="Pinned at the Seattle homeport, not at sea.",
    facts=(
        F("role", "After Polar Sea's deactivation, the only US heavy icebreaker in service.", WIKI_POLARSTAR),
        F("homeport", "Seattle, Washington.", WIKI_POLARSTAR, OSM_SEATTLE_CG),
        F("commissioned", "Commissioned in 1976.", WIKI_POLARSTAR),
    ),
)

add(
    "ARC-PA-POLAR-SEA", "icebreaker", "USCGC Polar Sea", "United States", "US",
    "United States Coast Guard", "military", "laid_up",
    location=SUISUN, klass="Polar class (WAGB-11)", commissioned=1978,
    tags=("icebreaker", "usa", "coast-guard", "laid-up"),
    note="Mothballed at Suisun Bay; the pin is the reserve fleet, not the ship's live position.",
    facts=(
        F("status", "Out of service since 2010.", WIKI_POLARSEA),
        F("now", "Kept in mothballs at Suisun Bay, California, from 2024.", WIKI_POLARSEA, OSM_SUISUN),
        F("commissioned", "Commissioned in 1978.", WIKI_POLARSEA),
    ),
)

add(
    "ARC-PA-LOUIS", "icebreaker", "CCGS Louis S. St-Laurent", "Canada", "CA",
    "Canadian Coast Guard", "state", "in_service",
    location=STJOHNS, klass="Heavy polar icebreaker", commissioned=1969,
    tags=("icebreaker", "canada", "coast-guard"),
    note="Pinned at the St. John's coast guard base, not at sea.",
    facts=(
        F("role", "Largest icebreaker and flagship of the Canadian Coast Guard.", WIKI_LOUIS),
        F("homeport", "St. John's, Newfoundland.", WIKI_LOUIS, OSM_STJOHNS),
    ),
)

add(
    "ARC-PA-TERRY-FOX", "icebreaker", "CCGS Terry Fox", "Canada", "CA",
    "Canadian Coast Guard", "state", "in_service",
    location=STJOHNS, klass="Arctic Class 4 icebreaker",
    tags=("icebreaker", "canada", "coast-guard"),
    note="Pinned at the St. John's coast guard base, not at sea.",
    facts=(
        F("homeport", "St. John's, Newfoundland.", WIKI_TERRY, OSM_STJOHNS),
        F("role", "Arctic Class 4 icebreaker used for Arctic science missions.", WIKI_TERRY),
    ),
)

add(
    "ARC-PA-ARPATUUQ", "icebreaker", "CCGS Arpatuuq", "Canada", "CA",
    "Canadian Coast Guard", "state", "under_construction",
    location=HELSINKI, name_local="Polar Icebreaker", klass="Polar Class 2",
    tags=("icebreaker", "canada", "coast-guard", "under-construction"),
    note="Pinned at Helsinki Shipyard while under construction; outfitting is planned at Davie, Lévis, Quebec.",
    facts=(
        F("programme", "Canada's future polar icebreaker, built by Davie with hull work at Helsinki Shipyard.", WIKI_DIEF),
        F("built", "Construction began at Helsinki Shipyard in August 2025; delivery expected around 2030.", WIKI_DIEF),
        F("capability", "22,800 t, 138.5 m long, Polar Class 2; designed to break 2.5 m of ice, including multi-year ice.", WIKI_DIEF),
    ),
)

add(
    "ARC-PA-ODEN", "icebreaker", "IB Oden", "Sweden", "SE",
    "Swedish Maritime Administration", "state", "in_service",
    location=LULEA, klass="Icebreaker", commissioned=1988,
    tags=("icebreaker", "sweden", "research"),
    note="Pinned at the Luleå icebreaker base, not at sea.",
    facts=(
        F("built", "Completed in 1988.", WIKI_ODEN),
        F("milestone", "In 1991 the first non-nuclear surface vessel to reach the North Pole.", WIKI_ODEN),
        F("base", "Based at Luleå.", OSM_LULEA),
    ),
)

add(
    "ARC-PA-YMER", "icebreaker", "IB Ymer", "Sweden", "SE",
    "Swedish Maritime Administration", "state", "in_service",
    location=LULEA, klass="Atle class", commissioned=1977,
    tags=("icebreaker", "sweden"),
    note="Pinned at the Luleå icebreaker base, not at sea.",
    facts=(
        F("built", "Built in 1977; sister ships Atle and Frej.", WIKI_Ymer),
        F("operator", "Swedish Maritime Administration.", WIKI_Ymer),
        F("base", "Based at Luleå.", OSM_LULEA),
    ),
)

add(
    "ARC-PA-POLARIS", "icebreaker", "IB Polaris", "Finland", "FI",
    "Arctia Ltd. for the Finnish Transport Infrastructure Agency", "state_enterprise", "in_service",
    location=HELSINKI, klass="Icebreaker", commissioned=2016,
    tags=("icebreaker", "finland", "lng"),
    note="Pinned at the Helsinki icebreaker base, not at sea.",
    facts=(
        F("built", "Delivered in 2016.", WIKI_POLARIS),
        F("first", "The world's first dual-fuel LNG icebreaker.", WIKI_POLARIS),
        F("power", "The most powerful Finnish-flagged icebreaker.", WIKI_POLARIS),
        F("base", "Helsinki icebreaker base.", OSM_HELSINKI),
    ),
)

add(
    "ARC-PA-URHO", "icebreaker", "IB Urho", "Finland", "FI",
    "Arctia Ltd.", "state_enterprise", "in_service",
    location=HELSINKI, klass="Urho class", commissioned=1975,
    tags=("icebreaker", "finland"),
    note="Pinned at the Helsinki icebreaker base, not at sea.",
    facts=(
        F("built", "Built in 1975; 104.6 m long with a crew of 23.", WIKI_URHO),
        F("operator", "Arctia Ltd.", WIKI_URHO),
        F("base", "Helsinki icebreaker base.", OSM_HELSINKI),
    ),
)

add(
    "ARC-PA-THOR", "coast_guard_vessel", "ICGV Þór", "Iceland", "IS",
    "Icelandic Coast Guard", "state", "in_service",
    location=REYKJAVIK_CG, name_local="Þór", klass="Offshore patrol vessel", commissioned=2009,
    tags=("coast-guard", "iceland", "patrol"),
    note="Pinned at the Icelandic Coast Guard headquarters, not at sea.",
    facts=(
        F("role", "Icelandic Coast Guard offshore patrol vessel and current flagship.", WIKI_THOR),
        F("built", "The 2009-built Þór is the current vessel of the name.", WIKI_THOR),
        F("coordinate", "Landhelgisgæslan headquarters, OSM way 1563633900.", OSM_REYKJAVIK_CG),
    ),
)

add(
    "ARC-PA-KNUD-RASMUSSEN", "coast_guard_vessel", "HDMS Knud Rasmussen", "Denmark", "DK",
    "Royal Danish Navy", "military", "in_service",
    location=NUUK, name_local="Knud Rasmussen", klass="Knud Rasmussen class (P570)",
    commissioned=2008, tags=("navy", "denmark", "greenland", "patrol"),
    note="Greenland operations are wide-ranging; pinned at Nuuk for a visible base, not a live position.",
    facts=(
        F("role", "Royal Danish Navy offshore patrol vessel of the Knud Rasmussen class, used in Greenland waters.", WIKI_KNUD),
        F("class", "The lead ship of her class.", WIKI_KNUD),
    ),
)

add(
    "ARC-PA-SIKULIAQ", "research_vessel", "R/V Sikuliaq", "United States", "US",
    "University of Alaska Fairbanks for the US National Science Foundation", "university", "in_service",
    location=SEWARD, klass="Global-class research vessel", commissioned=2014,
    tags=("research", "usa", "ice-capable", "vessel"),
    note="Pinned at the Seward homeport, not at sea.",
    facts=(
        F("owner", "Owned by the US National Science Foundation and operated by the University of Alaska Fairbanks.", WIKI_SIKULIAQ),
        F("built", "Commissioned in 2014.", WIKI_SIKULIAQ),
        F("homeport", "Seward, Alaska.", WIKI_SIKULIAQ, OSM_SEWARD),
    ),
)

add(
    "ARC-PA-POLARSTERN", "research_vessel", "R/V Polarstern", "Germany", "DE",
    "Alfred Wegener Institute (AWI)", "research_institute", "in_service",
    location=BREMERHAVEN, klass="Research icebreaker", commissioned=1982,
    tags=("research", "germany", "icebreaker", "vessel"),
    note="Pinned at the Bremerhaven homeport, not at sea.",
    facts=(
        F("role", "Germany's polar research icebreaker, operated by the Alfred Wegener Institute.", WIKI_POLARSTERN),
        F("built", "Commissioned in 1982.", WIKI_POLARSTERN),
        F("homeport", "Bremerhaven.", WIKI_POLARSTERN, OSM_BREMERHAVEN),
    ),
)


# ============================ validate and export ============================

def validate(assets: list[dict]) -> None:
    ids: set[str] = set()
    for a in assets:
        where = a.get("id", "?")
        if not re.match(r"^ARC-PA-[A-Z0-9][A-Z0-9-]*$", a["id"]):
            raise ValueError(f"{where}: id does not match the schema pattern")
        if a["id"] in ids:
            raise ValueError(f"{where}: duplicate id")
        ids.add(a["id"])
        if a["kind"] not in KINDS:
            raise ValueError(f"{where}: unknown kind {a['kind']!r}")
        if a["status"] not in STATUSES:
            raise ValueError(f"{where}: unknown status {a['status']!r}")
        if a["ownership"] not in OWNERSHIP:
            raise ValueError(f"{where}: unknown ownership {a['ownership']!r}")
        if not re.match(r"^[A-Z]{2}$", a["iso2"]):
            raise ValueError(f"{where}: iso2 must be two uppercase letters")
        if not a["sources"]:
            raise ValueError(f"{where}: no sources")
        urls: set[str] = set()
        for s in a["sources"]:
            if not str(s.get("url", "")).startswith("https://"):
                raise ValueError(f"{where}: source URL is not https: {s.get('url')!r}")
            if s["url"] in urls:
                raise ValueError(f"{where}: duplicate source URL {s['url']}")
            urls.add(s["url"])
        if not a["facts"]:
            raise ValueError(f"{where}: no facts")
        fact_keys: set[str] = set()
        for f in a["facts"]:
            if not f["src"]:
                raise ValueError(f"{where}: fact {f['k']!r} has no source")
            for i in f["src"]:
                if not isinstance(i, int) or not (0 <= i < len(a["sources"])):
                    raise ValueError(f"{where}: fact {f['k']!r} points at source {i}, only {len(a['sources'])} exist")
            if f["grade"] not in {"A", "B", "C"}:
                raise ValueError(f"{where}: fact {f['k']!r} has grade {f['grade']!r}")
            if f["k"] in fact_keys:
                raise ValueError(f"{where}: duplicate fact key {f['k']!r}")
            fact_keys.add(f["k"])
        L = a["location"]
        if L["role"] not in ROLES:
            raise ValueError(f"{where}: unknown location role {L['role']!r}")
        if L["precision"] not in PRECISION:
            raise ValueError(f"{where}: unknown precision {L['precision']!r}")
        if L["arctic_band"] not in BANDS:
            raise ValueError(f"{where}: unknown arctic band {L['arctic_band']!r}")
        if not (-90 <= L["lat"] <= 90):
            raise ValueError(f"{where}: latitude {L['lat']} out of range")
        if not (-180 <= L["lon"] <= 180):
            raise ValueError(f"{where}: longitude {L['lon']} out of range")
        if L["arctic_band"] == "arctic" and L["lat"] < 66.5622:
            raise ValueError(f"{where}: labelled arctic but lat {L['lat']} is south of the Arctic Circle")
        if L["precision"] in {"site", "facility"} and not L.get("precision_m"):
            raise ValueError(f"{where}: {L['precision']} precision needs precision_m")
        blob = " ".join(str(f["v"]) for f in a["facts"]).lower().replace(",", "")
        for key in ("vessel", "station", "structure"):
            sub = a.get(key)
            if sub:
                for field, value in sub.items():
                    if value is None:
                        continue
                    if f"{key}.{field}" in fact_keys or field in fact_keys:
                        continue
                    if str(value).lower().replace(",", "") in blob:
                        continue
                    raise ValueError(f"{where}: {key}.{field}={value!r} has no matching fact {key}.{field}, {field}, or fact text")

    n = len(assets)
    if len({a["id"] for a in assets}) != n:
        raise ValueError("ids are not unique")
    countries = {a["iso2"] for a in assets}
    if len(countries) < 8:
        raise ValueError(f"only {len(countries)} countries; the register is supposed to be circumpolar")

    # The published JSON Schema is the contract for outside consumers. Keep its
    # enums byte-equal to what this builder accepts, so schema and data cannot drift.
    schema = json.loads((ROOT / "data/schemas/arctic-public-assets.schema.json").read_text(encoding="utf-8"))
    defs = schema["$defs"]
    for name, live in (("kind", KINDS), ("status", STATUSES), ("ownership", OWNERSHIP)):
        published = set(defs[name]["enum"])
        if published != live:
            raise ValueError(f"schema {name} enum drifted: only-in-schema {sorted(published - live)}, only-in-builder {sorted(live - published)}")
    published_precision = set(defs["location"]["properties"]["precision"]["enum"])
    if published_precision != PRECISION:
        raise ValueError("schema location.precision enum drifted from the builder")
    published_roles = set(defs["location"]["properties"]["role"]["enum"])
    if published_roles != ROLES:
        raise ValueError("schema location.role enum drifted from the builder")


def counts(assets: list[dict]) -> dict:
    def tally(key):
        out: dict[str, int] = {}
        for a in assets:
            out[a[key]] = out.get(a[key], 0) + 1
        return dict(sorted(out.items(), key=lambda kv: (-kv[1], kv[0])))
    return {
        "total": len(assets),
        "by_kind": tally("kind"),
        "by_country": tally("iso2"),
        "by_status": tally("status"),
        "by_band": tally("location.arctic_band") if False else {b: sum(1 for a in assets if a["location"]["arctic_band"] == b) for b in sorted({a["location"]["arctic_band"] for a in assets})},
        "sources": sum(len(a["sources"]) for a in assets),
        "facts": sum(len(a["facts"]) for a in assets),
    }


def main() -> int:
    assets = [e.to_dict() for e in REG]
    assets.sort(key=lambda a: (a["kind"], a["iso2"], a["name"]))
    validate(assets)
    c = counts(assets)
    doc = {
        "schema": SCHEMA,
        "title": "Arctic public assets register",
        "description": (
            "Publicly owned or publicly funded Arctic assets: nuclear icebreakers and nuclear cargo ships, "
            "scientific stations, satellite ground stations, spaceports, Norwegian public structures, "
            "icebreakers, coast guard and research vessels. Every fact carries a source index and an A/B/C grade."
        ),
        "as_of": AS_OF,
        "origin": ORIGIN,
        "license": {"data": "CC-BY-4.0", "attribution": "ArcticTradeLanes.com", "url": "https://creativecommons.org/licenses/by/4.0/"},
        "crs": {"coordinates": "EPSG:4326", "polar_display": "EPSG:3996"},
        "grades": {
            "A": "primary record: operator, government, institute, law or official register",
            "B": "reliable secondary record: Wikipedia, OSM object, press or filed report",
            "C": "our inference or a settlement-level placement, stated as such",
        },
        "counts": c,
        "assets": assets,
    }

    data = json.dumps(doc, ensure_ascii=False, indent=1) + "\n"
    (ROOT / "data/arctic-public-assets.json").write_text(data, encoding="utf-8")

    features = []
    for a in assets:
        L = a["location"]
        features.append({
            "type": "Feature",
            "id": a["id"],
            "geometry": {"type": "Point", "coordinates": [L["lon"], L["lat"]]},
            "properties": {
                "id": a["id"], "name": a["name"], "name_local": a.get("name_local"),
                "kind": a["kind"], "country": a["country"], "iso2": a["iso2"],
                "operator": a["operator"], "ownership": a["ownership"], "status": a["status"],
                "class": a.get("class"), "commissioned": a.get("commissioned"),
                "place": L["place"], "role": L["role"], "precision": L["precision"],
                "precision_m": L["precision_m"], "arctic_band": L["arctic_band"],
                "fact_count": len(a["facts"]), "source_count": len(a["sources"]),
                "sources": [s["url"] for s in a["sources"]],
                "tags": a["tags"],
            },
        })
    geojson = {"type": "FeatureCollection", "name": "arctic-public-assets", "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}}, "features": features}
    (ROOT / "data/arctic-public-assets.geojson").write_text(json.dumps(geojson, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    csv_path = ROOT / "dataset/arctic_public_assets.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["id", "kind", "name", "name_local", "country", "iso2", "operator", "ownership", "status",
                    "class", "commissioned", "lat", "lon", "place", "location_role", "precision", "precision_m",
                    "arctic_band", "facts", "source_count", "source_urls", "tags"])
        for a in assets:
            L = a["location"]
            w.writerow([a["id"], a["kind"], a["name"], a.get("name_local") or "", a["country"], a["iso2"],
                        a["operator"], a["ownership"], a["status"], a.get("class") or "", a.get("commissioned") or "",
                        L["lat"], L["lon"], L["place"], L["role"], L["precision"], L["precision_m"] or "",
                        L["arctic_band"], " | ".join(f"{f['k']}={f['v']} [{f['grade']}]" for f in a["facts"]),
                        len(a["sources"]), " ".join(s["url"] for s in a["sources"]), ",".join(a["tags"])])

    print(f"assets {c['total']} | kinds {len(c['by_kind'])} | countries {len(c['by_country'])} | "
          f"facts {c['facts']} | sources {c['sources']} | bands {c['by_band']}")
    print(f"wrote data/arctic-public-assets.json ({len(data)} B), data/arctic-public-assets.geojson ({len(features)} features), dataset/arctic_public_assets.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())
