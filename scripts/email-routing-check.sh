#!/usr/bin/env bash
# Email Routing activity check for a Cloudflare zone — the inbound "prove it" test.
#
# Usage:  ./scripts/email-routing-check.sh [domain] [days]
#   domain   default arctictradelanes.com
#   days     lookback in days (max 30; Cloudflare caps the window at 4w3d)
#
# Needs CLOUDFLARE_TOKEN (zone read + account analytics read).
# Exit 0 = query ok (prints every inbound message with action/status/auth verdicts).
set -euo pipefail
DOMAIN="${1:-arctictradelanes.com}"
DAYS="${2:-30}"
: "${CLOUDFLARE_TOKEN:?CLOUDFLARE_TOKEN not set}"

python3 - "$DOMAIN" "$DAYS" <<'PY'
import datetime as dt, json, os, sys, urllib.request

domain, days = sys.argv[1], int(sys.argv[2])
token = os.environ["CLOUDFLARE_TOKEN"]
API = "https://api.cloudflare.com/client/v4"


def cf(path, payload=None):
    req = urllib.request.Request(
        API + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
        method="GET" if payload is None else "POST",
    )
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


zones = cf("/zones?name=" + domain)["result"]
if not zones:
    sys.exit("zone not found: " + domain)
zid = zones[0]["id"]
since = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")

q = ('{ viewer { zones(filter:{zoneTag:"%s"}) { emailRoutingAdaptive(limit:200, '
     'filter:{datetime_geq:"%s"}, orderBy:[datetime_DESC]) '
     '{ action status datetime to from subject ruleMatched spf dkim dmarc isSpam } } } }') % (zid, since)
res = cf("/graphql", {"query": q})
if res.get("errors"):
    sys.exit("graphql error: " + res["errors"][0].get("message", "?"))

events = res["data"]["viewer"]["zones"][0]["emailRoutingAdaptive"]
print(f"{domain}: {len(events)} inbound event(s) since {since}")
if not events:
    print("  -> nothing reached Cloudflare MX in this window (address untested or unused)")
for e in events:
    print(f"  {e['datetime']}  {e['to']:<34} {e['action']:<9} {e['status']:<10} "
          f"spf={e['spf']} dkim={e['dkim']} dmarc={e['dmarc']}  {(e.get('subject') or '')[:48]}")
PY
