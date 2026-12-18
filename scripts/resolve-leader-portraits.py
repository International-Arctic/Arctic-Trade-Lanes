#!/usr/bin/env python3
"""Resolve public portraits for fund leaders from Wikipedia / Wikimedia.

Strict identity gate: a Wikipedia article is only accepted when its intro
mentions the leader's institution (a token of the note or fund name, e.g.
"Varma", "Storebrand", "CPP Investments"). No article -> no portrait.

Images are stored locally as 128px WebP under public/img/faces/funds/, and the
JSON keeps the Wikipedia page, the Commons file page and the licence string.

Requests are batched per wiki (one query for all names) and cached in /tmp, so
a rerun is cheap and never hammers the API.

Usage:
  python3 scripts/resolve-leader-portraits.py            # resolve + write
  python3 scripts/resolve-leader-portraits.py --dry      # report only
  python3 scripts/resolve-leader-portraits.py --only-atl ARC-FUND-002,ARC-FUND-007
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEADERS = os.path.join(ROOT, "data", "fund-leaders.json")
FACES = os.path.join(ROOT, "public", "img", "faces", "funds")
CACHE_PATH = "/tmp/atl-wiki-cache.json"
UA = {"User-Agent": "ArcticTradeLanesBot/1.0 (fund-leader portraits; alexdollbun@gmail.com)"}

COUNTRY_WIKIS = {
    "Norway": ["no", "nb", "en"], "Sweden": ["sv", "en"], "Finland": ["fi", "en"],
    "Denmark": ["da", "en"], "Iceland": ["is", "en"], "Russia": ["ru", "en"],
    "China": ["en", "zh"], "Japan": ["ja", "en"], "South Korea": ["ko", "en"],
    "United Arab Emirates": ["en"], "Saudi Arabia": ["en"], "Kuwait": ["en"],
    "Qatar": ["en"], "Netherlands": ["nl", "en"], "Canada": ["en", "fr"],
    "United States": ["en"], "Singapore": ["en"], "Faroe Islands": ["fo", "da", "en"],
    "Greenland": ["kl", "da"],
}
DEFAULT_WIKIS = ["en"]

GENERIC = {
    "fund", "funds", "group", "management", "investment", "investments", "company",
    "board", "chair", "chief", "executive", "officer", "director", "president",
    "minister", "ministry", "treasury", "division", "governor", "bank", "capital",
    "insurance", "pension", "asset", "authority", "corporation", "institute",
    "chairman", "chairwoman", "managing", "partner", "partners", "limited", "lld",
    "society", "from", "with", "incoming", "succeeded", "also", "leaving", "end",
    "the", "of", "and", "for", "to", "aic", "cio", "ceo", "cfo", "deputy",
}


def load_cache() -> dict:
    try:
        return json.load(open(CACHE_PATH))
    except Exception:
        return {}


def save_cache(c: dict) -> None:
    json.dump(c, open(CACHE_PATH, "w"))


CACHE = load_cache()


def http_json(url: str, tries: int = 4) -> dict:
    if url in CACHE:
        return CACHE[url]
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=25) as r:
                data = json.load(r)
            CACHE[url] = data
            save_cache(CACHE)
            time.sleep(1.0)
            return data
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 429:
                time.sleep(8 * (i + 1))
                continue
            if e.code == 404:
                return {}
            time.sleep(2 * (i + 1))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 * (i + 1))
    print(f"  ! {url.split('?')[0]} {last}", file=sys.stderr)
    return {}


def wiki_query(wiki: str, titles: list[str]) -> dict:
    """title -> page dict (pageid/title/extract/thumbnail), batched (<=50)."""
    out: dict = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        q = urllib.parse.urlencode({
            "action": "query", "titles": "|".join(chunk), "redirects": 1,
            "prop": "pageimages|extracts", "exintro": 1, "explaintext": 1,
            "pithumbsize": 400, "format": "json", "formatversion": 2,
        })
        data = http_json(f"https://{wiki}.wikipedia.org/w/api.php?{q}")
        for p in (data.get("query", {}) or {}).get("pages", []) or []:
            if "missing" in p or not p.get("pageid"):
                continue
            out[p["title"]] = p
    return out


def tokens_for(entry: dict) -> list[str]:
    toks = set()
    for text in (entry.get("note") or "", entry.get("fund_name") or ""):
        text = re.sub(r"\([^)]*\)", " ", text)
        for w in re.split(r"[^A-Za-z0-9&.\-]+", text):
            w = w.strip(".-")
            if not w:
                continue
            if w.isupper() and len(w) >= 2:
                toks.add(w)
            elif len(w) >= 4 and w.lower() not in GENERIC:
                toks.add(w)
    return sorted(toks, key=len, reverse=True)


def match(entry: dict, page: dict) -> str | None:
    ext = (page.get("extract") or "").strip()
    if not ext or "may refer to" in ext[:160] or "(disambiguation)" in (page.get("title") or ""):
        return None
    low = ext.lower()
    for t in tokens_for(entry):
        if t.lower() in low:
            return t
    return None


def slugify(name: str) -> str:
    s = name.lower()
    for a, b in (("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"), ("ý", "y"),
                ("þ", "th"), ("ð", "d"), ("æ", "ae"), ("ö", "o"), ("ø", "o"), ("å", "a"),
                ("ä", "a"), ("ü", "u"), ("ñ", "n"), ("ç", "c"), ("ğ", "g"), ("ı", "i"),
                ("ł", "l"), ("ś", "s"), ("ż", "z"), ("ź", "z"), ("ř", "r"), ("č", "c")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def commons_meta(urls: list[str]) -> dict:
    """thumbnail URL -> {credit, license} via the Commons imageinfo API."""
    out: dict = {}
    files = []
    for u in urls:
        m = re.search(r"/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)$", u)
        if not m:
            continue
        name = urllib.parse.unquote(m.group(1))
        name = re.sub(r"^\d+px-", "", name)
        files.append("File:" + name)
    for i in range(0, len(files), 20):
        chunk = files[i:i + 20]
        q = urllib.parse.urlencode({
            "action": "query", "titles": "|".join(chunk), "prop": "imageinfo",
            "iiprop": "extmetadata", "format": "json", "formatversion": 2,
        })
        data = http_json(f"https://commons.wikimedia.org/w/api.php?{q}")
        for p in (data.get("query", {}) or {}).get("pages", []) or []:
            ii = (p.get("imageinfo") or [{}])[0]
            em = ii.get("extmetadata") or {}
            out[p.get("title")] = {
                "credit": (em.get("Artist") or {}).get("value", ""),
                "license": (em.get("LicenseShortName") or {}).get("value", ""),
            }
    return out


def download_webp(url: str, dest: str) -> bool:
    tmp = "/tmp/atl-portrait-src"
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=30) as r, open(tmp, "wb") as f:
            f.write(r.read())
        time.sleep(0.6)
        subprocess.run(
            ["convert", tmp, "-resize", "128x128^", "-gravity", "center",
             "-crop", "128x128+0+0", "+repage", "-strip", "-quality", "82", dest],
            check=True, capture_output=True)
        return True
    except Exception as e:  # noqa: BLE001
        print(f"  ! download failed for {url}: {e}", file=sys.stderr)
        return False


def main() -> None:
    args = sys.argv[1:]
    dry = "--dry" in args
    only = None
    if "--only-atl" in args:
        only = set(args[args.index("--only-atl") + 1].split(","))
    doc = json.load(open(LEADERS))
    entries = doc["entries"]
    todo = [e for e in entries
            if not e.get("portrait") and (only is None or e.get("fund") in only)]
    if not todo:
        print("nothing to resolve")
        return

    # Round 1: every leader's own country wikis, batched per wiki.
    per_wiki: dict[str, list[dict]] = {}
    for e in todo:
        for w in COUNTRY_WIKIS.get(e.get("country") or "", DEFAULT_WIKIS):
            per_wiki.setdefault(w, []).append(e)
    results: dict[int, tuple[str, dict, str]] = {}  # idx -> (wiki, page, token)
    for wiki in sorted(per_wiki):
        group = per_wiki[wiki]
        pages = wiki_query(wiki, [e["name"] for e in group])
        for e in group:
            idx = todo.index(e)
            if idx in results:
                continue
            p = pages.get(e["name"])
            if p:
                tok = match(e, p)
                if tok:
                    results[idx] = (wiki, p, tok)
    # Round 2: English for everyone still unresolved.
    rest = [e for i, e in enumerate(todo) if i not in results]
    if rest:
        pages = wiki_query("en", [e["name"] for e in rest])
        for e in rest:
            p = pages.get(e["name"])
            if p:
                tok = match(e, p)
                if tok:
                    results[todo.index(e)] = ("en", p, tok)

    # Commons credits in one batch.
    thumbs = [p.get("thumbnail", {}).get("source", "") for _, p, _ in results.values()]
    meta = commons_meta([t for t in thumbs if t])

    resolved, skipped = [], []
    if not dry:
        os.makedirs(FACES, exist_ok=True)
    for i, e in enumerate(todo):
        if i not in results:
            skipped.append(e["name"])
            continue
        wiki, page, tok = results[i]
        thumb = page.get("thumbnail", {}).get("source", "")
        if not thumb:
            skipped.append(e["name"])
            continue
        print(f"  MATCH {e['name']} -> {wiki}:{page['title']} (via '{tok}') {thumb}")
        if dry:
            resolved.append(e["name"])
            continue
        slug = slugify(e["name"])
        dest = os.path.join(FACES, slug + ".webp")
        if not download_webp(thumb, dest):
            skipped.append(e["name"])
            continue
        m = re.search(r"/commons/(?:thumb/)?[0-9a-f]/[0-9a-f]{2}/([^/]+)$", thumb)
        fname = re.sub(r"^\d+px-", "", urllib.parse.unquote(m.group(1))) if m else ""
        cm = meta.get("File:" + fname) or {}
        e["portrait"] = f"/img/faces/funds/{slug}.webp"
        e["portrait_wiki"] = f"https://{wiki}.wikipedia.org/wiki/" + urllib.parse.quote(page["title"].replace(" ", "_"))
        if fname:
            e["portrait_credit"] = "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(fname.replace(" ", "_"))
        if cm.get("license"):
            e["portrait_license"] = cm["license"]
        resolved.append(e["name"])

    if not dry:
        doc["portraits"] = sum(1 for e in entries if e.get("portrait"))
        tmp = LEADERS + ".tmp"
        json.dump(doc, open(tmp, "w"), indent=2, ensure_ascii=False)
        open(tmp, "a").write("\n")
        os.replace(tmp, LEADERS)
        print(f"wrote {LEADERS} (portraits {doc['portraits']}/{len(entries)})")
    print(f"resolved {len(resolved)} portrait(s); unresolved {len(skipped)}: {', '.join(skipped[:12])}"
          + (" ..." if len(skipped) > 12 else ""))


if __name__ == "__main__":
    sys.exit(main())
