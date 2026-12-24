#!/usr/bin/env python3
"""Build the Arctic universities R&D and business challenges register.

Every university entry names its responsible people with their FULL name, the
role they hold, the unit, and the public source where the role was read. Every
challenge entry is ours (ArcticTradeLanes analysis, grade C) and says what the
university works on, which business problem that creates or leaves open, and
what ArcticTradeLanes.com offers as an answer. Nothing is attributed to a
university as a statement unless a source says it.

Outputs:
  data/arctic-universities.json
  data/arctic-universities.geojson
  dataset/arctic_universities.csv

Run: python3 scripts/build-arctic-universities.py [--check]
"""
from __future__ import annotations

import csv
import io
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
AS_OF = "2026-12-19"
SCHEMA = "atl-arctic-universities/1"
ORIGIN = "https://arctictradelanes.com"

# Public sources read while compiling. key -> (publisher, url)
S = {
    "uit-mgmt": ("UiT The Arctic University of Norway", "https://en.uit.no/enhet/universitetsledelsen"),
    "uit-nrk": ("NRK Troms og Finnmark", "https://www.nrk.no/tromsogfinnmark/ni-nye-ledere-pa-uit-1.17613389"),
    "arctic-six": ("The Arctic Six", "https://www.arcticsix.org/arctic-six/news/news-archive/2025-04-23-new-forum-for-nordic-university-collaboration-in-the-arctic"),
    "uaf-chan": ("University of Alaska Fairbanks", "https://uaf.edu/chancellor"),
    "uaf-news": ("University of Alaska", "https://alaska.edu/opa/enews/2026/0527"),
    "lap-rector": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/arctic-centre-has-a-new-director-johanna-ikavalko"),
    "lap-ratti": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/osmo-ratti-acts-as-the-interim-director-of-the-arctic-centre"),
    "lap-rautio": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/pasi-rautio-appointed-as-a-new-professor-and-the-director-of-the-arctic-centre"),
    "lap-report": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/report-discusses-finlands-new-role-in-the-arctic"),
    "lap-third": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/the-arctic-and-the-third-pole-joined-forces-in-kathmandu"),
    "lap-jo": ("Arctic Centre, University of Lapland", "https://arcticcentre.org/en/tanja-joona-appointed-programme-director-of-the-arctic-programme"),
    "oulu-six": ("University of Oulu", "https://www.oulu.fi/en/news/arctic-six-university-alliance-boosting-arctic-cooperation-between-finland-sweden-and-norway"),
    "oulu-sec": ("University of Oulu", "https://www.oulu.fi/en/events/arctic-security-forum"),
    "oulu-h2": ("University of Oulu", "http://www.oulu.fi/en/news/hydrogen-research-day-2026-university-oulu-concentrated-arctic-resilience"),
    "ltu-visit": ("Luleå University of Technology", "https://www.ltu.se/en/latest-news/news/news/2026-06-01-minister-for-foreign-affairs-visits-with-a-focus-on-the-arctic"),
    "ltu-council": ("Luleå University of Technology", "https://www.ltu.se/en/about-the-university/organisation/vice-chancellor/the-vice-chancellors-research-council"),
    "ltu-chairs": ("Luleå University of Technology", "https://www.ltu.se/en/latest-news/news/news/2026-06-12-three-new-arctic-six-chairs-at-lulea-university-of-technology"),
    "iasc-se": ("International Arctic Science Committee", "https://iasc.info/news/arctic-community-news/1340-sweden-becomes-the-new-hub-for-european-polar-research"),
    "umu-vc": ("Umeå University", "https://www.umu.se/en/news/tora-holmberg-has-been-appointed-vice-chancellor-of-umea-university_12066752"),
    "umu-six": ("Umeå University", "https://www.umu.se/en/news/the-arctic-six-strengthens-research-at-umea-university_12152698"),
    "umu-chairs": ("Umeå University", "https://www.umu.se/en/news/four-umea-researchers-appointed-arctic-six-chairs_12175411"),
    "umu-money": ("Umeå University", "https://www.umu.se/en/news/successful-year-for-arctic-research-at-umea-university_4282798"),
    "nord-wiki": ("Wikipedia", "https://en.wikipedia.org/wiki/Nord_University"),
    "nord-summit": ("Nord University", "https://www.nord.no/en/news/the-arctic-research-elite-gathers-for-a-historic-summit-in-bodo-see-the-full-program"),
    "nord-six": ("Nord University", "https://www.nord.no/en/about/international-collaboration/arctic-six"),
    "hi-rector": ("University of Iceland", "http://english.hi.is/about-ui/governance/rector"),
    "hi-shared": ("University of Iceland", "https://english.hi.is/events/arctic-challenges-navigating-shared-futures"),
    "hi-changing": ("University of Iceland", "https://english.hi.is/events/arctic-challenges-navigating-changing-arctic"),
    "ilis-rector": ("Ilisimatusarfik, University of Greenland", "https://uk.uni.gl/news/2025/november/mari-kleist-appointed-as-new-rector-of-ilisimatusarfik"),
    "ilis-people": ("Ilisimatusarfik, University of Greenland", "https://uk.uni.gl/news/2024/february/research-leadership-appointed-for-the-historical-study-of-the-relationship-between-greenland-and-denmark"),
    "hel-toiv": ("University of Helsinki", "https://www.helsinki.fi/en/researchgroups/law-identity-and-the-european-narratives/news-and-events/reetta-toivanen-has-been-appointed-as-the-chair-of-the-artic-centres-new-scientific-advisory-board"),
    "usask-fac": ("University of Saskatchewan", "https://news.usask.ca/articles/research/2026/new-usask-facilities-support-plant-breeding-and-agricultural-research.php"),
    "usask-arctic": ("University of Saskatchewan", "https://vpresearch.usask.ca/students/undergraduate/student-stories/an-undergraduate-experience-in-arctic-research.php"),
    "usask-soil": ("SER Western Canada", "https://chapter.ser.org/westerncanada/about-us/board-of-directors"),
    "usask-pres": ("University of Saskatchewan", "https://www.youtube.com/watch?v=SfN6e0Agrx4"),
    "narfu-wiki": ("Wikipedia", "https://en.wikipedia.org/wiki/Northern_(Arctic)_Federal_University"),
    "narfu-tad": ("TAdviser", "https://tadviser.com/index.php/Company:Northern_(Arctic)_Federal_University_(NArFU)"),
    "unak-rector": ("Arctic Portal", "https://arcticportal.org/ap-library/news/3558-aslaug-asgeirsdottir-appointed-rector-of-the-university-of-akureyri"),
    "unak-sai": ("Stefansson Arctic Institute", "https://www.svs.is/en/feed"),
    "unak-kj": ("University of Akureyri", "https://www.unak.is/english/moya/news/assistant-professor-at-the-university-of-akureyri-to-lead-a-session-at-the-uarctic-conference-2026"),
    "yu-pres": ("Yukon University", "https://www.yukonu.ca/about-us/governance/president/presidential-search"),
    "yu-perm": ("Yukon University", "https://www.yukonu.ca/research/research-centre/permafrost-geoscience"),
    "yu-gov": ("CBC News", "https://www.cbc.ca/news/canada/north/yukon-university-northern-governance-chair-1.6999596"),
    "setur-rector": ("University of the Faroe Islands", "https://www.setur.fo/en/the-university/news/university-of-the-faroe-islands-to-host-uarctic-congress-2026"),
    "setur-people": ("UArctic", "https://www.uarctic.org/about-us/shared-voices-magazine/shared-voices-2025/faroe-islands-host-of-uarctic-congress-2026"),
    "samas-wiki": ("Wikipedia", "https://en.wikipedia.org/wiki/S%C3%A1mi_University_of_Applied_Sciences"),
    "samas-board": ("Sámi University of Applied Sciences", "https://samas-old.prod20.ovh.ramsalt.com/en/node/331"),
    "uarctic-six": ("University of Oulu", "https://www.oulu.fi/en/arctic-six"),
}

THEMES = {
    "capital-access": "Capital access",
    "commercialisation": "Commercialisation",
    "data-fragmentation": "Fragmented Arctic data",
    "talent": "Talent and retention",
    "cold-infrastructure": "Cold-climate infrastructure",
    "indigenous-knowledge": "Indigenous knowledge and research ethics",
    "industry-reach": "Industry reach for northern SMEs",
    "geopolitical-access": "Geopolitical access",
    "shipping-safety": "Sea-ice and shipping safety",
    "energy-transition": "Energy transition",
    "arctic-health": "Arctic health",
    "language-reach": "Language reach",
    "defense-security": "Defence and security",
    "permafrost": "Permafrost and thaw risk",
    "observing": "Arctic observing systems",
}


def person(name: str, role: str, unit: str, src: str) -> dict:
    parts = name.split()
    assert len(parts) >= 2, f"person needs a full name: {name}"
    assert src in S, f"unknown source {src}"
    return {"name": name, "role": role, "unit": unit, "source": src}


def challenge(theme: str, title: str, statement: str, response: str) -> dict:
    assert theme in THEMES, theme
    return {"theme": theme, "title": title, "statement": statement, "atl_response": response, "grade": "C"}


UNIS: list[dict] = [
    {
        "id": "ATL-UNI-UIT",
        "name": "UiT The Arctic University of Norway",
        "local_name": "UiT Norges arktiske universitet",
        "country": "Norway", "iso2": "NO", "city": "Tromsø", "lat": 69.6492, "lon": 18.9553,
        "site": "https://en.uit.no", "founded": 1968,
        "arctic_role": "The world's northernmost university; lead of the Arctic Six alliance secretariat and a UArctic core member.",
        "people": [
            person("Dag Rune Olsen", "Rector", "University management", "uit-mgmt"),
            person("Jørgen Berge", "Pro-Rector for Research and Development; Professor of Arctic Marine Biology; Director of the Arctic Six", "University management / Arctic Six", "arctic-six"),
            person("Rikke Gürgens Gjærum", "Pro-Rector for Education", "University management", "uit-mgmt"),
            person("Jonas Stein", "Vice-Rector for Outreach and International Relations", "University management", "uit-nrk"),
        ],
        "rnd_focus": ["Arctic marine biology", "sea-ice and polar ecology", "Sámi and Indigenous studies", "Arctic health", "cold-climate technology"],
        "challenges": [
            challenge("observing", "Observing data is rich, but decision-grade products are thin",
                      "Marine and sea-ice observations are gathered across many groups and vessels; turning them into a priced, locatable risk product for shipping and insurance is still manual.",
                      "ArcticTradeLanes publishes the sea-ice edge, lanes and ports as open map layers with a dated register, so a voyage risk read starts from data a counterpart can check."),
            challenge("commercialisation", "Research spin-outs lack a capital map",
                      "A research group with an Arctic technology has no single place that shows which pension and sovereign funds, family offices or program funders already hold adjacent Arctic assets.",
                      "The funds register maps 48 pension and sovereign funds with disclosed AUM, named leaders and Arctic holdings, and each fund page links assets to the atlas."),
            challenge("language-reach", "Findings reach far fewer languages than the Arctic has",
                      "Most Arctic research output is English-only, while the people affected by it read Norwegian, Sámi, Russian, Japanese or Arabic first.",
                      "ATL serves its registers in 28 locale editions with hreflang clusters and native-script titles."),
        ],
    },
    {
        "id": "ATL-UNI-UAF",
        "name": "University of Alaska Fairbanks",
        "local_name": "University of Alaska Fairbanks",
        "country": "United States", "iso2": "US", "city": "Fairbanks", "lat": 64.8378, "lon": -147.7164,
        "site": "https://uaf.edu", "founded": 1917,
        "arctic_role": "America's Arctic university; home of the International Arctic Research Center and the Geophysical Institute.",
        "people": [
            person("Larry Hinzman", "Interim Chancellor; UA President's Arctic Professor", "Office of the Chancellor", "uaf-chan"),
            person("Russell Vander Lugt", "Chancellor-Designee", "Office of the Chancellor", "uaf-news"),
        ],
        "rnd_focus": ["permafrost hydrology", "Arctic policy and security", "geoscience", "Indigenous knowledge systems", "Arctic engineering"],
        "challenges": [
            challenge("permafrost", "Thaw risk is known scientifically but not priced commercially",
                      "Permafrost thaw threatens roads, rail, buildings and pipelines; the owners of that infrastructure rarely have a parcel-level read they can take to a lender or insurer.",
                      "ATL's atlas joins infrastructure and public assets at coordinates with stated precision, and the Arctic horizon register dates the icebreaker, route and financial events that reshape the risk."),
            challenge("geopolitical-access", "Arctic policy and security research is concentrated in English",
                      "Security and policy work from Fairbanks needs to reach allied readers, funders and partners in many languages and capitals.",
                      "ATL's 28 locale editions and Japan/JPY-first commercial ladder put Arctic policy and capital content in front of non-English audiences."),
            challenge("capital-access", "Research infrastructure has no investor map",
                      "The university's research parks and facilities need partners; Arctic capital is held by pension and sovereign funds spread over 19 headquarters countries.",
                      "ATL's funds GIS shows fund HQ, AUM, leaders and mapped Arctic assets on one shareable map."),
        ],
    },
    {
        "id": "ATL-UNI-LAPLAND",
        "name": "University of Lapland",
        "local_name": "Lapin yliopisto",
        "country": "Finland", "iso2": "FI", "city": "Rovaniemi", "lat": 66.5039, "lon": 25.7294,
        "site": "https://www.ulapland.fi", "founded": 1979,
        "arctic_role": "Hosts the Arctic Centre, Finland's national Arctic research and science-communication institute, and the Northern Institute for Environmental and Minority Law.",
        "people": [
            person("Antti Syväjärvi", "Rector", "University of Lapland", "lap-rector"),
            person("Osmo Rätti", "Interim Director of the Arctic Centre; University Researcher", "Arctic Centre", "lap-ratti"),
            person("Pasi Rautio", "Professor in Arctic Resilience and Adaptation; Director of the Arctic Centre from 11 January 2027", "Arctic Centre", "lap-rautio"),
            person("Timo Koivurova", "Research Professor", "Arctic Centre", "lap-report"),
            person("Kamrul Hossain", "Research Professor; Director of the Northern Institute for Environmental and Minority Law", "Arctic Centre", "lap-third"),
            person("Tanja Joona", "Professor; Programme Director of the ARCTIC programme (Strategic Research Council)", "Arctic Centre", "lap-jo"),
            person("Sanna Kopra", "Research Professor in Arctic Geopolitics and Security", "Arctic Centre", "oulu-sec"),
        ],
        "rnd_focus": ["Arctic law and minority rights", "Arctic geopolitics and security", "sustainability transition", "environmental impacts", "science communication"],
        "challenges": [
            challenge("indigenous-knowledge", "Legal research and community data are not connected",
                      "Minority-law findings live in papers; communities and project owners cannot see which projects, places and people a finding touches.",
                      "ATL pins public assets and funds at coordinates and links each record to its sources, so a legal finding can be read against the map."),
            challenge("industry-reach", "Rovaniemi research needs a commercial front door",
                      "The Arctic Centre's expertise is deep but its commercial surfaces (paid briefings, data products) are not packaged for buyers outside Finland.",
                      "The ATL partner hub and x402 data ladder give research a priced, machine-readable channel (agent packs, alpha feed)."),
            challenge("language-reach", "Arctic law is published in a handful of languages",
                      "Finnish, English and Swedish dominate; the rights-holders speak Sámi, Russian, Japanese, Arabic and more.",
                      "ATL's locale editions carry Arctic content in 28 languages with native-script titles and RTL support."),
        ],
    },
    {
        "id": "ATL-UNI-OULU",
        "name": "University of Oulu",
        "local_name": "Oulun yliopisto",
        "country": "Finland", "iso2": "FI", "city": "Oulu", "lat": 65.0121, "lon": 25.4651,
        "site": "https://www.oulu.fi", "founded": 1958,
        "arctic_role": "Arctic Six member and host of the Arctic Six Executive Secretariat; 150 researchers work on Arctic topics.",
        "people": [
            person("Arto Maaninen", "Rector", "University of Oulu", "oulu-six"),
            person("Matti Latva-aho", "Vice-Rector for Research", "University of Oulu", "oulu-sec"),
            person("Marko Huttula", "Professor; hydrogen research lead", "University of Oulu", "oulu-h2"),
        ],
        "rnd_focus": ["hydrogen and green transition", "cold-climate hydrology", "Sámi culture and resilience", "Arctic health", "sustainable natural-resource use"],
        "challenges": [
            challenge("energy-transition", "Hydrogen research needs bankable Arctic projects",
                      "A hydrogen economy in the North depends on ports, grids and offtakers that are mapped poorly and funded across many programs.",
                      "ATL's horizon register dates the Arctic icebreaker, route and financial events, and the funds map shows which capital sits in each country."),
            challenge("cold-infrastructure", "Cold-climate engineering data is scattered",
                      "Snow, ice and permafrost measurements come from many projects and formats, which slows engineering reuse.",
                      "ATL publishes open GIS registers with a documented schema and GeoJSON/CSV views."),
            challenge("commercialisation", "The Arctic Six alliance has no shared deal flow",
                      "Six universities collaborate on research, but a company looking for Arctic expertise still has no single directory of who is responsible for what.",
                      "This register itself is the directory: university, theme, and the full name and role of the responsible person, published on GitHub."),
        ],
    },
    {
        "id": "ATL-UNI-LTU",
        "name": "Luleå University of Technology",
        "local_name": "Luleå tekniska universitet",
        "country": "Sweden", "iso2": "SE", "city": "Luleå", "lat": 65.5848, "lon": 22.1547,
        "site": "https://www.ltu.se", "founded": 1971,
        "arctic_role": "Sweden's northern technical university; hosts the Centre for the Arctic and Antarctic and Arctic Six chairs in preparedness, care and infrastructure.",
        "people": [
            person("Birgitta Bergvall-Kåreborn", "Vice-Chancellor", "University management", "ltu-visit"),
            person("Pär Weihed", "Pro Vice-Chancellor", "University management", "ltu-council"),
            person("Dag Avango", "Professor of History; Director of the Centre for the Arctic and Antarctic", "Centre for the Arctic and Antarctic", "iasc-se"),
            person("Christine Große", "Arctic Six Chair 2026-2028 (threats in a changing security environment)", "Arctic Six", "ltu-chairs"),
            person("Malin Eneslätt", "Arctic Six Chair 2026-2028 (end-of-life care)", "Arctic Six", "ltu-chairs"),
            person("Nina Lintzén", "Senior Lecturer in Experimental Mechanics; Arctic Six Chair 2026-2028 (Arctic infrastructure)", "Arctic Six", "ltu-chairs"),
        ],
        "rnd_focus": ["mining and metallurgy", "space systems and atmospheric science", "Arctic infrastructure", "emergency preparedness", "cold-climate construction"],
        "challenges": [
            challenge("cold-infrastructure", "Thawing ground makes northern logistics unpredictable",
                      "Forest roads, rail and mining links are designed on old frost assumptions; the Arctic Six chair on infrastructure addresses exactly this gap.",
                      "ATL maps infrastructure, ports, rail and sea lanes together, so a logistics risk can be read across modes."),
            challenge("industry-reach", "Mining and space research need regional SMEs",
                      "Norrbotten's industrial projects depend on a supply chain that struggles to find the right academic group.",
                      "ATL's partner hub and public-assets register give small firms a visible, citable entry point."),
            challenge("defense-security", "Security research has to be shareable without being reckless",
                      "Threat analysis in the Arctic touches dual-use topics, which limits what can be published openly.",
                      "ATL publishes only public assets and public figures, with a source for each, and no private or operational data."),
        ],
    },
    {
        "id": "ATL-UNI-UMEA",
        "name": "Umeå University",
        "local_name": "Umeå universitet",
        "country": "Sweden", "iso2": "SE", "city": "Umeå", "lat": 63.8258, "lon": 20.2630,
        "site": "https://www.umu.se", "founded": 1965,
        "arctic_role": "Arctic Centre host and Arctic Six member; SEK ~120 million of Arctic-relevant external funding awarded in 2026.",
        "people": [
            person("Tora Holmberg", "Vice-Chancellor", "University management", "umu-vc"),
            person("Cathrine Norberg", "Deputy Vice-Chancellor", "University management", "umu-six"),
            person("Keith Larson", "Director of the Arctic Centre", "Arctic Centre", "umu-six"),
            person("Niklas Eklund", "Professor of Political Science; Arctic Six Chair 2024-2026", "Department of Political Science", "ltu-chairs"),
            person("Anna Baranowska-Rataj", "Arctic Six Chair 2026-2028", "Arctic Six", "umu-chairs"),
            person("Pedro Sanches", "Arctic Six Chair 2026-2028", "Arctic Six", "umu-chairs"),
            person("Marcus Schmitt-Egenolf", "Arctic Six Chair 2026-2028", "Arctic Six", "umu-chairs"),
            person("Linda Lundmark", "Arctic Six Chair 2026-2028", "Arctic Six", "umu-chairs"),
        ],
        "rnd_focus": ["Arctic health", "Sámi research", "forest and lake ecology", "northern food systems", "regional development"],
        "challenges": [
            challenge("capital-access", "Externally funded research lacks a matching capital map",
                      "About SEK 120 million of external Arctic funding arrived in 2026 with multi-year budgets near SEK 200 million; matching those projects to investors and industry partners is still relationship work.",
                      "ATL's funds register and horizon register put the capital and the dated events in one place."),
            challenge("arctic-health", "Health findings are hard to turn into services",
                      "Arctic health research spans universities and health systems, but a service company cannot see which group owns which question.",
                      "This register names the responsible person per theme, and ATL's person pages make the link citable."),
            challenge("indigenous-knowledge", "Sámi research needs visible ownership",
                      "Research on Sámi topics is often communicated without the Sámi institutions in the lead.",
                      "ATL maps public assets and people only from public sources, with the institution named and no private data."),
        ],
    },
    {
        "id": "ATL-UNI-NORD",
        "name": "Nord University",
        "local_name": "Nord universitet",
        "country": "Norway", "iso2": "NO", "city": "Bodø", "lat": 67.2804, "lon": 14.4049,
        "site": "https://www.nord.no", "founded": 2016,
        "arctic_role": "Arctic Six member and host of the Canada-Arctic Six Northern Innovation Initiative; leads the High North Center for Business and Governance.",
        "people": [
            person("Hanne Solheim Hansen", "Rector", "University management", "nord-wiki"),
            person("Grete K. Hovelsrud", "Professor", "Faculty of Social Sciences", "nord-summit"),
            person("Andreas Raspotnik", "Director of the High North Center for Business and Governance", "High North Center", "hi-changing"),
            person("Corine Wood-Donnelly", "Professor of International Relations and the High North", "Faculty of Social Sciences", "oulu-sec"),
            person("Tina Bringslimark", "Head of Section, Research and Development Division", "Research and Development Division", "nord-six"),
        ],
        "rnd_focus": ["blue economy", "Arctic governance", "Sámi and Indigenous research", "business development in the North", "emergency preparedness"],
        "challenges": [
            challenge("industry-reach", "Northern SMEs cannot find the university group that fits",
                      "The Canada-Arctic Six initiative is building innovation ties, but a small firm still needs a named contact per topic.",
                      "This register publishes full names, roles and units as machine-readable data."),
            challenge("capital-access", "Arctic innovation has no shared investor surface",
                      "Arctic business research produces companies, and those companies need Arctic-native capital.",
                      "ATL's partner hub and funds GIS connect the two audiences."),
            challenge("language-reach", "Bodø research is published mostly in Norwegian and English",
                      "Arctic audiences read more languages than that.",
                      "ATL renders in 28 locale editions with RTL support."),
        ],
    },
    {
        "id": "ATL-UNI-ICELAND",
        "name": "University of Iceland",
        "local_name": "Háskóli Íslands",
        "country": "Iceland", "iso2": "IS", "city": "Reykjavík", "lat": 64.1466, "lon": -21.9426,
        "site": "https://english.hi.is", "founded": 1911,
        "arctic_role": "Iceland's national university; a UArctic member with glacier, marine and international-affairs research, led by a rector who specializes in Arctic politics.",
        "people": [
            person("Silja Bára R. Ómarsdóttir", "Rector", "University of Iceland", "hi-rector"),
            person("Gunnar Stefánsson", "Vice-President for Research of UArctic; Director of the Engineering Research Institute", "Engineering Research Institute", "hi-shared"),
            person("Guðfinna Th. Aðalgeirsdóttir", "Professor of Glaciology", "Institute of Earth Sciences", "hi-shared"),
            person("Ingibjörg Svala Jónsdóttir", "Professor of Life and Environmental Sciences", "Faculty of Life and Environmental Sciences", "hi-shared"),
            person("Pia Hansson", "Director of the Institute of International Affairs", "Institute of International Affairs", "hi-changing"),
        ],
        "rnd_focus": ["glaciology and cryosphere", "Arctic politics and security", "marine and terrestrial ecology", "geothermal energy", "Arctic humanities"],
        "challenges": [
            challenge("observing", "Cryosphere measurements need faster reuse",
                      "Glacier mass balance and sea-ice data are collected continuously but published in scientific formats that commercial readers cannot use.",
                      "ATL publishes open machine views (GeoJSON, CSV, JSON) with a schema and stable URLs."),
            challenge("shipping-safety", "Ice-edge risk is not visible to shippers",
                      "The September median ice edge and today's polar-night line matter to voyages but are absent from most commercial route tools.",
                      "ATL's funds map draws the NSIDC September ice edge and the polar-night line beside lanes and ports."),
            challenge("geopolitical-access", "Small states need one digital surface for Arctic diplomacy",
                      "Iceland's Arctic message is spread across events, papers and ministries.",
                      "ATL pages are shareable, hreflang-clustered and machine-readable, so a statement travels with its map."),
        ],
    },
    {
        "id": "ATL-UNI-ILISIMATUSARFIK",
        "name": "Ilisimatusarfik, University of Greenland",
        "local_name": "Ilisimatusarfik",
        "country": "Greenland (Denmark)", "iso2": "GL", "city": "Nuuk", "lat": 64.1814, "lon": -51.6941,
        "site": "https://uk.uni.gl", "founded": 1987,
        "arctic_role": "Greenland's national university, with a 2026-2029 strategy and research across language, culture, society, health and law.",
        "people": [
            person("Mari Kleist", "Rector", "Ilisimatusarfik", "ilis-rector"),
            person("Pauline Knudsen", "Head of Department of Cultural and Social History", "Department of Cultural and Social History", "ilis-people"),
        ],
        "rnd_focus": ["Greenlandic language", "cultural and social history", "Arctic health", "law and society", "education"],
        "challenges": [
            challenge("indigenous-knowledge", "Research must be owned in Greenland",
                      "Greenlandic institutions are building ethics guidelines so research serves the society rather than passing through.",
                      "ATL names institutions, never individuals' private data, and links every fact to a public source."),
            challenge("capital-access", "A small university needs international research partners",
                      "Ilisimatusarfik administers UArctic grants for the Kingdom of Denmark and depends on partnerships.",
                      "ATL maps the Arctic fund landscape so partnerships can be matched to capital.",
            ),
            challenge("language-reach", "Greenlandic research is published in Danish, English and Kalaallisut",
                      "Arctic audiences read more languages, and readers in Japan or the Gulf are excluded.",
                      "ATL serves 28 locale editions, including RTL Arabic."),
        ],
    },
    {
        "id": "ATL-UNI-HELSINKI",
        "name": "University of Helsinki",
        "local_name": "Helsingin yliopisto",
        "country": "Finland", "iso2": "FI", "city": "Helsinki", "lat": 60.1699, "lon": 24.9384,
        "site": "https://www.helsinki.fi", "founded": 1640,
        "arctic_role": "Finland's largest university and a UArctic member; its researchers sit on Arctic Centre advisory boards.",
        "people": [
            person("Reetta Toivanen", "Professor; Chair of the Arctic Centre's Scientific Advisory Board 2024-2026", "EuroStorie Centre of Excellence", "hel-toiv"),
        ],
        "rnd_focus": ["Indigenous rights", "Arctic law", "ecosystem research", "atmospheric science", "social sustainability"],
        "challenges": [
            challenge("indigenous-knowledge", "Human-rights research needs a civic interface",
                      "Legal and social findings about Indigenous rights are dense and rarely readable by the people concerned.",
                      "ATL's registers are plain-text pages backed by machine JSON, with sources a reader can open."),
            challenge("data-fragmentation", "The university's Arctic data is spread across faculties",
                      "There is no single surface that shows who works on which Arctic question.",
                      "This register gives a cross-university directory with named owners per theme."),
            challenge("language-reach", "Finnish research reaches few Arctic languages",
                      "Most Arctic research output is Finnish or English, while the people affected by it read Russian, Sámi, Japanese, Arabic or Hindi first.",
                      "ATL publishes its registers in 28 locale editions with native-script titles and RTL support."),
        ],
    },
    {
        "id": "ATL-UNI-USASK",
        "name": "University of Saskatchewan",
        "local_name": "University of Saskatchewan",
        "country": "Canada", "iso2": "CA", "city": "Saskatoon", "lat": 52.1332, "lon": -106.6700,
        "site": "https://www.usask.ca", "founded": 1907,
        "arctic_role": "Canada's Arctic research university of the plains; runs Arctic field schools and soil, water and toxicology research in Nunavut and the circumpolar North.",
        "people": [
            person("Vince Bruni-Bossio", "President and Vice-Chancellor (from 1 January 2026)", "University management", "usask-pres"),
            person("Baljit Singh", "Vice-President Research", "Office of the Vice-President Research", "usask-fac"),
            person("Steven Siciliano", "Professor of Soil Science", "Department of Soil Science", "usask-arctic"),
            person("Katherine Stewart", "Associate Professor of Soil Science (Arctic and boreal remediation)", "Department of Soil Science", "usask-soil"),
        ],
        "rnd_focus": ["Arctic soil science and remediation", "water quality", "agriculture in northern conditions", "Indigenous engagement", "toxicology"],
        "challenges": [
            challenge("observing", "Arctic field data is expensive to collect and hard to reuse",
                      "Campaigns in Nunavut produce soil and water measurements that stay in academic formats.",
                      "ATL publishes open data views with documented schemas and stable APIs."),
            challenge("commercialisation", "Rehabilitation science needs industrial buyers",
                      "Mining and energy operators in the North need remediation expertise but do not see which chair owns which question.",
                      "This register names the chair and department per theme."),
            challenge("capital-access", "Research facilities need partners",
                      "New facilities are funded through a mix of government and industry; matching them to Arctic capital is manual.",
                      "ATL's funds GIS shows Arctic-state and observer-state funds in one map."),
        ],
    },
    {
        "id": "ATL-UNI-NARFU",
        "name": "Northern (Arctic) Federal University",
        "local_name": "Северный (Арктический) федеральный университет имени М. В. Ломоносова",
        "country": "Russia", "iso2": "RU", "city": "Arkhangelsk", "lat": 64.5401, "lon": 40.5433,
        "site": "https://narfu.ru", "founded": 2010,
        "arctic_role": "Russia's federal Arctic university, running the Arctic Floating University expeditions and Northern Sea Route digital work.",
        "people": [
            person("Mikhail Viktorovich Danilov", "Rector (since July 2026)", "University management", "narfu-wiki"),
        ],
        "rnd_focus": ["Arctic ecology", "Northern Sea Route logistics", "forestry", "Arctic engineering", "marine research"],
        "challenges": [
            challenge("shipping-safety", "NSR operations need open, checkable data",
                      "Arctic shipping decisions rest on ice, port and rescue data that is only partly public.",
                      "ATL maps ports, lanes, ice edge and public assets together, all from public sources."),
            challenge("geopolitical-access", "Scientific cooperation is constrained",
                      "Institutions in different Arctic states cannot freely collaborate, which fragments data and talent.",
                      "ATL keeps a neutral, sourced register that cites Russian public records as it cites others."),
            challenge("talent", "The North loses graduates to Moscow and St Petersburg",
                      "Arctic universities compete for a small pool of students.",
                      "ATL gives every university a public, indexed profile that its partners and funders can find."),
        ],
    },
    {
        "id": "ATL-UNI-UNAK",
        "name": "University of Akureyri",
        "local_name": "Háskólinn á Akureyri",
        "country": "Iceland", "iso2": "IS", "city": "Akureyri", "lat": 65.6835, "lon": -18.1002,
        "site": "https://www.unak.is", "founded": 1987,
        "arctic_role": "North Iceland's university; since 2025 hosts the Stefansson Arctic Institute, Iceland's centre for Arctic social science.",
        "people": [
            person("Áslaug Ásgeirsdóttir", "Rector (from 1 July 2026)", "University of Akureyri", "unak-rector"),
            person("Maria Ackrén", "Director of the Stefansson Arctic Institute (from 1 May 2026)", "Stefansson Arctic Institute", "unak-sai"),
            person("Kjartan Sigurðsson", "Assistant Professor and researcher", "University of Akureyri", "unak-kj"),
        ],
        "rnd_focus": ["Arctic social science", "fisheries", "polar law", "health", "creative industries and entrepreneurship"],
        "challenges": [
            challenge("industry-reach", "Small-town research needs an international audience",
                      "Akureyri's Arctic expertise is strong but competes with Reykjavík and Tromsø for visibility.",
                      "ATL gives each university a mapped, shareable profile with named people."),
            challenge("data-fragmentation", "The Stefansson Arctic Institute merger needs one data surface",
                      "Merging institutions produces two sets of projects and records.",
                      "ATL's register model (one record, one source, one coordinate) is reusable as the merged surface."),
            challenge("capital-access", "Arctic social research is chronically underfunded",
                      "Social science receives a fraction of what natural science receives.",
                      "ATL's funds register exposes the foundations and funds with Arctic mandates."),
        ],
    },
    {
        "id": "ATL-UNI-YUKON",
        "name": "Yukon University",
        "local_name": "Yukon University",
        "country": "Canada", "iso2": "CA", "city": "Whitehorse", "lat": 60.7212, "lon": -135.0568,
        "site": "https://www.yukonu.ca", "founded": 1988,
        "arctic_role": "Canada's first university north of 60° (2020); research chairs in permafrost and northern governance.",
        "people": [
            person("Shelagh Rowles", "President and Vice-Chancellor", "University management", "yu-pres"),
            person("Fabrice Calmels", "Research Chair in Permafrost and Geoscience", "YukonU Research Centre", "yu-perm"),
            person("Rebecca Major", "Research Chair on Northern Governance", "YukonU Research Centre", "yu-gov"),
        ],
        "rnd_focus": ["permafrost and geoscience", "northern governance", "Indigenous governance", "climate adaptation", "mining innovation"],
        "challenges": [
            challenge("permafrost", "Thaw monitoring needs to reach engineers",
                      "The permafrost team monitors thaw across northern Canada; the results must reach the people who build roads and buildings.",
                      "ATL maps infrastructure and public assets at coordinates so a thaw finding has a place to attach to."),
            challenge("indigenous-knowledge", "Northern governance research must serve Yukon First Nations",
                      "The governance chair focuses on impacts of Indigenous and non-Indigenous governments.",
                      "ATL maps public institutions, never private individuals, and names the source of each record."),
            challenge("talent", "A small northern university competes for researchers",
                      "Research chairs are funded by partners such as Northern Vision Development.",
                      "ATL's partner hub and university register make the chairs discoverable to funders worldwide."),
        ],
    },
    {
        "id": "ATL-UNI-FAROE",
        "name": "University of the Faroe Islands",
        "local_name": "Fróðskaparsetur Føroya",
        "country": "Faroe Islands (Denmark)", "iso2": "FO", "city": "Tórshavn", "lat": 62.0079, "lon": -6.7720,
        "site": "https://www.setur.fo", "founded": 1965,
        "arctic_role": "Host of the UArctic Congress 2026; research across language, science, health, history and education.",
        "people": [
            person("Martin Tvede Zachariasen", "Rector", "University management", "setur-rector"),
            person("Magni Mohr", "Professor; Pro-Rector for Research and Enterprise", "University management", "setur-people"),
            person("Bergur Djurhuus Hansen", "Dean of the Faculty of Faroese Language and Literature", "Faculty of Faroese Language and Literature", "setur-people"),
            person("Anna Sofía Lava", "Head of the local organizing committee, UArctic Congress 2026", "UArctic Congress 2026", "setur-people"),
        ],
        "rnd_focus": ["Faroese language technology", "marine research", "health and football medicine", "history and social science", "AI at the university"],
        "challenges": [
            challenge("language-reach", "Small languages need technology of their own",
                      "The Centre for Language Technology works on Faroese; without it, the language loses ground in digital tools.",
                      "ATL serves 28 locales including small-language editions, with native titles where a translation exists."),
            challenge("observing", "Marine research depends on the fisheries economy",
                      "The university and the Faroe Marine Research Institute share a small society with powerful industry partners.",
                      "ATL maps funds and assets so research-industry matching is visible."),
            challenge("capital-access", "A small university must win foreign grants",
                      "The university secured a record amount of research funding; keeping that trajectory needs international partners.",
                      "ATL's funds and horizon registers put Arctic capital and dated calls in one place."),
        ],
    },
    {
        "id": "ATL-UNI-SAMI",
        "name": "Sámi University of Applied Sciences",
        "local_name": "Sámi allaskuvla",
        "country": "Norway", "iso2": "NO", "city": "Kautokeino", "lat": 69.0119, "lon": 23.0411,
        "site": "https://samas.no", "founded": 1989,
        "arctic_role": "The Sámi higher-education institution in Guovdageaidnu/Kautokeino, teaching and researching in Sámi language, duodji, education and Indigenous studies.",
        "people": [
            person("Liv Inger Somby", "Rector", "Sámi allaskuvla", "samas-wiki"),
            person("Samuel Valkeapää", "Deputy Rector", "Sámi allaskuvla", "samas-board"),
        ],
        "rnd_focus": ["Sámi language", "Indigenous education", "duodji (traditional craft)", "Sámi history and society", "AI for Indigenous languages"],
        "challenges": [
            challenge("indigenous-knowledge", "Indigenous data must stay under Indigenous control",
                      "Sámi research has a history of extraction; institutions now require ownership and return of data.",
                      "ATL publishes only public institutional records, never private community data, and cites each source."),
            challenge("language-reach", "Sámi languages need digital tools and content",
                      "Fewer speakers in digital spaces weakens language vitality.",
                      "ATL supports RTL and native-script titles and can carry Sámi editions when translations exist."),
            challenge("capital-access", "Indigenous institutions are underfunded relative to their mandate",
                      "Small institutions carry a large language and cultural mandate.",
                      "ATL's funds register exposes which funds claim Arctic or Indigenous mandates, so claims can be checked."),
        ],
    },
]


# HARDER-20261219: a second pass of harder problems per university, added after the
# first register shipped. Same rule: ours (grade C), never a university statement.
HARDER: dict[str, list[tuple[str, str, str, str]]] = {
    "ATL-UNI-ILISIMATUSARFIK": [
        ("language-reach", "Kalaallisut needs a machine-readable corpus it owns",
         "Around 56,000 speakers and very little openly licensed text or speech data means research and public services are built in Danish or English and translated back by hand.",
         "ATL already serves a Kalaallisut edition; the register names the institution that holds the language mandate, so a corpus effort can be found and joined instead of restarted."),
        ("talent", "A national university must keep its graduates on the island",
         "Students leave for Denmark for specialised degrees and many do not return, so the institutions that need Arctic-trained staff compete with Copenhagen for the same people.",
         "ATL's funds and programs register shows which Arctic-facing funders are near a graduate's field, giving a return path a checkable map."),
    ],
    "ATL-UNI-LTU": [
        ("energy-transition", "Hydrogen and electrification need material data proven at -30 C",
         "Cold-climate hydrogen storage, seals and battery behaviour are tested in labs far from operating conditions, so a bankable northern project struggles to cite field evidence.",
         "ATL's infrastructure register locates the Arctic energy sites and the funds behind them, so field-test partners can be matched to a site instead of a brochure."),
        ("shipping-safety", "Ice-class hull fatigue is not priced per voyage",
         "Variable ice loading damages hulls in ways insurers and charterers cannot see per voyage; owners pay a flat premium regardless of route.",
         "ATL publishes the sea-ice edge, lanes and ports with dates, so a voyage can be described by the ice it actually met and a premium can be argued from a shared record."),
    ],
    "ATL-UNI-NORD": [
        ("shipping-safety", "Emergency response on a 1,000 km coast needs live vessel data",
         "Rescue services along northern Norway answer over a very long coastline with sparse traffic data, and small vessels are often invisible.",
         "ATL maps Arctic ports and lanes as open layers, the shared picture a responder can start from before asking any one operator for data."),
        ("talent", "Northern graduates need a career surface that stays in the North",
         "Students build networks in the south and rarely see the northern employers, funds and programs that match their field.",
         "ATL's registers of funds, programs and universities can be read together, so a graduate sees who is in the region before deciding to leave."),
    ],
    "ATL-UNI-NARFU": [
        ("cold-infrastructure", "Permafrost-safe construction rules for Arkhangelsk industry",
         "Thawing ground under industrial buildings is a known risk, but each project re-derives its own monitoring instead of sharing a common baseline.",
         "ATL's atlas carries the Arctic industrial facilities with coordinates, giving a shared baseline a survey can be compared against."),
        ("shipping-safety", "Northern Sea Route traffic data is politically gated",
         "Official NSR statistics are published on one side's terms, and outside researchers cannot check a voyage claim against an independent record.",
         "ATL keeps lanes, ports and sea-ice as dated open layers and cites each source, so a claim is read next to the record instead of the press release."),
    ],
    "ATL-UNI-SAMI": [
        ("indigenous-knowledge", "Sámi language models must be governed by Sámi institutions",
         "A language model built from Sámi text without Sámi control can extract value while leaving the community owning nothing.",
         "ATL's method names the institution and the source behind every person, so a model's provenance can be checked against who governs the language."),
        ("capital-access", "An Indigenous institution carries a mandate bigger than its budget",
         "Language, craft and education duties are funded project by project, which leaves little core money for digital infrastructure.",
         "The funds register shows which funds claim Arctic or Indigenous mandates, so a claim can be compared with what they have actually funded."),
    ],
    "ATL-UNI-UIT": [
        ("observing", "Sea-ice observations and forecasts disagree where ships decide",
         "Models and observations diverge most at the ice edge, which is exactly where a master must choose a route, and the disagreement is not visible to them.",
         "ATL publishes the ice edge with its date and source, so a forecast can be read against what was observed instead of trusted blindly."),
        ("arctic-health", "Arctic health evidence is scattered and not comparable across countries",
         "Cohorts are small, registries differ by country, and a finding from Tromsø cannot be checked against Nuuk or Yakutsk.",
         "ATL's registers give one place per country with the responsible people named, the first step before any cross-country comparison."),
    ],
    "ATL-UNI-UMEA": [
        ("arctic-health", "Northern health registers cannot be linked across borders",
         "Consent, law and identifiers differ per country, so a cross-border Arctic study spends years on paperwork before one record is linked.",
         "ATL names the responsible unit and the public source for each institution, which shortens the search for the legal contact a data request needs."),
        ("cold-infrastructure", "Changing snow loads stress roofs and infrastructure designed to old norms",
         "Snow and icing design values come from long records that are shifting, and a single winter can exceed what a structure was built for.",
         "ATL's as-of-dated layers and the horizon register make the year of a figure explicit, so a design value can be read with its date."),
    ],
    "ATL-UNI-UNAK": [
        ("data-fragmentation", "The Stefansson Arctic Institute merger left Arctic data in two places",
         "Research output and library holdings sit under different units after a merger, and a search finds one but not the other.",
         "ATL's data-fragmentation method is to publish one register with one canonical URL per record, and the same pattern fits a merged institute."),
        ("shipping-safety", "Small northern harbours operate without an ice service",
         "A fishing harbour does not get the ice forecast a big port gets, though a small vessel is far more exposed.",
         "ATL's ice edge, lanes and ports are open layers that any harbour can read without a subscription."),
    ],
    "ATL-UNI-UAF": [
        ("permafrost", "Thaw subsidence under roads, runways and pipelines is not insurable",
         "Damage is slow, attributed across many owners and hard to price, so insurance retreats and the public carries the loss.",
         "ATL's atlas pins the Arctic infrastructure and the funds near it, so the asset, the owner and the capital are on one map."),
        ("talent", "Alaska research loses people to the Lower 48",
         "Housing, schools and salaries compete badly with southern institutions, and a lab loses a whole line when one person leaves.",
         "ATL's university register names the unit and the responsible person, so a collaborator can find the right desk before moving."),
    ],
    "ATL-UNI-HELSINKI": [
        ("language-reach", "Indigenous-rights research is published in the coloniser's languages",
         "Legal findings about Sámi rights appear in Finnish and English, rarely in Sámi, so the people the research concerns cannot read it.",
         "ATL serves 28 locales including Northern Sámi and keeps the source for every claim, so a finding can be rendered where it belongs."),
        ("commercialisation", "Legal research has no spin-out surface",
         "A rights-based tool has no product path comparable to a hardware patent, so it stays a paper.",
         "ATL's agent surfaces (x402, JSON views) show a legal dataset can be a paid API, one route from paper to product."),
    ],
    "ATL-UNI-ICELAND": [
        ("observing", "Cryosphere measurements are collected faster than they are reused",
         "Glacier and sea-ice data are gathered on expeditions and then sit in project folders with inconsistent formats.",
         "ATL's register pattern (one schema, one canonical URL, dated as-of) is what turns a folder into a reusable series."),
        ("defense-security", "Small states need one digital surface for Arctic diplomacy",
         "Iceland's Arctic positions are spread across ministries, institutes and events, and a foreign counterpart cannot find them in one place.",
         "ATL's country pages and event nodes give a small state a single checkable surface without building its own portal."),
    ],
    "ATL-UNI-LAPLAND": [
        ("defense-security", "Security research must be shareable without being reckless",
         "Arctic security findings mix public sources with details that should not be published, and the line is drawn per paper.",
         "ATL's grades (A/B/C) and source-per-claim method separate what is published from what is inferred, so a claim can be shared with its confidence attached."),
        ("indigenous-knowledge", "Free, prior and informed consent needs a data trail, not a checkbox",
         "A consent form rarely records what was agreed for which use, and later reuse cannot be checked against it.",
         "ATL's provenance method attaches the source and the date to each record, the same discipline a consent trail needs."),
    ],
    "ATL-UNI-OULU": [
        ("talent", "Northern tech companies cannot see the Arctic graduate pool",
         "A company in Oulu hires through local networks while graduates in Rovaniemi, Luleå or Tromsø are invisible.",
         "ATL's university register is one searchable list of Arctic institutions with the people responsible, so a recruiter starts from the whole pool."),
        ("energy-transition", "Hydrogen projects need a bankable Arctic site register",
         "A project developer re-collects ports, power and permits for each candidate site because no shared register exists.",
         "ATL's atlas already holds ports, power and industrial sites with coordinates; the next step is the permit status beside each."),
    ],
    "ATL-UNI-USASK": [
        ("permafrost", "Northern remediation sites lack long-term monitoring data",
         "Contaminated sites in the north are cleaned and then forgotten, and no open series shows whether the fix held.",
         "ATL's horizon register shows how a dated commitment is tracked publicly, a pattern that fits a monitoring obligation."),
        ("language-reach", "Community knowledge is not returned in the community's language",
         "Research reports go back to northern communities in English, so the people who contributed cannot use them.",
         "ATL serves Inuktitut and 27 other locales and keeps the source visible, so a report can be returned in the language it was given in."),
    ],
    "ATL-UNI-FAROE": [
        ("language-reach", "Faroese speech technology lags its written tools",
         "Spelling and fonts are solved while speech recognition and synthesis for 50,000 speakers are not.",
         "ATL's faroese edition shows a small language can hold a place in a multilingual surface; the register names the institution responsible."),
        ("observing", "Marine research depends on one industry",
            "The fisheries economy funds most marine observation, so a bad season cuts the data.",
            "ATL publishes the sea-ice and port layers as public goods, so one industry is not the only holder of the picture."),
    ],
    "ATL-UNI-YUKON": [
        ("permafrost", "Thaw data does not reach the engineers who design the roads",
         "Researchers publish in journals while a highway engineer works from a design manual updated every decade.",
         "ATL's one-schema register is a bridge between the two: the data and the responsible person in the same row."),
        ("capital-access", "Northern mining innovation needs capital that understands winter",
         "A southern investor discounts a northern project for risks a northern operator knows are routine.",
         "ATL's funds register shows which funds hold Arctic assets already, so a project can start with the ones who know the conditions."),
    ],
}

for u in UNIS:
    for theme, title, statement, response in HARDER[u["id"]]:
        u["challenges"].append(challenge(theme, title, statement, response))


def validate(unis: list[dict]) -> None:
    ids: set[str] = set()
    persons: set[str] = set()
    for u in unis:
        assert u["id"] not in ids, f"duplicate id {u['id']}"
        ids.add(u["id"])
        assert u["iso2"] in {"NO", "SE", "FI", "DK", "GL", "FO", "IS", "CA", "US", "RU"}, u["iso2"]
        assert -90 <= u["lat"] <= 90 and -180 <= u["lon"] <= 180
        assert u["people"], f"{u['id']} has no people"
        assert u["challenges"], f"{u['id']} has no challenges"
        for p in u["people"]:
            assert p["source"] in S, p
            key = (u["id"], p["name"])
            assert key not in persons, f"duplicate person {p['name']} in {u['id']}"
            persons.add(key)
            assert not any(ch.isdigit() for ch in p["name"]), f"person name has digits: {p['name']}"
        for c in u["challenges"]:
            assert c["theme"] in THEMES
            assert c["grade"] == "C"
            assert len(c["statement"]) > 40 and len(c["atl_response"]) > 40


def source_list(u: dict) -> list[dict]:
    keys: list[str] = []
    for p in u["people"]:
        if p["source"] not in keys:
            keys.append(p["source"])
    return [{"publisher": S[k][0], "url": S[k][1], "retrieved": AS_OF} for k in keys]


def build() -> dict:
    validate(UNIS)
    out = []
    for u in sorted(UNIS, key=lambda x: x["name"]):
        rec = {k: v for k, v in u.items() if k not in {"lat", "lon"}}
        rec["location"] = {"lat": u["lat"], "lon": u["lon"], "role": "city", "precision": "city",
                           "note": "Pinned at the university's home city, not a campus building address."}
        rec["people"] = [{"name": p["name"], "role": p["role"], "unit": p["unit"],
                          "source": S[p["source"]][1], "source_publisher": S[p["source"]][0]}
                         for p in u["people"]]
        rec["sources"] = source_list(u)
        out.append(rec)
    by_country: dict[str, int] = {}
    by_theme: dict[str, int] = {}
    for u in out:
        by_country[u["country"]] = by_country.get(u["country"], 0) + 1
        for c in u["challenges"]:
            by_theme[c["theme"]] = by_theme.get(c["theme"], 0) + 1
    return {
        "schema": SCHEMA,
        "title": "Arctic universities: R&D and business challenges, with the responsible people",
        "as_of": AS_OF,
        "generated": AS_OF,
        "origin": ORIGIN,
        "canonical": f"{ORIGIN}/arctic-universities",
        "license": {"data": "CC BY 4.0", "attribution": "ArcticTradeLanes.com", "url": f"{ORIGIN}/terms"},
        "crs": {"display": "WGS84 (EPSG:4326)", "polar": "EPSG:3996"},
        "method": {
            "people": "Only people named in a public source, with their full name, role, unit and the source URL. No person is inferred.",
            "challenges": "ArcticTradeLanes analysis (grade C), not a statement by the university. Each row names the theme, the business problem and the ATL product answer.",
            "grades": {"A": "primary record", "B": "reliable secondary record", "C": "our analysis"},
            "themes": THEMES,
        },
        "counts": {
            "universities": len(out),
            "countries": len(by_country),
            "named_people": sum(len(u["people"]) for u in out),
            "challenges": sum(len(u["challenges"]) for u in out),
            "sources": len(S),
            "by_country": dict(sorted(by_country.items(), key=lambda kv: (-kv[1], kv[0]))),
            "by_theme": dict(sorted(by_theme.items(), key=lambda kv: (-kv[1], kv[0]))),
        },
        "universities": out,
    }


def geojson(reg: dict) -> dict:
    return {
        "type": "FeatureCollection",
        "name": "arctic-universities",
        "features": [
            {
                "type": "Feature",
                "id": u["id"],
                "geometry": {"type": "Point", "coordinates": [u["location"]["lon"], u["location"]["lat"]]},
                "properties": {
                    "id": u["id"], "name": u["name"], "country": u["country"], "iso2": u["iso2"],
                    "city": u["city"], "people": len(u["people"]), "challenges": len(u["challenges"]),
                },
            }
            for u in reg["universities"]
        ],
    }


def csv_text(reg: dict) -> str:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["university_id", "university", "country", "iso2", "city", "person_full_name", "person_role", "person_unit", "person_source", "challenge_theme", "challenge_title", "challenge_grade"])
    for u in reg["universities"]:
        for p in u["people"]:
            w.writerow([u["id"], u["name"], u["country"], u["iso2"], u["city"], p["name"], p["role"], p["unit"], p["source"], "", "", ""])
        for c in u["challenges"]:
            w.writerow([u["id"], u["name"], u["country"], u["iso2"], u["city"], "", "", "", "", c["theme"], c["title"], c["grade"]])
    return buf.getvalue()


def main() -> int:
    check = "--check" in sys.argv
    reg = build()
    geo = geojson(reg)
    csvd = csv_text(reg)
    targets = {
        ROOT / "data/arctic-universities.json": json.dumps(reg, ensure_ascii=False, indent=2) + "\n",
        ROOT / "data/arctic-universities.geojson": json.dumps(geo, ensure_ascii=False, indent=2) + "\n",
        ROOT / "dataset/arctic_universities.csv": csvd,
    }
    if check:
        bad = 0
        for path, text in targets.items():
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                print(f"DRIFT {path.relative_to(ROOT)}")
                bad += 1
        return 1 if bad else 0
    for path, text in targets.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)} ({len(text.encode())} B)")
    c = reg["counts"]
    print(f"universities {c['universities']} | countries {c['countries']} | named people {c['named_people']} | challenges {c['challenges']} | sources {c['sources']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
