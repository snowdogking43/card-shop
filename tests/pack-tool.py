"""The daily price job (tools/packs.py), run against a made-up copy of TCGCSV."""
import importlib.util
import json
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("packs", Path(__file__).resolve().parent.parent / "tools/packs.py")
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)
passed = failed = 0


def ok(what, right, more=""):
    global passed, failed
    passed, failed = passed + bool(right), failed + (not right)
    print("PASS" if right else "FAIL", "price job:", what, more)


tmp = Path(tempfile.mkdtemp())
tool.OUT, tool.SEEN, tool.time.sleep = tmp / "packs.json", tmp / "seen.json", lambda s: None
group = lambda n, name, code, day: {"groupId": n, "name": name, "abbreviation": code, "publishedOn": day + "T00:00:00"}
soon = tool.datetime.now(tool.timezone.utc).strftime("%Y") + "-12-31"
product = lambda n, name: {"productId": n, "name": name}
price = lambda n, m: {"productId": n, "marketPrice": m, "subTypeName": "Normal"}
site = {
    "/last-updated.txt": "2026-12-26T20:05:26+0000\n",
    "/tcgplayer/1/groups": [group(1, "Star Trek", "TRK", "2026-11-13"), group(2, "Universes Beyond: Fallout", "PIP", "2024-03-08"),
                            group(3, "9th Edition", "9ED", "2005-04-29"), group(4, "Set Of Tomorrow", "ZZZ", soon), group(5, "Promo Pack: Star Trek", "PPTRK", "2026-11-13")],
    "/tcgplayer/1/1/products": [product(11, "Star Trek - Play Booster Pack"), product(12, "Star Trek - Play Booster Display Case"), product(13, "Star Trek - Sleeved Play Booster Pack"),
                                product(14, "Star Trek - Collector Booster Omega Pack"), product(15, "Star Trek - Play Pack"), product(16, "Star Trek - Collector Booster Pack"), product(17, "Sol Ring")],
    "/tcgplayer/1/1/prices": [price(11, 5.05), price(12, 595.82), price(13, 5.0), price(14, 42.45), price(15, 35.0), price(16, None), price(17, 1.3)],
    "/tcgplayer/1/2/products": [product(21, "Universes Beyond: Fallout - Collector Booster Pack")], "/tcgplayer/1/2/prices": [price(21, 30)],
    "/tcgplayer/1/3/products": [product(31, "9th Edition - Booster Pack")], "/tcgplayer/1/3/prices": [price(31, 29.8)],
    "/tcgplayer/1/5/products": [product(51, "Star Trek - Promo Pack")], "/tcgplayer/1/5/prices": [price(51, 7.9)],
}
asked = []


def get(path):
    asked.append(path)
    v = site.get(path)
    return v if v is None or isinstance(v, str) else json.dumps({"results": v})


def run(*args):
    asked.clear()
    sys.argv = ["packs.py", *args]
    tool.main()
    return json.loads(tool.OUT.read_text())


tool.get = get
got = run()
ok("finds single packs only", got["packs"] == [["Star Trek", "Promo Pack", 790], ["Star Trek", "Play Booster", 505], ["Star Trek", "Collector Booster Omega", 4245],
                                               ["Fallout", "Collector Booster", 3000], ["Ninth Edition", "Booster", 2980]], got["packs"])
ok("says when the prices are from", got["date"] == "2026-12-26T20:05:26Z")
run()
ok("asks for nothing more until there is something new", asked == ["/last-updated.txt"], asked)
site["/last-updated.txt"] = "2026-12-27T20:05:26+0000"
site["/tcgplayer/1/1/prices"][0]["marketPrice"] = 6.5
site["/tcgplayer/1/4/products"], site["/tcgplayer/1/4/prices"] = [product(41, "Set Of Tomorrow - Play Booster Pack")], [price(41, 9)]
got = run()
ok("next day: new price", ["Star Trek", "Play Booster", 650] in got["packs"])
ok("and packs of a set that just got them", ["Set Of Tomorrow", "Play Booster", 900] in got["packs"])
ok("old sets aren't searched again", "/tcgplayer/1/3/products" not in asked and "/tcgplayer/1/3/prices" in asked)
site["/last-updated.txt"], was = "2026-12-28T20:05:26+0000", tool.OUT.read_text()
for k in ("1", "2", "3"):
    site[f"/tcgplayer/1/{k}/prices"] = []
try:
    run()
    ok("half an answer never replaces good prices", False)
except SystemExit as e:
    ok("half an answer never replaces good prices", tool.OUT.read_text() == was, e)
real = json.loads((Path(__file__).resolve().parent.parent / "catalog/packs.json").read_text())
ok("today's real list is in order", len(real["packs"]) > 200 and all(len(p) == 3 and p[2] > 0 and isinstance(p[2], int) for p in real["packs"]), len(real["packs"]))
print(f"price job: {passed} passed, {failed} failed")
sys.exit(bool(failed))
