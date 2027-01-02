# Card Shop

A card shop that runs on one Android tablet. Buyers flip through binders, see pictures and prices, filter by color, type, rarity or price, and fill a cart. The app fills the binders on the screen at random from the seller's real binders and storage, the most expensive cards first, and each order says where the real card is. The seller's side, behind a PIN, keeps track of stock, trade-ins, sealed packs, a want list, deals, points and sales. A quick log takes notes like "sold 2 star trek packs 10", and the Money tab shows how far the shop is from making a profit. After the first visit it works with no internet, and that includes looking up any printed Magic card.

## Put it on a tablet

1. Open the website in Chrome.
2. Wait for the message that the cards are saved.
3. Tap **Add to home screen**, then **Install**.
4. From then on, open the shop from its icon.

## Where everything is kept

- Cards, sales, buyers and settings stay on the tablet, in Chrome's storage for this website. Nothing is sent anywhere, and this repository never holds any of it.
- Sealed packs show a drawn wrapper. If you have pictures of the real ones, put them in a .zip with names like `Star Trek - Play Booster 1.webp` and tap **Load pack pictures**. They stay on your device.
- The internet is only used for card pictures and prices from [Scryfall](https://scryfall.com), a short list of sealed pack prices from this project, and app updates.
- The app keeps one safety copy a day for 14 days, and asks Android not to clear its storage.
- If the tablet is lost, or Chrome's site data is cleared, only a backup file can bring the shop back. In the app: **Settings**, then **Send a backup**.

## Changing the app

There is nothing to install or compile. Change the files, then:

```sh
python3 tools/build.py    # stamps a new version, so tablets see the update
tests/all.sh              # runs every test (needs Node, Playwright and internet)
```

Publish by pushing to `main`. The next time a tablet is online, the seller sees **Update now**. Updates replace the app, never the shop's data.

| File | What it is |
|---|---|
| `app.js` | The app |
| `log.js` | Turns a quick note about a sale, purchase or trade into money and stock |
| `find.js` | Finds any Magic card by name, set, number or a near spelling |
| `sorter.js` | Tells what kind of card something is, for the filter, the mixed binders and the count of what sells |
| `facts.js` | Which cards Commander players use most, and which printings are promos or special art (made by `tools/catalog.py`) |
| `style.css` | How it looks, with the five garden looks at the top |
| `sw.js` | Keeps the app on the tablet, so it opens with no internet |
| `symbols.js`, `fonts/` | Lettering, mana symbols and set symbols (`tools/symbols.py`) |
| `art/`, `icons/` | The drawings, all made by `tools/art.js` |
| `catalog/` | Every printed Magic card, about 7 MB (`tools/catalog.py` makes a fresh one), and the day's sealed pack prices (`tools/packs.py`, run every day by `.github/workflows/pack-prices.yml`) |
| `tests/` | Clicks through the app the way a person would |

`python3 tools/build.py --single shop.html` also makes one file that works without a website.

## Credits

Card data, prices and pictures come from [Scryfall](https://scryfall.com). Sealed pack prices are TCGplayer's, by way of [TCGCSV](https://tcgcsv.com). Thank you both! Magic: The Gathering card names, text, art, and mana and set symbols belong to Wizards of the Coast. This is an unofficial project, not made or endorsed by Wizards of the Coast or Scryfall.

Mana symbols use [Mana](https://github.com/andrewgioia/mana) and set symbols use [Keyrune](https://github.com/andrewgioia/keyrune), both by Andrew Gioia. The lettering is Caprasimo and Nunito. All four fonts are under the SIL Open Font License: see `FONT-LICENSES.txt`.
