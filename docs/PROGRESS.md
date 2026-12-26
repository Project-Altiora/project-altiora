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
| Test run on untouched main | running |
| "Before" numbers of the six scroll rules | next |
| Known bugs 2 to 6 reproduced | next |
| Film scroll rebuild | designed, not started |
| Everything else | not started |

## The six scroll rules (wheel, trackpad, touch, keys)

1. The smallest real scroll completes a whole move. Nothing rests halfway or slides back.
2. One gesture moves one stage, however hard. A hard spin is one gesture, the glide after a flick is not a second one.
3. A new gesture during a move counts at once, either way. Nothing ignored, nothing saved up.
4. Scrolling on and on keeps the site moving, at a pace where you can still stop where you want.
5. The next words are readable in about half a second, the picture settles soon after. Redirect a rushed shot, do not slow it.
6. Below the film the scroll belongs to the browser.

## Decisions

- **The film leaves the scroll space.** The four stages live at scroll position 0 of the document; the letter page is the document. While the film is on, the page waits one screen lower (a transform). So the browser never scrolls into the film, nothing can rest between two stages, and below the film there is no code between the wheel and the page.
- **One number drives the journey:** 0 hero, 1 Health, 2 Knowledge, 3 Opportunity, 4 the letter. It chases its goal like a critically damped spring, so a new gesture only changes the goal and the speed carries over. No queue, no locked trip.
- **Gestures are recognised in one small file** with no page code in it, so it can be tested on its own with many wheel and trackpad traces: a new push, a leftover glide, and scrolling on and on (which takes one stage about every 0.9 s).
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
