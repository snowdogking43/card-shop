#!/usr/bin/env python3
"""Gets the app ready to publish. Run this after changing anything:

    python3 tools/build.py                      stamp the version so tablets pick up the update
    python3 tools/build.py --art art-png        also turn freshly drawn PNGs into the small pictures in art/ and icons/
    python3 tools/build.py --single shop.html   also write everything into one file that opens without a website
"""
import argparse, base64, hashlib, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIME = {".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png"}


def pack_art(src):
    from PIL import Image
    for f in sorted(pathlib.Path(src).glob("*.png")):
        kind = f.stem.split("-")[0]
        if kind == "icon":
            for size in (512,) if "mask" in f.stem else (512, 192):
                Image.open(f).convert("RGBA").resize((size, size), Image.LANCZOS).quantize(255, method=Image.Quantize.FASTOCTREE).save(ROOT / f"icons/{f.stem}-{size}.png", optimize=True)
        elif kind in ("scene", "fringe", "posy", "pressed", "bloom"):
            im = Image.open(f)
            im = im.convert("RGB") if kind == "scene" else im
            im.save(ROOT / f"art/{f.stem}.webp", quality={"scene": 74, "fringe": 76}.get(kind, 80), method=6, alpha_quality=88)


def shell():
    keep = [ROOT / n for n in ("index.html", "style.css", "symbols.js", "log.js", "find.js", "facts.js", "sorter.js", "app.js", "manifest.webmanifest")]
    return keep + sorted(p for d in ("fonts", "art", "icons") for p in (ROOT / d).iterdir() if p.is_file())


def sub(path, pattern, text):
    s = path.read_text(encoding="utf-8")
    new, n = re.subn(pattern, lambda m: text, s, count=1, flags=re.S)
    if not n:
        raise SystemExit(f"{path.name}: could not find the line to stamp")
    path.write_text(new, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--art"), ap.add_argument("--single")
    a = ap.parse_args()
    if a.art:
        pack_art(a.art)
    meta = json.loads((ROOT / "catalog/meta.json").read_text())
    index = ROOT / "index.html"
    sub(index, r'data-ver="[^"]*" data-cat="[^"]*"', f'data-ver="" data-cat="{meta["date"]}|{meta["count"]}|{meta["bytes"]}"')
    ver = hashlib.sha256(b"".join(p.name.encode() + p.read_bytes() for p in shell()) + (ROOT / "sw.js").read_bytes().split(b"// stamped", 1)[1].split(b"\n", 3)[3]).hexdigest()[:8]
    sub(index, r'data-ver=""', f'data-ver="{ver}"')
    names = ["./"] + [p.relative_to(ROOT).as_posix() for p in shell() if p.name != "index.html"]
    sub(ROOT / "sw.js", r"// stamped.*?\nconst V=.*?\nconst FILES=.*?\n", f"// stamped by tools/build.py\nconst V='{ver}';\nconst FILES={json.dumps(names)};\n")
    print("version", ver, f"{sum(p.stat().st_size for p in shell()) / 1e6:.1f} MB to install, card list {meta['bytes'] / 1e6:.1f} MB")
    if a.single:
        css = re.sub(r"url\(([^)\"']+)\)", lambda m: f"url(data:{MIME[pathlib.Path(m[1]).suffix]};base64,{base64.b64encode((ROOT / m[1]).read_bytes()).decode()})", (ROOT / "style.css").read_text(encoding="utf-8"))
        h = index.read_text(encoding="utf-8")
        h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n|<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n', "", h)
        h = h.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "</style>")
        cat = base64.b64encode((ROOT / "catalog/cards.json.gz").read_bytes()).decode()
        js = "".join((ROOT / n).read_text(encoding="utf-8") for n in ("symbols.js", "log.js", "find.js", "facts.js", "sorter.js", "app.js"))
        assert "</script" not in js.lower()
        h = h.replace('<script src="symbols.js"></script>\n<script src="log.js"></script>\n<script src="find.js"></script>\n<script src="facts.js"></script>\n<script src="sorter.js"></script>\n<script src="app.js"></script>', f'<script type="text/plain" id="cards">{cat}</script>\n<script>\n{js}</script>')
        assert "<style>" in h and 'id="cards"' in h
        pathlib.Path(a.single).write_text(h, encoding="utf-8")
        print("single file", f"{len(h) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
