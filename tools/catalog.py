#!/usr/bin/env python3
"""Builds catalog/cards.json.gz: every printed Magic card, small enough to ship with the app.

Usage: python3 tools/catalog.py [path/to/default-cards.jsonl.gz]
Without a path it downloads Scryfall's daily "default cards" file (about 56 MB).

Row: id, name, set code, number, prices in cents (regular, foil, etched), finish bits
(1 regular, 2 foil, 4 etched), "type line\\nrules text", has a picture (1/0),
release date (0 = same as its set), mana cost, colors, rarity letter, artist, and for the few cards
with another name printed on them, that name (app.js akaOf() must pick the same one).
"""
import gzip, json, pathlib, re, sys, unicodedata, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / "catalog"
UA = {"User-Agent": "card-shop-catalog/1.0", "Accept": "*/*"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


def source():
    bulk = next(d for d in json.loads(get("https://api.scryfall.com/bulk-data"))["data"] if d["type"] == "default_cards")
    data = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else get(bulk["jsonl_download_uri"])
    return bulk["updated_at"], data


def cents(v):
    return None if v is None else round(float(v) * 100)


def plain(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not "\u0300" <= c <= "\u036f")
    return re.sub("[^a-z0-9]+", " ", re.sub("['’‘`´]", "", s).lower().replace("æ", "ae").replace("œ", "oe").replace("ø", "o").replace("ß", "ss")).strip()


def printed(c, faces):
    """The name on the card itself when it isn't the usual one, like Scrounging Deathclaw for Tarmogoyf."""
    of = lambda k: c.get(k) or " // ".join(f[k] for f in faces if f.get(k))
    n = of("flavor_name") or of("printed_name")
    return n if n and re.search("[a-z]{2}", plain(n)) and plain(n) != plain(c["name"]) else ""


def main():
    date, data = source()
    sets, rows = {}, []
    for line in gzip.decompress(data).decode("utf-8").splitlines():
        if not line.strip():
            continue
        c = json.loads(line)
        if c.get("digital") or "paper" not in c.get("games", []):
            continue
        faces = c.get("card_faces") or [{}]
        sets.setdefault(c["set"], [c["set_name"], c["released_at"]])
        text = c.get("oracle_text") or "\n//\n".join(f.get("oracle_text", "") for f in faces)
        kind = c.get("type_line") or " // ".join(f.get("type_line", "") for f in faces)
        p, fin = c["prices"], c["finishes"]
        rows.append([
            c["id"], c["name"], c["set"], c["collector_number"], cents(p["usd"]), cents(p["usd_foil"]), cents(p["usd_etched"]),
            ("nonfoil" in fin) | ("foil" in fin) << 1 | ("etched" in fin) << 2,
            "\n".join(filter(None, [kind, text])),
            int(bool(c.get("image_uris") or faces[0].get("image_uris"))),
            0 if c["released_at"] == sets[c["set"]][1] else c["released_at"],
            c.get("mana_cost") or " // ".join(filter(None, (f.get("mana_cost", "") for f in faces))),
            "".join(c.get("colors") or sorted({x for f in faces for x in f.get("colors", [])})),
            c["rarity"][0], c.get("artist") or "",
        ] + ([printed(c, faces)] if printed(c, faces) else []))
    if len(rows) < 90000:
        sys.exit("The card file looks incomplete, so nothing was changed.")
    rows.sort(key=lambda r: (r[1], r[2], r[3]))  # same names side by side compress far better
    blob = gzip.compress(json.dumps({"sets": sets, "cards": rows}, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0)
    OUT.mkdir(exist_ok=True)
    (OUT / "cards.json.gz").write_bytes(blob)
    (OUT / "meta.json").write_text(json.dumps({"date": date, "count": len(rows), "bytes": len(blob)}) + "\n")
    print(f"{len(rows)} cards, {len(sets)} sets, {len(blob) / 1e6:.1f} MB, prices from {date}")


if __name__ == "__main__":
    main()
