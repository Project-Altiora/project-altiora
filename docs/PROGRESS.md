# Progress: the rebuild

This file lets a new session carry on from this branch alone. It is removed in the last commit.

- Branch: started from `351bb64` (pull request 13, the version visitors see). Never continue on `claude/happy-volta-92zawx`; that branch and its commit `250463d` are only a quarry (the first attempt, pull request 16, with its own docs `docs/JOURNEY.md, GLASS.md, DAY.md, PASSAGE.md, FINDER.md, TEAM.md`).
- Save after every finished piece: update this file, commit, push.
- Where the rules of the two versions differ, this file decides, and `351bb64` decides the rest.

## Where it stands

| Piece | State |
|---|---|
| Main made safe | done: pull request 17, all checks green, waits for the lead's merge. Pull request 18 (two-step sign-in off) contains it. |
| Two-step sign-in off | done: pull request 18. The same commit is on this branch. |
| Why 16 got worse | done, see "What made 16 worse" |
| Five-second test | passed by all four screens, see below |
| Council, words and designs | done. The lead has the four designs as moving previews on a private page; it still shows version one of the engraving |
| Home film (version two of the engraving), scroll engine, first light (21), landing on the stamp (7), day (9) | in the site and checked in the three engines, with tests (`tests/film_feel.js` for the engine, `tests/journey_browser.js` for the page). It loads in two steps: 325 KB before anybody touches the page, 635 KB with the whole film (live: 312 to 385 KB, 1,716 to 1,887 KB). Phones on their side and small phones have their own layout in all eleven languages; only at 568 by 320 four languages (es, fr, id, ru) get the still version. The still pictures are mirrored in Arabic and Urdu, the Earth has its own. Left: stripes at phone sizes, 1920 by 1080 and in the first light, one-time work, pacing by eye, landing at 1.5x |
| Glass, header, menus, sun (15, 23) | in the site, with tests (`tests/test_glass.py`, 13 checks, ten minutes) and `docs/GLASS.md`. The glass follows what moves behind it (`heed` and `followed` in `src/header/echo.js`; it spends at most a quarter of the time on it). An edge 12 px below the rim shows up again 2.0, 3.0 and 3.9 px (red, green, blue) from it, the same in the three engines to a tenth of a pixel. Contrast on the finished pages: words at 1440 by 900 at least 5.3 to 1 (over the film 11.1), the bar at 390 by 844 at least 4.65, the globe icon 3.86. Left: run the checks once more in the three engines since the last repair, the bar at the side of a low window by hand, cost with a slowed processor |
| Inner pages in the new look | in the site; left: the list under "Open points", account and admin pages by eye |
| Page changes: cloud (11), door (10), listing (18) | in the site, checked in the three engines, with tests (`tests/test_passage.py`) and `docs/PASSAGE.md`. The cloud was drawn again with blue air and finer lines, because the first one covered up to 47 % of the screen with strong stripes: now at most 22 % (1920 by 1080), 18 % on a phone; door 19 %, listing 22 %. The picture in the door and the picture on the page lie on each other within 0.02 px in the three engines. Left: cost of door and listing with a slowed processor, comparison |
| Star chart (16) | in the site; left: 60 and more than 85 listings, stripes, forced colours, print, tests |
| The wave (17) | in the site, on wide screens and as a sheet on small ones, with a test (`tests/test_finder.py`) and `docs/FINDER.md`; a press with the processor slowed four times: 33 ms on a phone, 43 ms on a laptop until it is handled, first frame after 57 and 100; stripes at most 3 %; left: 2560 by 1440 |
| The team in orbit (19) and the portrait (20) | in the site, checked in the three engines, with tests (`tests/test_team_page.py`) and `docs/TEAM.md`; a press with the processor slowed four times shows its first frame after about 52 ms on a phone, a turn has no slow step; stripes at most 21 %; left: comparison with the best example |
| 11 languages | nothing is missing any more (`python3 tools/translations.py`). 53 new phrases in each language, made by an AI and not checked by a person; 23 phrases that no page uses any more are gone. The four screens looked at in all ten at 390 by 844 and 1440 by 900 |
| Typefaces | cut to what the site needs (`tools/fonts.py`); the last cut comes when all words are in |
| Tests | follow the new pages except those named under "Open points"; `tests/new_copy.txt` holds the new words so that the tests can be green, although nobody has approved the words yet |
| Docs | `JOURNEY.md` in part, `GLASS.md`, `FINDER.md`, `TEAM.md`, `PASSAGE.md` written; left: the rest of `JOURNEY.md`, `AGENTS.md`, `EDITING.md`, `README.md`, `ANALYTICS.md`, `BACKEND.md` |
| Grid of sizes, frame timings, phone test | not started |
| Review rounds, pull request | not started |

## Tools

- Three engines run here: Chromium (installed), Firefox 155 and WebKit 26.6 from the public Playwright image `mcr.microsoft.com/playwright:v1.63.0-noble` (its layers for Firefox and WebKit unpacked, plus the Ubuntu packages `libgles2 libegl1 libavif16 libenchant-2-2 libevent-2.1-7t64 libgstreamer-plugins-bad1.0-0 libgstreamer-gl1.0-0 libmanette-0.2-0 libwayland-server0`). Start them through Playwright 1.63 with `executablePath`.
- WebKit here is the engine of Safari 26, not Safari on an iPhone. There is no graphics chip: film timings from here say nothing about a phone.

- The workshop: everything that is not meant to be merged (the council's briefs, words and designs, the scroll engine, the glass, the measuring tools) stands on the branch `claude/rebuild-workshop-1798529497`. It has its own history and is never merged. It is deleted when the rebuild is finished.

## The task

The project lead's brief of 28 December 2026, in short. Pull request 16 brought 13 transition ideas and was rolled back: it did things nobody asked for, it was choppy on phones, much of it looked bad, the transitions were rushed until nothing was left of them, and the Liquid Glass was only a blur. The live version is not good enough either: far too much text, and the design is uncreative. The bar is the best sites in the world and everything a modern browser can do. "Good enough" and "works in theory" are failures. Take as many rounds as it needs.

### Hard limits

- Never merge, never deploy, never touch the live Railway service or its database. Open pull requests only.
- Go wild in the pitch, never in the build. New design and new words come from the council; only what is picked gets built. Everywhere else add nothing that was not asked for. If something obvious is missing, ask.
- The logo with its star and the facts stay. The founder's copy may be cut and tightened: keep the meaning, invent nothing. The Report feature stays gone. Leave `fix/pre-merge-wording` alone.
- Only published listings and approved people show in public. Made-up ones belong in tests only.
- No comments in the code. Reasons go into the docs. Never weaken a test.
- Nothing comes across from pull request 16 by default. A piece earns its way back only if it is one of the 13 picks or a bug fix listed below, and only once it beats the live site.

### 1. Main is safe first

Done: pull request 17 takes the merge of 16 back out; its tree is the tree of `351bb64`.

### 2. Find out why it got worse

Run both versions side by side in a real browser, every public page, at 390 by 844 and 1440 by 900: scrolling, speed, layout, finish, how easy it is to read. Every place where the old one wins goes on a list. The work is done when the list is empty.

Already found, nobody asked for these, they stay out: heading fonts without hinting; a taller opening and a bigger picture on Start here on phones; the redesigned filter panel and Compare window of the finder (keep only real fixes); the two-column home team list with smaller faces; different framing of the person, the mountain and the Earth on phones and the changed Knowledge shot (the film changes only if a picked design calls for it); a new background and a sunset strip above the footer on every page; page scripts no longer deferred and a wait of up to 0.9 seconds before a new page shows.

Ask with pictures before keeping: the day's colours on other pages than home, the stamp's new artwork, the page heights, the seven new phrases in ten languages.

Likely reasons for choppy phones, each to be proved or dropped: every move squeezed into about 25 frames (the letter jumps up to 50 pixels in a frame); the film redraws while the whole rest of the home page moves as one huge layer, both from the same script; the film lowers its sharpness only above 21 ms on average, so a phone that misses every fifth frame gets no help, and lowering it resizes the picture in mid-move; blurred glass over the scrolling page is worked out again for every frame; page changes slide masked pictures of whole pages while the new page starts up.

### 3. The council

Four main screens: the opening, Health, Knowledge, Opportunity. They are the four stops of the home film, not pages.

- At least three writers and three independent contractors (subagents), each with their own taste. Each works alone first and brings a complete version of all four screens. Then they tear into each other's work, defend it, steal what is better, and vote. A safe version, or three that look alike, means starting again.
- Words: the opening says what Altiora is in 2 or 3 short sentences. Tone, not final copy: "Project Altiora is a ... project with 3 sectors, led by youth". Never stack adjectives. Home runs to about 580 words today, 320 of them the founder's letter: home becomes a short overview, the full letter stays on About, home keeps enough of it for the Earth to land as its stamp. Health, Knowledge and Opportunity get one idea each, said once. The 15 initiatives (about 880 words) become a name and one plain sentence each, with the detail only for people who open it; a plan never sounds finished.
- The test: a new subagent looks at each screen for five seconds and says what Altiora is, who runs it and what to do next. If it cannot, the screen fails.
- Keep every original word in one file on the branch. Show every cut, before and after. After approval all 11 languages match.
- Design: at least three bold directions for the four screens that have nothing in common. Layout, type, colour and film may be broken. The logo, the 13 picks and the world of sea, dawn, summit, clouds and orbit stay. Show the strongest as moving previews on phone and desktop, and say which one to bet on.

### 4. How it must feel

1. The answer is instant: something visibly moves in the first frame after a scroll, tap or key.
2. The move takes the time it deserves: weight, a start, a middle, a soft landing. The live film takes 1.15 to 2.2 seconds a stage, pull request 16 took about half a second. Start from the live pacing and tune every move by eye.
3. Nobody is ever held: the smallest real scroll completes a move; one gesture is one stage, however hard; a new gesture during a move counts at once, either way, and carries on from where the picture is, with its speed.
4. Nothing is swallowed. In pull request 16 three quick flicks 0.3 to 0.4 seconds apart moved two stages, and a second swipe after 0.25 seconds was missed on phones.
5. Never slime: nothing sticks halfway, slides back, or hangs on how far somebody scrolled. Below the film the scroll belongs to the browser.

### 5. The same everywhere

The same design and quality on phone, tablet, laptop and big screen, in Safari, Chrome and Firefox. Only the layout adapts. If one browser cannot do an effect, find a way that looks the same in all; a fallback is the last resort and is shown next to the others. Phone-only ideas (22, 23) have a match on bigger screens. Proof: a grid of every main screen and every kind of page at 360x800, 390x844, 768x1024, 1440x900, 1920x1080, 2560x1440 in all three browsers.

Smooth at 60Hz on a mid-range phone with the full look: during every move, page change and scroll 99% of frames on time, never two missed in a row. Measure with the processor slowed 4 times at phone size on the finished build, frame timings before and after. Without a real graphics chip film timings mean nothing: say so, prove that each frame does less work, and give a two-minute test with a frame counter for the lead's own phone. The counter never ships. If an effect cannot hold, make it cheaper; if it still cannot, it goes, everywhere.

### 6. Real Liquid Glass

On the header, the menus and the saved listings bar. Edges behind the rim visibly bend and the light splits into red, green and blue at the rim, like a real lens; the middle stays calm and readable. Highlights follow the shape and move. The glass gets thicker as it grows into a menu, and it forms and melts instead of fading. Words keep 4.5 to 1. More contrast and less transparency still give a solid bar. Over the film our own renderer draws the glass, so it works everywhere. Over page content Chrome can bend the backdrop, Safari and Firefox only blur it (WebKit bug 245510), so Safari decides the design: for example only things we draw ourselves pass behind the bar. If it cannot be done, show the closest match side by side and say what is missing next to Apple's. If glass and smoothness fight, smoothness wins while things move and the glass shows its full quality at rest, in every browser alike.

### 7. The 13 picks

Finish one completely before the next. Each has to be better than the lab (the test page with the first sketches of all 23 ideas), better than pull request 16, better than not having it, and at home in the picked design.

- Home: 21 First light (`first-light`): night to dawn once per visit, faster than 1.6 seconds, never a blink. 7 The planet is the stamp (`earth-post`): the Earth leaves the film and lands as the stamp on the letter. 9 The day goes by (`day-goes-by`): night to day obvious as you go down the page. 22 Thumb on the film (`thumb-film`, phone): the film follows the thumb, and letting go always finishes the move.
- Getting around: 10 The door (`card-door`): a pressed card opens into its page, Back folds it into the same card. 11 Every page has a height (`altitude`): rise or sink through cloud between pages; never reads as a fact about us. 15 One sun (`quiet-header`): one small sun marks where you are, no ghosting, no stretching. 23 Pocket horizon (`pocket-sheet`, phone): the menu at the bottom with the sun; never covers content.
- Opportunities: 16 Look up (`star-search`): a real constellation of listings, beautiful and not tiny dots, with a big search, on this page only. 17 Sifted by the tide (`tide-filter`): filters send a wave through the list. 18 It opens where it lies (`unfold-listing`): a listing opens out of its card and folds back.
- Team: 19 The team in orbit (`orbits`): the real faces, grouped by the groups the Team page already has. 20 The portrait steps out (`portrait-grow`): the portrait travels into the profile; half built in `250463d`.

Never more than one small sun on screen.

Bugs of the live version to fix along the way: the logo on inner pages opens Health, not the top of the home page. With reduced motion, header links stop about 99 pixels early, `/#opportunity` sometimes lands too far down, and nothing marks the current stage. The home team list and the finder's filters catch the scroll wheel.

### 8. Judge it against the best

Study the best sites first (Apple's own pages, this year's award winners such as Oryzo AI, The Renaissance Edition, Floema, Indigo Laboratory): timing, weight, detail, phones. Take the standard, not their design or code. For every main screen and pick put ours next to the best example, in motion, and say which is better and why. While theirs is better it is not done.

### 9. Rounds

Build one pick, look at frames from the middle of the move, make it hold section 5, compare it, polish it. Then subagents that did not write the code attack all of it, old and new: feel, looks, creativity, words, the grid, glass, every page in all 11 languages, keyboard, reduced motion, no WebGL, page weight under 150 KB, the code. Each finding is reproduced, fixed and rechecked by a different subagent. Start again until a full round finds nothing real and the list from section 2 is empty.

### 10. Prove it, in one pull request

Old, 16 and new side by side for every page at both sizes with frames from the middle of each move; the five feel rules and the frame timings before and after; the grid; glass close-ups over the film and over a page in each browser; what the council pitched, what lost and why; every cut word before and after; every pick: what changed, what it was compared with, who won; everything that differs from the live site and which request it answers (no request: take it out); the full test run, all green, and what each round found; what could not be proved, plainly (real phones, Safari, Firefox); questions. Update docs and tests, `tests/new_copy.txt` too once the words are approved. Ask before putting it on the separate test page.

## Standing answers

- Do not stop on a question while any work is left. Take the option you would recommend, write it down here with its reason, carry on, and put all questions together in the pull request.
- The design pick: show the directions as soon as they are ready, then start building the one the council voted for. Keep the other previews, and build so that switching stays possible.
- "Nonprofit" is not confirmed: leave the word out, call Altiora a project, list it as an open question.
- Find the worst parts of the live site yourself, and let the council surprise.
- Cut copy, and the things to ask about with pictures: go ahead on the branch, show before and after in the pull request.
- What still waits for the lead: every merge, any deploy, the live service and database, putting it on the test page, and facts only the lead knows.

## What made 16 worse

Measured at 390 by 844 with the processor slowed 4 times, the film drawn tiny so that the software graphics here do not count.

| Suspected cause | Result |
|---|---|
| Moves squeezed into about 25 frames | Proved. The letter moves at most 25 px (phone) and 27 px (desktop) in one 60 Hz frame live, 43 and 52 px in 16. |
| The letter slides as one huge layer while the film redraws | Proved. Opportunity to the letter: 1 late frame live, 14 in 16, so nearly the whole slide ran at half speed. |
| Sharpness lowered only above 21 ms on average, and in the middle of a move | Proved from the code, in both versions (`slow > 21` in `journey.js`). |
| Glass over the scrolling page worked out for every frame | Not on the processor (100 % of frames in both versions). The graphics cost cannot be measured here. |
| Page changes slide masked pictures of whole pages | Proved. Tap to the first frame of the new page: 121 to 129 ms live, 200 to 286 ms in 16, then up to 8 late frames of about 26. |
| Found too: the next stage's pictures are decoded and handed over at the end of a move | 3 or 4 blocks of 60 to 107 ms. Live they fall after the move, in 16 partly inside it. |

Where the live version wins by eye. This list is the work; it is done when it is empty:

1. Every page of 16 changes colour on the way down and ends in 380 to 500 px of empty sunset. Live: calm paper, one band, a crisp footer.
2. The page colours of 16 look accidental (Privacy blue, Contact orange).
3. Phone: the Menu button of 16 covers words on nearly every page.
4. Phone: the top bar of 16 lost its glass; words slide under the bare logo.
5. Opportunities on desktop: the first listing of 16 stands a whole screen lower.
6. Team: 16 hides what a person does behind a press; names crowd each other on a phone.
7. Home on a phone: the picture of 16 touches the words.
8. Home, team: two columns of small names against one clear list.
9. The moves of 16 are over before anybody can see them.
10. Page changes of 16 answer later and drop frames.

Wrong in both: the header over a page that is half dark picture, half light paper (What we do, programme pages at 1440): the words over the dark half are grey on grey.

## The council's words

Three writers worked alone, then on each other's text, then voted (nobody for their own first). "Desk" won two of three. Every design uses exactly these; sizes and line breaks belong to the designer. They still need the approval of the lead and the founder.

- **Opening:** "Young people run Project Altiora." "It is an education project with three sectors:" and the three links Health, Knowledge, Opportunity.
- **Health:** "Brain cancer comes with hard words." "Anxiety comes with silence." "Young people are putting both into plain words." Links "Read the plans" (`/programmes/#health`) and "Need help now?" (`/help/`, as easy to see).
- **Knowledge:** "Money comes without instructions." "So does AI." "Young people are writing them." Link "Read the course plan" (`/programmes/financial-digital-literacy/`).
- **Opportunity:** "“Free” comes with small print." "Young people print it large." "Scholarships, competitions, internships: one at a time." The only solid button, "Open the list" (`/opportunities/`). With an empty list it becomes "How we check".

The extract of the letter for the home page, the overview lines and the 15 initiatives in one sentence each are in `council/writers/desk.md` on the workshop branch.

### The five-second test

Each time a new subagent saw one picture of one screen for five seconds and said what Altiora is, who runs it and what to do next.

| Round | Opening | Health, Knowledge, Opportunity |
|---|---|---|
| The council's words as they were | passed | failed: nobody could say who runs it. "Young people are putting both into plain words" reads like something about young people, not about who is behind the site |
| "Our young team is putting ..." instead | not repeated | failed again |
| A small line at the name in the header, "an education project run by young people" | not needed | passed |
| The same line as built, on the phone, with the sector's name no longer standing twice | not needed | passed |

So the council's words stay and the line is new. It shows only on the three screens that need it. What the testers found odd although they passed: "Read the plans" (which plans?), and the tiny writing round the globe cannot be read at a glance.

## The council's designs

Four designers built all four screens alone, with the same words. Then each attacked the other three, answered the attacks on their own, named what they would steal, and put all four in order. Nobody could put themselves first. Sum of the places, lower is better:

| Design | Idea | Places | Sum |
|---|---|---|---|
| **The engraving** | Everything is cut in lines, like a banknote. One sun climbs through all four screens; the wave rears up and becomes the person, one coral line leads through the dive into the mountain, the mountain shrinks onto a small planet that becomes the Earth | 1, 1, 1, and 2 from its own maker | **5** |
| The right place to stand | Seven huge letters in the sea read "Altiora" only from the first screen | 1, 2, 2, 2 | 7 |
| One take | Photographic; the sun never moves, the horizon bends round it | 3, 3, 4, 4 | 14 |
| The paperweight | One ball on one table that is sea, coral, stone with a summit, and the Earth with a lamp inside | 3, 3, 4, 4 | 14 |

The engraving is built. The film stands behind a small interface (`draw(state)`, `fit(state)`), so another design can still take its place.

What the round asked of the engraving, to be checked before it counts as finished:

- **The dive from Health to Knowledge must never be a screen full of stripes.** Strong stripes over most of the screen can set off seizures in people with photosensitive epilepsy, and this screen is about the brain. Broadcasters allow clearly visible stripes on about a quarter of the screen when they swing or turn round, 40 % when they drift. Rule here: **never more than 25 % of the screen strongly striped, at any position of the film, at any size, and no large area going dark, light, dark within a move.** Measured with `tools/pattern.py` on the workshop branch (stripes of 1.2 to 9 lines per degree, strong contrast): the first version had up to 94 % in the dive, a new tone curve brought it to 8 to 29 %. This is a measurement, not a clinical test.
- A headscarf cut from the same wave in place of the long hair, because many patients lose theirs. Open eyes, a clean cheek, no block of coral at the neck, the shoulders inside the picture on small phones.
- The same person, small, on the summit. One bank of clouds with a body, for rising through (pick 11).
- A third fewer lines in sky and sea, so that shrunken pictures do not ripple.
- With reduced motion no dive at all.
- Photographs of the team stay whole photographs. Only what surrounds them is engraved.
- The sky behind the constellation (pick 16) has no lines behind its stars.

## The scroll engine

A position on the film follows a target like a heavy thing on a spring that never swings past it. Every push moves the target by one stage at once, and the spring carries on from where the picture is with the speed it has. One stage takes 1.6 seconds (Opportunity 2.2), half of the way is done after 0.47, 90 % after 0.98; the first frame after a push already moves. Wheel, trackpad, touch and keys only turn gestures into pushes. In the kit's test page (`kit/tools/try.js` on the workshop branch) one notch moves one stage, two notches 0.32 seconds apart two, a hard spin one, a 30 px swipe one, two swipes 0.25 seconds apart two, one huge swipe one.

In the real page the film lies over the page like a lid (`kit/lid.js` on the workshop branch, 29 cases with real gestures in `kit/try-lid.js`: all fine in Chromium, all that can be driven there fine in WebKit and Firefox). It is a fixed layer and takes no room in the page. Positions 0 to 3 are the four screens, 4 is the page: the letter lies in its place underneath while the film dissolves over it, so no large layer is pushed about. After that the browser scrolls, and nothing listens in. A new gesture up at the top of the page brings the film back. Anything that wants something in the page while the film lies on it (search in the page, a link, the keyboard, a screen reader) lifts the lid at once. Without WebGL, without JavaScript, with reduced motion and where the words do not fit, the four screens are an ordinary page with still pictures.

Do not use `overscroll-behavior` on the page: WebKit then stops scrolling with the wheel.

Flicks of a trackpad, played 1,500 times each with the finger resting 30 to 90 ms between them: two to four flicks 240 to 300 ms apart are counted right in 99.9 % of the runs with smooth events, 95.4 % when the events come in pairs, 90.7 % with a page that stutters by 33 ms; 300 to 400 ms apart 99.9, 97.3 and 95.5 %. One flick of any shape is always one stage (22,000 of 22,000). When every flick lands straight on the glide of the one before, without any rest, fewer are told apart: 76.6 % (240 to 300 ms), 91.3 % (300 to 400 ms), 96.3 % (400 to 700 ms). No real trackpad has been tried.

Found and mended on 30 December: a mouse wheel that runs on by itself for seconds counted as two to eight pushes (one stage in only 78 of 700 spins, now in 2,987 of 3,000); a swipe back early in a move could run two stages; a swipe that reaches the page as one single step was lost; the words of a stage that is only passed flashed by. After the first sign of a hand (pointer, key, wheel, focus, scroll) the rest of the film is fetched; `altioraStage.ready` is true only after that.

## The glass

Safari and Firefox cannot bend what lies behind an element, so the page's own strip behind the bar is drawn a second time into a small canvas and seen through a lens that we compute ourselves (`glass/` on the workshop branch):

- `echo.js` redraws the page in strips of 128 px: backgrounds, borders, gradients, pictures, text, inline drawings. Mean difference to the real page in the three engines 0.1 to 3.7 of 255.
- `lens.js` bends that strip like a thick slab with a round edge, splits the light into red, green and blue at the rim, keeps the middle calm, and can melt a second shape into the first (the menu that grows out of the bar).
- `glass.js` runs it: every word decides by itself whether it is dark or light, menus grow out of the bar and melt back, the glass forms by bending more and more, and it runs only while something changes.
- The same lens runs inside the film's own picture (`createFilmLens`), so it bends there too without a second canvas.

Contrast, worked out for 1,331 colours behind the glass: never under 4.68 to 1 for dark words and 5.06 for light ones. All eleven languages are redrawn correctly in the three engines, Urdu included (its letters need a canvas that stands in the page and carries the page's language). Cost: a strip of 128 px takes about 5 ms to redraw with the processor slowed four times, the first frame of an opening menu 11 ms on a phone and 15 ms at 1440. What the graphics chip of a real phone needs cannot be measured here.

### The header (picks 15 and 23)

- No word in the header ever moves. Going down, the glass pinches in the middle and breaks into two drops, one round the logo and one round the menu; back at the top it flows together again.
- The sun is a half disc on the lower edge of the glass, under the name of the place where the visitor is. It lights the glass around it. It can be pulled along the edge; letting go opens the place above it. On the home page it is the thumb's handle on the film.
- On phones the logo stands at the top of the page and the bar at the bottom of the screen. It names the place and holds the menu, which grows upwards out of it. Going down, the glass draws together around the word Menu, which stays where it is.
- Without the script the bar is a plain one and the menu a plain sheet.

- Tablets and phones held sideways use the phone's bar at the bottom. Lines in the open menu near the bending rim keep at least 5.9 to 1.
- The saved bar forms out of a drop in 0.42 seconds and melts in 0.26.
- An open menu keeps its glass when the window changes its size.

What browsers allow, checked again on 29 December: WebKit's bug 245510 is still open (patches are under review). Chrome 157 can draw live page content into a canvas, Safari and Firefox cannot. So the page's own painter stays the way that looks the same everywhere.

Still open: the logo of the phone layout over dark pictures, the sun beside the current entry in the open menu, the saved bar standing above the phone's bar, room for the bar at the end of a page, the solid bar for more contrast, tests, and the move into the site. The glass must not count in the first load of an inner page (17 to 18 KB compressed against 8.5 KB of the live one).

### Changing pages (picks 10 and 11, later 18 and 20)

Decided on 30 December. Firefox has no page transitions between two documents, and a real page load freezes the picture for 100 to 250 ms in the middle of the move, lets the glass flicker and starts the film again. So the next page is **fetched and put into the same document while a cover lies over the whole window**, the same way in the three engines. The glass header stays and its sun glides to the new place.

- It is only an extra. Links stay links. The browser loads the page itself with reduced motion, without the script, for another language, for forms, accounts and the admin area, for new tabs and downloads, after a deploy in between, and whenever a page takes too long or anything goes wrong.
- `src/passage/`: `passage.js` (links, history, fetching, the swap, the header), `cloud.js` (pick 11), `door.js` (pick 10). Loaded after the page, when the browser is idle.
- A page that is left is parked with everything in it (scroll position, filled-in fields, the film), so Back shows it at once and as it was, like the browser's own memory. The help page is always fresh because it promises to keep no choice, the team page because someone may have been taken down.
- Page-wide listeners hang on `leaf`, an abort controller for each page. A parked page's handlers look whether they still stand in the document.
- Under the cover: title, description, address for sharing, colours, styles, `main`, footer, scripts, header links, scroll position, focus on a hidden line that names the new page.
- **The cloud:** one bank of engraved cumulus, heads on top, flat underside below. Going up it comes down over the page, underside first, and falls away below; going down the other way round. Rush in, drift for as long as the new page needs, come out with a soft landing. Pages and words never move. A second press counts at once, Back during the move plays it backwards.
- **The heights** stand in one list for approval and show only on a scale like the margin of an old engraved chart, only while the cloud passes.
- **The door:** the card's paper grows to the whole window while its print travels to its place at the head of the page; then the words fade in, standing still. Back folds it into the same card.
- The glass sees the cover too: its picture is laid into the lens as one more layer.

### Open points from the checks (30 December)

- With data saving at 1440 every inner page was 1,066 px too wide after the window shrinks to 320 (perhaps gone since the glass keeps inside the window: check).
- In forced colours at 390 the languages in the menu cannot be opened by the check; the search box on Start here and the smallest tick box in the finder with the saved bar are not clear enough at 1440.
- One Bengali link in the footer is too small to hit.
- Not run since the pages changed: `tests/test_light_pages.py` (the two that open every page), `tests/every_page.js` (its Team part), `tests/test_every_language.py`, `tests/test_languages.py`. The failures of the listing editor and the signed-in pages in an older run have not been read yet.
- Weight, measured with 13 people and 39 listings and the glass counted: at most 144 KB (`/hi/opportunities/`); weigh again.

### Found and mended on 30 December, evening

- The words in the bar could keep the colour that suited the picture before, when the graphics chip answered very late (2 of 6 times with an answer 2.6 seconds late, now 0 of 6). The glass now rests only after it has read the picture it rests on.
- The picture in the door lay up to 1.4 px beside the picture of the page in Safari's engine and 0.6 px in Firefox. Both boxes are whole pixels now, and the prints are aligned to their corner.
- In Safari's engine Back put the Arabic Team page 16 px too high, because the page's own script lays it out afterwards. The place is set once more after the scripts.

## Decisions

- 29 December 2026: work on this branch starts from `351bb64` plus the two-step commit. Before the pull request, the branch of pull request 18 (which holds main with 16 taken out) is merged in, so that merging in any order never brings 16 back.

## Questions for the pull request

- The translations say "founder" in the feminine in Russian, French, Spanish, Portuguese and Arabic, exactly as the live version does. Is that right?
- `https://www.projectaltiora.org` cannot be reached from here, `https://projectaltiora.org` can. Does the address with www work for visitors?
- The small line under the name on three of the four screens, "an education project run by young people", is new. Without it nobody could say after five seconds who runs Altiora. Is it right in your words?
- Is Altiora registered as a nonprofit? The word is left out until this is confirmed.
- On 29 December the public list held two listings, one closing on 31 December and one on 4 January. From 5 January nothing on it may be open while the Opportunity screen speaks of scholarships, competitions and internships. The button then says "How we check"; are new listings on the way?
- "Money doesn't come with instructions" stands in a newspaper column of 2022. "Money comes without instructions" is close to it. Keep it?
- Which of the four directions? The engraving is built because the council voted for it.
- The engraving has a loupe: press and hold on the last screen and the fine lines turn out to be tiny writing. On a phone it competes with the thumb on the film (pick 22). Keep it?
- The initiatives keep their own names. A writer proposed plainer ones for 14 of the 15; they are on the workshop branch if wanted.
- The help page lists no services yet, and the volunteer page says Altiora takes no volunteers. Both are linked from the new screens only where that is said openly.
- Today's Opportunity screen names an interview series and a literary magazine that are not among the 15 initiatives. The new words leave them out.
