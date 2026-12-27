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
| Bug 5 (nothing underlined for the pillars) | comes with idea 15, the header's one mark |
| "After" numbers | measured once, to be measured again at the end |
| The shared page system (10, 11, 18) | next |
| The ideas | not started |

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

- Smallest scroll: a swipe of 10, 16 or 24 px stayed on the hero, 40 px moved. One notch moved.
- A push 250 or 500 ms after the first was ignored, forwards and backwards; three pushes 300 ms apart moved one stage.
- A wheel turned for 8 s with a notch every 100, 125 or 150 ms moved one stage. A flick every second for 8 s reached Opportunity after 7 s and never the letter. A key held for 3.5 s moved one stage.
- Below the film nothing was held, except by the two lists (bug 6).

## Broken things: what was found

1. Scrolls swallowed: see above. Fixed by the rebuild.
2. The logo of every inner page, in every language and on the 404 page, pointed to `/#health`. Fixed in `altiora/site.py`.
3. With reduced motion a header link stopped short by the scroll margin of the header: 98 px at 1440 by 900, 126 at 1920 by 1080, 80 at 390 by 844. Fixed in `home.css` (`.scene{scroll-margin-top}`).
4. `/#opportunity` landing at What we do: happens when reduced motion arrives after the film has started. The page then loaded itself again and the browser put back the film's scroll position, which is further down in the still version. The page now changes between film and stills in place, without loading again.
5. With reduced motion the right link is marked in the code, but nothing shows it: the pillars never had an underline, only their dot glows a little. Comes with idea 15.
6. The team list on the home page and the filter panel of the finder caught the wheel. Both reproduced.

Found on the way:

7. The search results on Start here caught the wheel too. Fixed, and `tests/page_checks.js` (`traps`) now looks for such boxes on every page.
8. Switching reduced motion on or off while the page is open lost the place. Fixed with 4.
9. The key End on the home page scrolled through the film's empty space. It now goes to the end of the page.
10. A deep jump to Opportunity before its pictures were there could leave the still on the screen for good, if the picture arrived during the flight. Fixed (`reveal()` after the step), and the picture of the destination is now asked for first.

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
- Effects of inner pages load after first paint or on the first press that needs them, so pages stay under 150 KB.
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
