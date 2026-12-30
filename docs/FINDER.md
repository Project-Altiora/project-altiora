# The finder

`/opportunities/` and `/volunteer/` are the same list with the same filters (`finder_page` in `altiora/pages.py`, `static/finder.js`). Without scripts the list is complete and every title is an ordinary link. Three things happen on top of that: the search stands under a star chart (Opportunities only), a filter sends a wave through the list, and a listing opens out of the place where it lies.

## The star chart

The chart is a real Orion and every star that shows is a published listing. It stands on the Opportunities page only, so that nobody takes it for a search of the whole site.

- **Why Orion.** It lies on the celestial equator, so nearly everybody on Earth can see it, in the evening from December to March. The listings take its stars in the order of the page: first the seven bright ones, then the joints of the arms, the club and the shield, then real fainter stars nearby. There are 83 places, none so close to the ring that a star would touch it. What comes after them stands in the list and is found there like everything else.
- **Nothing else looks like a star.** The figure is thin lines without a single dot, and the chart has no other stars. So no star can be mistaken for a listing, or a listing for decoration.
- **It is finished with any number.** With no listing the page has no search and no filters, because they could find nothing: it says that the team is looking, beside an empty chart. Without a search there is no "Need help now?" line either; the Volunteer page and Start here keep theirs.
- **A search draws its own constellation.** What fits lights up, the rest shrinks to a point, and a thread runs from the search field through the stars that fit, by the shortest way. The dial at the rim turns a little for each search. While somebody types, stars and dial answer every letter, and thread and names wait for a pause of 140 milliseconds. Otherwise they would jump about under the fingers.
- **Names.** With few stars each carries its name. With many, only the brightest that have free room do, and then only the title: while the sky is crowded and nobody searches, the provider appears once a star is pointed at. On wide screens that makes three to five names with up to 40 listings and none from about 70 on. On a tablet three always find room, on a phone seldom one once there are more than 30 listings. Then the names come with the finger, the pointer and the search. A name never covers a star that fits, another name or the words beside the chart (`seat` in `static/chart.js`). The star next to the pointer always says its name. With a finger the first tap names a star and the second opens it.
- **Standing and lying.** On wide screens the chart stands beside the search, on screens up to 960 pixels it lies under it. It is never mirrored in Arabic or Urdu, because it is a real sky. Only the engraved lines around it are, because they lead away from the words.
- **For everybody else.** The chart repeats the list as a picture. It is hidden from screen readers and takes no focus. The number of listings that fit stands under the field, leads to the list and is read out above it.

| File | What it is |
| --- | --- |
| `altiora/chart.py` | Builds the search and the chart: the lines and one link for each star. |
| `src/chart/orion.json` | The places of the 83 stars and the lines, in degrees. |
| `static/chart.js` | Names, thread, dial and the pointer. `chart.stars.show(ids)` is all the list knows about it. |
| `static/finder.css` | How it looks. Loaded only by the two finder pages. |

The places of the stars come from the catalogue in `d3-celestial` 0.7.35 (Olaf Frohn, BSD 3-Clause), which goes back to the Hipparcos catalogue. They never change, so nothing is fetched.

## Searching and filtering

- **The answer is instant.** With every letter the number and the stars change at once (`sift` in `static/finder.js`), and so does the "Need help now?" line, which never waits for the list. The list itself follows 180 milliseconds after the last letter (`lay`), because cards that come and go with every letter cannot be read. A tick or a choice changes everything at once.
- **One press leads to the list.** The number under the field and the Enter key bring the list to the top of the window and hand the focus to its number: a phone puts its keyboard away, a screen reader says how many fit, and Tab goes on into the list. While the filters are open on a phone, the list hangs at the lower edge of the window and the browser would aim at that place, so `reach` in `static/finder.js` lets it lie down for a moment before it measures.
- **What a visit does not need is not fetched.** The rules that read a search (`static/search.js`: kinds, costs, countries, crisis words, spellings) come when the pointer or the focus reaches the search field, or at once when the address holds a search. Words typed before they are there stay in the field, and the list follows as soon as they arrive; a lost file is asked for again. The wave (`static/tide.js`) comes with a mouse when the pointer or the focus reaches the filters or the list, and with a finger after the first touch, once the list is near. Both stand in a `<template>` at the end of the page (`bring` in `static/finder.js`). `tests/finder_search.js` holds this.
- **Age and country never go into the address or the history.** The privacy page says so. `tests/finder_address.js` looks at every entry that is written.
- **The search field is held by name of the element, never as `form.q`.** It stands outside the form and is tied to it by its `form` attribute. After a change of page Safari forgets that tie: `form.q` is empty, although the field is still sent with the form.
- **The words are said once.** Title, provider, summary, who, age, place, cost and deadline stand on the cards, and the script reads them there. The data in the page (`finder_data`) holds only what no card shows, plus place and audience in English, so that English words find listings in every language. This keeps the page under its weight (docs/BACKEND.md).

### The wave

The ink lines between the listings are water. When a filter changes, an engraved wave runs along each of them from the reading side, from the top of the window down. What no longer fits sinks into the paper under its line, what fits comes up, and what stays slides to its new place.

- **The list changes first.** `box.tide.sift(change)` in `static/tide.js` looks at the list, lets the change happen, looks again and only then plays the way from one to the other. So the page is never between two states: what can be pressed, read out or found with the keyboard is the new list from the first frame. Without the script the list simply changes.
- **What sinks is a picture.** The old cards are copies without ids, hidden from screen readers and not to be pressed (`.deep`). They are removed when their wave has passed.
- **It can be interrupted at any moment.** The next change starts from what is on the screen, with its speed. A second wave follows the first at the same speed and never overtakes it.
- **The box that was pressed stays under the pointer.** The page may move below it, but never it. If the list was scrolled down, it shows from its start again, because the result would otherwise lie above the window. With a box low in the tall panel this only works when the list may start lower than usual: `--spare` holds that room, and only while it is needed, because Safari reports a loop when a size watcher changes what it watches.
- **The ground of a moving card is 0.2 percent see-through** (`.afloat`). Chromium does not clear the last row of a layer that it believes to be solid, and a stray row of old letters stayed behind in most tries.
- **No wave** with reduced motion or forced colours, in a hidden tab, when the list is not in the window, and while the page opens or comes back with Back.
- **Loaded when needed.** See "What a visit does not need" above.
- **The cards never leave the page.** All of them stand in the sorted order all the time, and a filter only hides or shows them (`lay` in `static/finder.js`). Taking them out and putting them back made the browser work out the style of every card again: with the processor slowed four times a press took 203 milliseconds, now it takes 33 on a phone. The sizes `--high`, `--peek` and `--spare` are registered as not inherited for the same reason.
- **The chart waits while nobody sees it.** Out of the window it is drawn 1.4 seconds later and without movement, or as soon as it comes into view.

### The filters on small screens

Up to 960 pixels the list is a sheet that lies over the filters. "More filters" pulls it down until only its edge is left at the bottom of the window. The edge holds the button that pulls it back up and the number of listings that fit. Every tick shows there as a small wave.

- The button, the number and "Sort" stand in the same places on the sheet in both states, so that everything on it travels the same way and nothing changes its place in the middle.
- The edge reaches as high as button and number need (`--peek`); in some languages they take two rows. Room beside the number is kept for the menu, which floats there.
- A field that gets the focus is never under the sheet.
- While the sheet comes back up, the panel stands still beneath it (`.held`) and cannot be pressed. The search field of the Volunteer page stays where it is, because it belongs to the panel in both states.

## Opening a listing

A listing is an ordinary page with its own address. It opens out of the ink line above its card: the line thickens into the dark head of the page while the paper opens under it, and a wake of thin lines follows both edges. A star opens the same way out of its own point. Back, Escape and the path at the top fold the page into the same card or star.

- **The order is the visitor's own.** "Previous" and "Next" on a listing follow the list as it was filtered and sorted (`window.altioraList`). Somebody who came by a link walks through all listings in the order of the site. The step links replace the history entry, so that one step back leads to the list.
- **Steps never stack up.** Three quick presses on "Next" lead three listings on.
- The listing's text is fetched as a page and put in as a page. No page opens inside another one.
- `src/passage/sheet.js` draws the way, `src/passage/swing.js` holds the movement (one value between 0 and 1 that can turn round at any moment). The change of page itself is the same for the whole site.

## Checking a change

`python3 -m unittest tests.test_finder` tries the wave with a mouse and as a sheet at three sizes, in quick succession and with random filters, and compares the result with a fresh visit to the same address. It also builds the page with 0 to 120 listings and uses the star chart with a mouse, a finger and in between (`tests/star_chart.js`): every star is a listing, names stand clear of each other, a search draws its constellation. `tests/finder_address.js`, `tests/filters_browser.js` and `tests/need_help_now.js` cover the address, the keyboard and the crisis line.
