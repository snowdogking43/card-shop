# Notes for changing this app

- People sell from the live website, and every push to `main` publishes it. Run `python3 tools/build.py` after any change, then `tests/all.sh`. Without the build step tablets never see the update.
- The seller's data exists only on their tablet, in the IndexedDB databases `card-shop` and `card-catalog`. Never rename those, their stores, or the `state` key. Give new fields a default in `fresh()`. Data and backups from every older version must keep working.
- This repository is public. Keep names, places, contact details, and real stock or sales out of it, commits included.
- Never add pictures of sealed packs here. They belong to Wizards of the Coast, so the seller has them in a .zip file of their own. **Load pack pictures** on the Packs tab (`loadArt()`) saves them on that tablet.
- A GitHub job runs `tools/packs.py` once a day and commits `catalog/packs.json` to `main`, so pull before you push. That file holds market prices of every Magic pack, never what the shop stocks. Tablets read it from GitHub. They must never call TCGCSV themselves: its rules allow one slow sync a day, by a script that names itself.
- The app must work with no internet. Anything new that it needs has to be a file in `fonts/`, `art/` or `icons/`, or be added to `shell()` in `tools/build.py`.
- A click on `data-a="x"` runs `A.x`, a form with `data-f="x"` runs `F.x`, and seller tabs are in `T`. Put text through `esc()`. Money is whole cents.
- `ledger()` in `app.js` is the only place that decides what counts as money in or out. The gauge, chart, Money tab and Stats all use it.
- `log.js` reads the quick log's notes. It has no screen and no storage. Give every new phrase it should understand a line in `tests/notes.js`. When it can't tell, the app asks. It never guesses.
- `find.js` looks up cards in the saved list. It has no screen and no storage. Never cut a list of results short without saying how many are left and a button to see them. After changing it, run every card through it: `for n in 0 1 2 3; do node tests/find.js all $n & done; wait`.
- The box someone is typing in must never be rebuilt, or Android's keyboard drops letters. `weave()` takes care of that.
- Scryfall's picture rules: don't cover or crop the artist and copyright line on a card, don't recolor or stretch it, and credit the artist where only the art is shown.
- Words on screen are for a busy seller and their buyers: short, plain, no jargon.
