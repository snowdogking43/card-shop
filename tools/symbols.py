#!/usr/bin/env python3
"""Cuts the Mana and Keyrune symbol fonts down to what the app uses and writes symbols.js.

Usage: python3 tools/symbols.py <mana-font package folder> <keyrune package folder> <scryfall sets.json>
Needs: pip install fonttools brotli
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
mana, keyrune, sets = (pathlib.Path(p) for p in sys.argv[1:4])


def codes(css, prefix):
    out = {}
    for sel, body in re.findall(r"([^{}]+)\{([^{}]*)\}", css.read_text(encoding="utf-8")):
        c = re.search(r'content:\s*["\']\\?([0-9a-f]{4})["\']', body)
        if c:
            for s in re.findall(r"\." + prefix + r"-([a-z0-9-]+)::?before", sel):
                out[s] = c[1]
    return out


m, k = codes(mana / "css/mana.css", "ms"), codes(keyrune / "css/keyrune.css", "ss")
want = {x: x for x in "w u b r g c x y z s e p".split()} | {str(n): str(n) for n in range(21)} | {"t": "tap", "q": "untap", "∞": "infinity", "½": "1-2", "chaos": "chaos", "100": "100", "1000000": "1000000"}
M = {a: m[b] for a, b in want.items() if b in m}
all_sets = {s["code"]: s for s in json.loads(sets.read_text(encoding="utf-8"))["data"]}


def icon(code, depth=0):
    if code in k:
        return k[code]
    s = all_sets.get(code)
    if not s or depth > 4:
        return None
    svg = re.search(r"/([a-z0-9_]+)\.svg", s.get("icon_svg_uri", ""))
    if svg and svg[1] in k:
        return k[svg[1]]
    return icon(s["parent_set_code"], depth + 1) if s.get("parent_set_code") else None


K = {c: i for c in all_sets if (i := icon(c))}
for src, use, name in ((mana / "fonts/mana.woff2", M, "mana"), (keyrune / "fonts/keyrune.woff2", K, "sets")):
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(src), "--unicodes=" + ",".join(sorted(set(use.values()))), "--flavor=woff2", "--output-file=" + str(ROOT / f"fonts/{name}.woff2")], check=True)
(ROOT / "symbols.js").write_text("// Made by tools/symbols.py: where each mana and set symbol sits in fonts/mana.woff2 and fonts/sets.woff2\nconst MANA=" + json.dumps(M, separators=(",", ":"), ensure_ascii=False) + ",SETS=" + json.dumps(K, separators=(",", ":")) + ";\n", encoding="utf-8")
print(len(M), "mana symbols,", len(K), "of", len(all_sets), "sets have a symbol")
