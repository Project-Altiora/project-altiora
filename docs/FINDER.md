# The Opportunities page

`/opportunities/` opens under a night sky, and every star in it is a listing. The search stands beside the sky, the filters and the list lie in the morning below it. The Volunteer page has the same list and filters (`finder_page` in `altiora/pages.py`), but no sky, so that nobody takes the stars for a search of the whole site.

## The sky

The constellation is Orion. It lies on the celestial equator, so nearly everybody on Earth can see it, in the evening from December to March. The listings take its stars in the order of the page: the first seven are the seven bright ones (Rigel, Betelgeuse, Bellatrix, the three of the belt, Saiph), the next sixteen are the joints of the arms, the club and the shield, and everything after that takes the place of a real, fainter star nearby. The colour of a star is its real one: Betelgeuse is orange, Rigel blue.

- **Only listings are stars.** The figure itself is thin lines without a single dot, and this night has no other stars, so nothing in it can be mistaken for a listing.
- **It is finished with any number.** With no listing there are only the lines, the message that the team is looking, and no search or filters that could find nothing. Without a search field there is no "Need help now?" line either; the Volunteer page and Start here keep theirs. With two, two large stars carry their names. There are 85 places; whatever comes after them stands in the list and is found there like everything else.
- **A search draws its own constellation.** While something is sought or filtered, only the stars that match shine, and a line joins them along the shortest way (a minimum spanning tree). So every search has a figure of its own. If nothing matches, the sky is dark and the list below says which filter to take away.
- **Names.** With few matches every star carries its name; with many, only the brightest that have free room do. A name never covers a matching star, another name or the words beside the sky, and never leaves the window (`seat` in `static/sky.js`). The star next to the pointer always says its name. On a touch screen the first tap names a star and the second opens it.
- **Standing and lying.** On wide screens Orion stands beside the search as it is seen from Europe. On screens up to 960 pixels it lies under it, as it rises over the equator, because that fits a phone. It is never mirrored in Arabic or Urdu: it is a real sky.
- **Nothing runs on its own.** The lines draw themselves and the stars come out once, within 0.8 seconds, while the search can already be used. Coming back with Back they are simply there.

The sky repeats the list as a picture. It is hidden from screen readers and takes no focus: the list has the same listings with all their facts, and the number of matches is read out half a second after typing stops (`#said`).

| File | What it is |
| --- | --- |
| `altiora/sky.py` | Builds the head of the page: the search field, the lines and one link for each star. |
| `src/sky/orion.json` | The places and colours of the 85 stars and the lines, in degrees. |
| `src/sky/sky.css` | How it looks. Loaded only by this page. |
| `static/sky.js` | Names, search figures and the pointer. `AltioraSky.show(ids)` is all the list knows about it. |

The star data comes from the catalogue in `d3-celestial` 0.7.35 (Olaf Frohn, BSD 3-Clause, notice in `src/sky/LICENSE`), which goes back to the Hipparcos catalogue (XHIP, Anderson and Francis 2012). `orion.json` was worked out from it once: a flat map around right ascension 83.2 degrees and declination 4.6 degrees, stars down to magnitude 6.1, at least 1.9 degrees apart. It never changes, so nothing is fetched.

## Searching

- The field answers with every letter: stars, number and list change together, before the next frame.
- The number of matches stands right under the field ("16 of 39 listings") and leads to the list. Enter and the round button do the same and put the focus on the number above the list, so that Tab goes on from there.
- The filters stay beside the list while you scroll. When the panel is taller than the window it stays with its lower end in view, where Kind, Cost and the two links are: "Clear all filters" and "Search", which leads back up to the field.
- Age and country never go into the address or the history (the privacy page says so).

## Weight

The page may weigh 150 KB on its first load (docs/BACKEND.md, "How heavy a page may be"), and it carries every listing.

- **Nothing is said twice.** Title, provider, summary, who, age, place, cost and deadline stand on the cards, and `static/finder.js` reads them there. The data in the page (`finder_data` in `altiora/pages.py`) holds only what no card shows: the values the filters compare, and place and audience in English, so that English words find listings in every language. Country names come from the list "Where do you live?", only their other names are in the data.
- The accessible names of Save and Compare ("Save", then the title of the listing) are put together by the script, because without it these buttons do not show.
- With 39 listings the page weighs 137 KB in English and 143 KB in Russian, the heaviest language. A further listing adds about 0.1 KB.

## Checking a change

`python3 -m unittest tests.test_sky` looks at 2, 39 and 60 listings in three languages and four widths, searches, and compares stars, lines and list; it also tries touch, keyboard, reduced motion, no JavaScript, forced colours, print and the page without a listing. `tests/test_day.py` measures every word on the night, and `tests/test_light_pages.py` weighs the page.
