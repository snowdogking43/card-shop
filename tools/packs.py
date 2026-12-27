#!/usr/bin/env python3
"""Gets today's market prices of sealed Magic booster packs, for the shop to price its packs from.

    python3 tools/packs.py          once a day is enough (.github/workflows/pack-prices.yml does it)
    python3 tools/packs.py --all    also looks through every old set again for packs it hasn't seen

The prices come from TCGCSV (https://tcgcsv.com), a free daily copy of TCGplayer's. It asks for one visit a day, a look at
last-updated.txt first, a name in User-Agent, a short pause between requests, and no requests straight from an app. So this
runs once for everybody, and the shop reads the result.

  catalog/packs.json         {"date", "packs": [[set, kind, market price in cents], ...]}, newest set first, coming sets last
  tools/pack-products.json   {TCGplayer's set number: [[product number, set, kind], ...]}, so old sets are only searched once
"""
import gzip
import json
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT, SEEN, CARDS = ROOT / "catalog/packs.json", ROOT / "tools/pack-products.json", ROOT / "catalog/cards.json.gz"
SITE = "https://tcgcsv.com"
# The end of a product's name, and what the shop calls it. Cases, sleeved packs, multi-packs and the like are left out.
KINDS = {"play booster": "Play Booster", "draft booster": "Draft Booster", "booster": "Booster", "set booster": "Set Booster",
         "jumpstart booster": "Jumpstart Booster", "collector booster": "Collector Booster",
         "collector booster omega": "Collector Booster Omega", "prerelease": "Prerelease Pack", "promo": "Promo Pack",
         "foil promo": "Foil Promo Pack"}


def get(path):
    """One polite request. A set that has nothing gives None."""
    for wait in (3, 20, 60, 0):
        try:
            q = urllib.request.Request(SITE + path, headers={"User-Agent": "card-shop-pack-prices/1.0"})
            with urllib.request.urlopen(q, timeout=40) as r:
                text = r.read().decode("utf-8")
            time.sleep(0.15)
            return text
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code in (403, 429) or not wait:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if not wait:
                raise
        time.sleep(wait)


def rows(path):
    return json.loads(get(path) or '{"results": []}')["results"]


def squash(s):
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def namer(sets):
    """Set names the way the shop's card list spells them, so packs, cards and symbols go together."""
    names = {squash(name): name for name, _ in sets.values()}

    def name(group, start):
        code, start = (group.get("abbreviation") or "").lower(), re.sub(r"^Magic: The Gathering (?=\w)", "", start.strip())
        for full in (start, group["name"]):
            if squash(full) in names and squash(start) in squash(full):
                return names[squash(full)]
        if code in sets and squash(group["name"]).endswith(squash(start)):
            near = abs((datetime.fromisoformat(sets[code][1]) - datetime.fromisoformat(group["publishedOn"][:10])).days)
            if near < 120:
                return sets[code][0]
        return re.sub(r"^Universes Beyond: ", "", start)
    return name


def packs_in(group, products, name):
    found = {}
    for p in products:
        start, dash, end = p["name"].rpartition(" - ")
        kind = KINDS.get(re.sub(r" packs?$", "", end.strip().lower()))
        if dash and kind:
            found.setdefault((name(group, start), kind), p["productId"])
    return [[number, *key] for key, number in found.items()]


def write(path, head, lines, tail):
    path.write_text(head + ",\n".join(lines) + tail, encoding="utf-8")


def main():
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"date": "", "packs": []}
    seen = json.loads(SEEN.read_text(encoding="utf-8")) if SEEN.exists() else {}
    stamp = datetime.strptime(get("/last-updated.txt").strip(), "%Y-%m-%dT%H:%M:%S%z").astimezone(timezone.utc)
    stamp = stamp.strftime("%Y-%m-%dT%H:%M:%SZ")
    if stamp == old["date"] and "--all" not in sys.argv:
        return print("Nothing new since", stamp)
    day = lambda back: (datetime.now(timezone.utc) - timedelta(days=back)).strftime("%Y-%m-%d")
    groups = sorted(rows("/tcgplayer/1/groups"), key=lambda g: (g["publishedOn"][:10] <= day(0), g["publishedOn"], g["groupId"]), reverse=True)
    name = namer(json.loads(gzip.decompress(CARDS.read_bytes()))["sets"])
    for g in groups:
        # New sets keep getting products for a while. Collections of old promos always say they came out today.
        fresh = g["publishedOn"][:10] > day(120) and g["publishedOn"][:10] not in (day(0), day(1))
        if str(g["groupId"]) not in seen or fresh or "--all" in sys.argv:
            seen[str(g["groupId"])] = packs_in(g, rows(f"/tcgplayer/1/{g['groupId']}/products"), name)
    packs = {}
    for g in groups:
        mine = seen[str(g["groupId"])]
        if not mine:
            continue
        market = {r["productId"]: r["marketPrice"] for r in rows(f"/tcgplayer/1/{g['groupId']}/prices") if r.get("marketPrice")}
        for number, title, kind in sorted(mine, key=lambda x: list(KINDS.values()).index(x[2])):
            if number in market:
                packs.setdefault((title, kind), round(market[number] * 100))
    if len(packs) < len(old["packs"]) * 0.8:
        sys.exit(f"Only {len(packs)} packs came back instead of about {len(old['packs'])}. Keeping the last prices.")
    write(SEEN, "{\n", [f'"{k}": {json.dumps(seen[k], ensure_ascii=False)}' for k in sorted(seen, key=int)], "\n}\n")
    write(OUT, f'{{"date": "{stamp}", "packs": [\n', [json.dumps([*k, v], ensure_ascii=False) for k, v in packs.items()], "\n]}\n")
    print(f"{len(packs)} packs from {len(seen)} sets, prices from {stamp}")


if __name__ == "__main__":
    main()
