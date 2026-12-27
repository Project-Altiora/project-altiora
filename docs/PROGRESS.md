# Progress: the 13 transition ideas and the scroll feel

This file is only for whoever carries this branch on. It is removed in the last commit before the pull request.

Branch `claude/happy-volta-92zawx`, started from main `351bb64`. One pull request at the end, never merged by us. Railway and the live database are not touched.

## Order of work

1. The film's scroll feel (six rules) and what is already broken
2. One system for changing pages (10 card, 11 heights, 18 listing)
3. The ideas, one at a time, each polished before the next
4. Review rounds by people or agents who did not write the code, until a full round finds nothing real
5. Remove this file, open the pull request with the proof

## Where things stand

| Piece | State |
| --- | --- |
| Every idea tried in a real browser, both sizes | done, notes below |
| Test run, `tools/check.py` and page weights on untouched main | done: 766 tests pass, check clean, inner pages 97.7 to 145.8 KB |
| "Before" numbers of the six scroll rules | done, table below |
| Known bugs 2 to 6 reproduced | done, list below |
| Film scroll rebuild (`gestures.js`, `motion.js`, `journey.js`) | works, all browser checks of the film rewritten to the new rules and passing |
| Bugs 2, 3, 4, 6 | fixed, each with a test that fails on main |
| Bug 5 (nothing underlined for the pillars) | fixed with idea 15: one sun marks every link, tested on every kind of page (`tests/test_header.py`, `marks`) |
| Header glass over the film | no more jump of its edge when the page slides under it (`BOW`), committed |
| "After" numbers | measured on the current film code, table below; the groups small, one, during, steady, keys and below are to be measured again at the end |
| The shared page system | works, described in `docs/PASSAGE.md`, tested in `tests/test_passage.py` (small browser, full browser with page cache, Arabic, both sizes, reduced motion, data saving) |
| 9 The day | done, `docs/DAY.md`, `tests/test_day.py`. The night heads of Opportunities and Team come with 16 and 19 |
| 15 One sun, many doors | done for wide screens, `docs/GLASS.md` ("One sun", "The bar closes around the menu"), `tests/test_header.py` |
| 23 Pocket horizon and 22 Thumb on the film | done together: one bar at the bottom of a phone, one light on it. `docs/GLASS.md` ("The phone's bar"), `docs/JOURNEY.md` (framing on phones, "The light on the phone's bar"), `tests/test_pocket.py`. Real phones could not be tried |
| 21 First light | done, `docs/DAY.md` ("First light"), `tests/test_dawn.py`: words from the first frame, day after 0.8 s, any input ends it |
| 7 The planet is the stamp | done, `docs/JOURNEY.md` ("The planet is the stamp"), `tests/test_flight.py`: one push flies it, it turns from night to day on the way, it can be turned round at any moment and crosses no word |
| 10 The door and 11 Heights | done, `docs/PASSAGE.md`, `tests/test_passage.py`. Polished at the end: old and new words no longer show at once, the cloud has no gaps, a page that arrives in pieces is shown whole, the letter lies at 0 m |
| 16 Look up | done, `docs/FINDER.md`, `tests/test_sky.py`, `tests/test_finder.py`: Orion, every star a listing, big search in the head, finished with 0, 2, 39 and 60 listings. The data of the finder was cut by two thirds. The filter panel is new (two columns, beside the list while it fits the window, otherwise the button "Filters" leads back to it), and the comparison is a real table |
| 17 Sifted by the tide | done, `src/tide/`, `docs/FINDER.md` ("Sifted by the tide"), `tests/test_tide.py`: random and interrupted changes, looked at every 10 ms on five kinds of screens, never lay one line of words over another; every word stands within 0.6 s |
| 18 It opens where it lies | done, `docs/FINDER.md` ("Opening a listing"), `docs/PASSAGE.md` ("Steps"), `static/pager.js`, `static/listing.css`, `tests/test_pager.py`: a listing opens out of its card or star and folds back into the one shown last; `← 3 / 39 →` in the head and a row "Next" after the facts, in the visitor's own order; fast presses, Escape and Stop while a page loads, a list of one, no scripts, every language, 320 to 1440 px |
| 19 The team in orbit | done, `docs/TEAM.md`, `altiora/orbit.py`, `static/team.css`, `tests/test_orbit.py`: everybody seated while the site is built (1 to 40 people and more, every language, 320 to 2560 px, nothing touches), programmes are small planets of their own, turning by hand always ends with everybody in their place, the list one press away. The night head is shared with Opportunities (`src/day/night.css`) |
| 20 The portrait steps out | half done and not in the tree: commit `250463d` holds it, the commit after it takes it back. To go on, `git cherry-pick -n 250463d`. Runs: opening from orbit and list, closing, Previous and Next, swiping, the address. Missing: the way in from the home page and the programme pages, tests, docs, and a check of keyboard, reduced motion, data saving, forced colours and moves interrupted halfway. While dragging, the opacity of the words goes below 0 |

## Before, in a real browser (untouched main, headless Chromium)

Milliseconds after the push: something changes / next words readable / picture still.

| Move | 1440 by 900, one notch | 390 by 844, one swipe |
| --- | --- | --- |
| hero to Health | 33 / 1040 / 1317 | 71 / 1065 / 1833 |
| Health to Knowledge | 41 / 1584 / 2805 | 56 / 1615 / 2865 |
| Knowledge to Opportunity | 37 / 1967 / 2270 | 56 / 1999 / 2282 |
| Opportunity to letter | 22 / 600 / - | 55 / 633 / - |
| Opportunity to Knowledge | 36 / 1116 / 1236 | 71 / 1149 / 1249 |
| Knowledge to Health | 39 / 917 / 1037 | 56 / 949 / 1050 |
| Health to hero | 36 / 700 / 837 | 55 / 732 / 833 |

After, same tool, same machine (answered / words readable / picture still):

| Move | 1440 by 900, one notch | 390 by 844, one swipe |
| --- | --- | --- |
| hero to Health | 22 / 358 / 468 | 38 / 432 / 582 |
| Health to Knowledge | 23 / 392 / 650 | 42 / 465 / 749 |
| Knowledge to Opportunity | 27 / 433 / 534 | 41 / 516 / 566 |
| Opportunity to letter | 1 / 266 / - | 37 / 382 / - |
| letter to Opportunity | 2 / 333 / 2 | 32 / 449 / 122 |
| Opportunity to Knowledge | 22 / 433 / 684 | 38 / 515 / 849 |
| Knowledge to Health | 22 / 383 / 684 | 39 / 465 / 682 |
| Health to hero | 23 / 350 / 450 | 40 / 432 / 566 |

The other "before" findings:

- Smallest scroll: a swipe of 10, 16 or 24 px stayed on the hero, 40 px moved. One notch moved.
- A push 250 or 500 ms after the first was ignored, forwards and backwards; three pushes 300 ms apart moved one stage.
- A wheel turned for 8 s with a notch every 100, 125 or 150 ms moved one stage. A flick every second for 8 s reached Opportunity after 7 s and never the letter. A key held for 3.5 s moved one stage.
- Below the film nothing was held, except by the two lists (bug 6).

## Broken things: what was found

1. Scrolls swallowed: see above. Fixed by the rebuild.
2. The logo of every inner page, in every language and on the 404 page, pointed to `/#health`. Fixed in `altiora/site.py`.
3. With reduced motion a header link stopped short by the scroll margin of the header: 98 px at 1440 by 900, 126 at 1920 by 1080, 80 at 390 by 844. Fixed in `home.css` (`.scene{scroll-margin-top}`).
4. `/#opportunity` landing at What we do: happens when reduced motion arrives after the film has started. The page then loaded itself again and the browser put back the film's scroll position, which is further down in the still version. The page now changes between film and stills in place, without loading again.
5. With reduced motion the right link is marked in the code, but nothing shows it: the pillars never had an underline, only their dot glows a little. Fixed by the sun of idea 15.
6. The team list on the home page and the filter panel of the finder caught the wheel. Both reproduced.

Found on the way:

7. The search results on Start here caught the wheel too. Fixed, and `tests/page_checks.js` (`traps`) now looks for such boxes on every page.
8. Switching reduced motion on or off while the page is open lost the place. Fixed with 4.
9. The key End on the home page scrolled through the film's empty space. It now goes to the end of the page.
10. A deep jump to Opportunity before its pictures were there could leave the still on the screen for good, if the picture arrived during the flight. Fixed (`reveal()` after the step), and the picture of the destination is now asked for first.

11. Back landed 5 px too low on every inner page when the browser had not kept the page: the fade-in moved the page 5 px and the browser restored the place against the moved page. The fade-in no longer moves anything.
12. `tests/finder_address.js` meant to test the browser's page cache and never did: the small headless browser has none. It now uses the full one and checks that the page really came out of the cache.

13. On the Opportunities page, local help and volunteering nothing in the menu was marked at all. They now stand under the foundation they belong to.
14. The header changed its colour late when the film went between night and day (190 to 550 ms). It now begins 0.1 s ahead and turns in 0.2 s.

15. The film on a phone was composed for the height without the browser's own bars, so on a real phone about 80 px of the picture lay behind the browser's toolbar. The framing now counts the part that shows (`frame.seen`).
16. On every phone page the header's glass lay over the first line of the page while scrolling. The menu is now at the bottom, and only as large as its word.

17. (Ours, never live.) Measuring the phone's bar again wiped the stops of the film from it, so they would have gone each time the browser's own bar slid away. Found by `tests/test_pocket.py`, which now also changes the height of the screen.
18. (Ours, never live.) When the HTML of a page came in pieces, the page change began before the header or the card was there: an error, and a page that grew while it opened. A change inside the site now waits for the footer, at most 0.9 s. `tests/passage_browser.js`, `pieces`, sends pages in two halves.

19. The comparison in the finder had no table style on the live site: no lines, words broken in the middle ("Deadli ne") even at 1440 px, and kinds and funding in English in every language. It is a table now with Close at the top; on phones each label stands above its values. `tests/test_finder.py`, `compare`, fails on main in all seven cases it tries.
20. The focus ring of the comparison lay on the dimmed page and was hardly visible. It is drawn inside now.
21. (Ours, never live.) The phone's menu kept its dark glass on a light page when the content of a page changed without a scroll. `tests/test_pocket.py`, `late`.
22. (Ours, never live.) With the filters open on a phone, Compare and Save did not show their bar. `tests/test_finder.py`, `folded`.
23. (Ours, never live.) A press in the middle of a page change was passed on, and the end of the old change then cleared the new one, so the next page came without its move. This also hit cards and the climb.
24. (Ours, never live.) After Back the list could be on the screen before it was filtered and in order: the wrong cards for a moment, and no fold. A returning page now waits for its scripts, and they are no longer deferred. `tests/pager_browser.js`, `late`.
25. (Ours, never live.) On a listing in another language the words of the scripts were asked for before they were there, so parts of it turned English. They stand before the first script now.
26. (Ours, never live.) Age and country were lost after leaving the finder, because its address was no longer written when it seemed unchanged. `tests/test_finder_address.py` found it.
27. (Ours, never live.) With data saving the list's script could start after the page was already shown, and then the focus was lost after Back. `tests/pager_browser.js`, `without`, now holds the scripts back to force that order.
28. (Ours, never live.) On a touch screen the browser hands a finger over from the portrait to the orbit, which looked like letting go, so the orbit flew off instead of following. `tests/orbit_browser.js`, `turns`.
29. (Ours, never live.) A very long Arabic name in the orbit hung out of the night into the strip of daybreak, because the seating counted Latin line heights. `tests/orbit_browser.js` now also demands that every word stays inside the picture, with two teams of long names.

Not tried yet in the film: wheel events a page may not cancel, the browser's own find, a lost graphics context, printing, a page zoomed with two fingers.

## The six scroll rules (wheel, trackpad, touch, keys)

1. The smallest real scroll completes a whole move. Nothing rests halfway or slides back.
2. One gesture moves one stage, however hard. A hard spin is one gesture, the glide after a flick is not a second one.
3. A new gesture during a move counts at once, either way. Nothing ignored, nothing saved up.
4. Scrolling on and on keeps the site moving, at a pace where you can still stop where you want.
5. The next words are readable in about half a second, the picture settles soon after. Redirect a rushed shot, do not slow it.
6. Below the film the scroll belongs to the browser.

## Decisions

- **The film leaves the scroll space.** The stage is fixed, the page with the letter waits below the screen (a transform) and slides over it. Nothing can rest between two stages, and below the film there is no code between the wheel and the page. All of it is described in `docs/JOURNEY.md`, "Scrolling".
- **Half a screen of room.** While the film is on, the document still keeps half a screen of scroll room per stage, so that helpers, extensions and the scrollbar can move it both ways.
- **Two springs drive the journey** (film and page), so a new gesture only changes the goal and the speed carries over. No queue, no locked trip.
- **Gestures are recognised in one small file** with no page code in it, tested on its own with thousands of made-up traces.
- **The shots were directed again instead of slowed down:** the mountain no longer rises behind the words of Knowledge, the pull-back and the climb got new time keys (`flow`).
- **Real pages, no single-page app.** Pages change with the browser's own view transitions between documents. No page is ever built from a downloaded text, no script is run as text.
- **Nothing is stored in the browser.** The cookies page promises that we ask before we store anything else, so where a page came from travels in the history entry itself, and the opening at night (21) knows from the history whether this is the first page of a visit.
- **Doors and climbs.** A card opens into its page in 400 ms and folds back in 360; a main page is a climb through one bank of cloud in 460 ms while a small tape at the edge counts the height. Both can be turned round in the middle, and a press, a scroll or a key during the move counts at once.
- **The two display fonts lost 12 KB** (the hinting programs that only old Windows screens use; every letter and feature is still there). This pays for the page system on every inner page.
- **The day (9)** is a tall still sky in the page's own background: night with stars under the film, dawn beside the letter, full day at What we do, gold at Team, dusk in the footer. It is painted once, so nothing runs while scrolling. Every inner page has its own hour. The higher the page, the deeper its sky begins.
- **One sun:** the mark in the header on wide screens, its colour following the hour; on phones the bar at the bottom is a small horizon whose sun slides between the film's stages (22), opens the menu (23) and marks the page elsewhere.
- **Listings (18):** cards are doors, Previous and Next are links in the page and cover nothing, Escape goes back, focus returns to the title.
- **Search (16):** a real constellation, listings are the only stars drawn as stars with names, the search field is large and says what it searches.
- Effects of inner pages load after first paint or on the first press that needs them, so pages stay under 150 KB.
- **The phone's bar (22, 23):** a pill with the sun and the word Menu in the corner at the end of a line, always in the same place, never the whole width, so that it covers as little as possible. Only over the film, where no text can lie under it, it opens to the full width and becomes the horizon with five stops. The film shows its own sun, so there the bar has only the light, no disc. The name stays at the top of the page and leaves with it. The bar with saved listings shares the row.
- **Two gestures, two places:** on the horizon a swipe up or down is the film's, on the word Menu it is the menu's.
- **First light (21):** 0.8 s, with the whole page light after about 0.55 s. It plays on the first page of a tab only, read from the browser's own history, because nothing may be stored. A pointer that only moves does not end it, or nobody with a mouse would ever see it; a scroll, a press, a key or a touch does. The film's pictures come during the dawn, the film itself is prepared after it.
- **The planet (7):** a function of the page's own slide, so it needs no trigger, no clock and no second gesture. Where the letter stands in one column the stamp is below the screen, so there the planet waits in the night sky above the letter and comes down as soon as the stamp is in sight. The stamp shows the Earth by day, painted once from the film's own picture, because the night side was a dark ball.
- **The soft strip on phones** is only an oval around the menu now, so that the line beside it stays readable to its last letter.
- One sun for the whole site: the header's mark, the phone bar's handle, the film's slider and the day's light never show two at once.

## What the test versions looked like and what was wrong with them

- 21 First light: 1.6 s, header appears only at 1.8 s, the film starts loading only when the dawn is over.
- 7 Stamp: tied to the scroll, first third of a second shows nothing, a hard black and cream edge crosses Opportunity's words, on phones the planet crosses them.
- 9 Day: starts pink, never night. Rings from a small gradient scaled up. Headings blurry from three shadows.
- 22 Thumb: a short swipe settles back, first 15 to 30 px of a drag are lost, words travel with the picture, slider on the right edge crosses the portrait.
- 10 Card: starts 0.3 to 0.4 s after the press, words fly one by one across the old heading, page goes blank in between.
- 11 Heights: a number beside the logo that reads like a fact, old and new page slide over each other under a grey veil, 69 KB of cloud pictures.
- 15 One sun: two names drawn over each other halfway, menu words ghost and disappear on scroll, sun stretched, glow left behind.
- 23 Pocket bar: the sun sits on a line of the page, handle takes 50 px of the page.
- 16 Look up: everything on the site was a star, background full of dots that look like results.
- 17 Tide: muddy band over the list; on phones only the number changes because the list is below the fold.
- 18 Listing: starts 0.3 s after the press (downloads first), the Previous and Next bar covers the facts, runs downloaded text as code.
- 19 Orbit: tuned for nine people of one kind, no groups, portrait crosses the words it opens (0.3 to 0.6 s), takes a second.
- 20 Portrait: portrait and name cross the quote and the page heading, a drawn rope between people crosses the words on Next.

## Questions for the pull request

(collected here as they come up)
