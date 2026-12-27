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
- Age and country never go into the address or the history (the privacy page says so).

### The filters

- **Beside the list, in two columns,** so that the panel fits a window of 900 pixels. While it fits, it stays beside the list and holds still (class `stays`, set by `stay()` in `static/finder.js`). A panel taller than the window may not stay: its lower end could never be scrolled into view. It then scrolls away with the page, and the button "Filters" with an arrow stays in sight and leads back to it.
- **No scroll area of its own.** The panel once had one, which caught the wheel. `traps` in `tests/page_checks.js` looks for such areas on every page.
- **Up to 960 pixels** the panel is folded away behind the button "Filters". While it is open, a dark button at the bottom of the window says how many listings are left and leads to them; on phones it takes the place beside the menu that the bar with saved listings has later. It is stuck only as long as the panel reaches below the window, so the two never meet. Escape closes the panel too.
- When the panel stands beside the list and the list was scrolled down, a change of the filters brings the top of the list back beside the panel. Otherwise the result would lie above the window.

### Sifted by the tide

When a filter changes, a wave runs down the list. What no longer fits sinks before it, what fits comes up behind it or moves to its new place, and the number above is right from the first moment. After about half a second every word stands still.

- **The list changes first.** `sift()` in `static/finder.js` hands the change to `src/tide/tide.js`, which looks at the list, lets the change happen at once, looks again and only then plays the way from one to the other. The page is never between two states: what can be pressed, read out or found with the keyboard is the new list from the first frame. Without the script the list simply changes.
- **No word ever crosses another.** Everything moves line by line (badges, title, provider and so on), and the notes under the list follow the same rule. A line comes up only after everything that stood in its place has gone, and a card glides only a short way or where nothing is in between. Otherwise it sinks in the old place and comes up in the new one.
- **It can be interrupted at any moment.** The next change starts from what is on the screen: a line that was half gone goes on from there. At most three waves run at the same time.
- **What sinks is a picture.** The old cards are copies in a box of their own (`.tide`, hidden from screen readers, without ids, not to be pressed) which is cut off at the end of the page's content and removed when its wave is over.
- **Only for filters.** Typing changes the list with every letter and sorting changes nothing but the order, so neither has a wave. On a phone the panel covers the list while the filters are chosen; the wave comes when the panel closes and shows the way from the list as it was to the list as it is.
- **Loaded when needed.** The script (9 KB, 4 KB on the way) is fetched when the pointer, a finger or the keyboard first reaches the filters or the list, and never with reduced motion or data saving.

### Comparing

Two or three listings stand side by side in a table with the same facts as their cards, in the same words. Up to 640 pixels every label has a line of its own above the values, so that no word has to be broken. "Close" stays at the top while the table scrolls.

### Opening a listing

A listing is an ordinary page with its own address. It opens out of its card or its star and folds back into the card or star of the listing that was shown last (docs/PASSAGE.md). No page is opened inside another one, and no script that was fetched as text is run.

- **The order is the visitor's own.** The list writes into its history entry which listings it shows and in which order, with their titles and providers, and where the page stood (`toUrl()` and `keep()` in `static/finder.js`). `static/pager.js` reads it there. Somebody who filtered for scholarships walks through the scholarships; somebody who came by a link walks through all listings in the order of the site. The entry ends with the tab.
- **`← 9 / 28 →`** stands at the end of the path at the top; on phones beside the small label, so that the arrows are in the same place on every listing. A list of one has none.
- **At the end of the facts** one row leads on: "Next", the title, the provider. After the last listing it says "Show all" and leads back to the list. Nothing floats, so nothing covers a fact. There are no arrow keys and no swipe: both belong to the browser and to screen readers.
- **Going back** by Back, Escape, the path or "Show all" is one step, with filters, order and place kept. The card or the star of the listing shown last is in the window and has the focus, with a ring only for people who use the keyboard. After a step with the keyboard the focus stays on the same arrow.
- Without scripts, with reduced motion or with data saving the same links lead through the same listings.

## Weight

The page may weigh 150 KB on its first load (docs/BACKEND.md, "How heavy a page may be"), and it carries every listing.

- **Nothing is said twice.** Title, provider, summary, who, age, place, cost and deadline stand on the cards, and `static/finder.js` reads them there. The data in the page (`finder_data` in `altiora/pages.py`) holds only what no card shows: the values the filters compare, and place and audience in English, so that English words find listings in every language. Country names come from the list "Where do you live?", only their other names are in the data.
- The accessible names of Save and Compare ("Save", then the title of the listing) are put together by the script, because without it these buttons do not show.
- With 39 listings the page weighs 139 KB in English and 145 KB in Russian, the heaviest language. A further listing adds about 0.1 KB.

## Checking a change

`python3 -m unittest tests.test_sky` looks at 2, 39 and 60 listings in three languages and four widths, searches, and compares stars, lines and list; it also tries touch, keyboard, reduced motion, no JavaScript, forced colours, print and the page without a listing. `tests.test_finder` tries the panel and the comparison. `tests.test_pager` walks from the list through the listings and back, with and without the browser's page cache, over a slow line, by keyboard, without scripts and in every language. `tests.test_tide` changes filters at random and in quick succession, holds the time, goes through every wave in steps of 10 milliseconds and fails if two lines of words ever cover each other. `tests/test_day.py` measures every word on the night, and `tests/test_light_pages.py` weighs the page.
