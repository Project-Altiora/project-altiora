# Directing the home page

The home page opens with one continuous engraving, cut in lines like a banknote, with four places where it stops: the opening, Health,
Knowledge and Opportunity. One sun climbs through all four. The sea rears up into a wave, the wave becomes the scarf of a person, one
coral line leads out of that scarf into a mountain, the mountain sinks onto a small round planet, and the planet is the Earth. One push
further the Earth leaves the picture, flies down the page and lands as the stamp on the founder's letter. There is no video file: the
picture is drawn live.

It replaced the photographic film of 22 December 2026. The project lead asked for it in the brief of 28 December, a council of writers and
designers chose the words and the design, and `docs/WORDS.md` keeps every sentence that was cut.

## Where things are

| File | What it holds |
|---|---|
| `content/home.json` | Every word that only the home page shows, and the founder's letter |
| `src/home.html` | The page: header, four scenes of text, the letter, What we do, two large links (opportunities, help), Team, footer |
| `src/journey/home.css` | Layout and type of the home page |
| `src/letter.css` | The letter: paper, stamp, frame. The About page loads it as a style sheet of its own |
| `src/journey/first.js` | Runs in the head: sends old addresses on, decides between the film and the still version, and whether the visit opens at night |
| `src/journey/motion.js` | The movement from stage to stage, and how a wheel, a trackpad or a finger is understood |
| `src/journey/lid.js` | The film as a lid on the page: gestures, keys, addresses, focus, the words' light, when it may rest |
| `src/journey/start.js` | The pace of each move, the colours under the picture, fitting the words, the still version's part |
| `src/journey/engraving.js`, `shader.js`, `gl.js`, `maths.js` | The drawing (WebGL 2) |
| `src/journey/dawn.js` | First light |
| `src/media/home/film/` | The plates (`.bin`, `.webp`), the stills, the prints for the cards |
| `src/media/home/sky/` | The engraved bands below the film: night, blue hour, dawn, sea, and the star chart of the finder |
| `tools/stills.js`, `tools/trace.py` | Make the stills and the prints from the film |
| `tools/engrave.py` | Cuts the bands |
| `tools/fonts.py` | Cuts the typefaces to the letters the site needs |

`build.py` (`build_home`) puts `maths`, `motion`, `lid` and `start` into the page itself, so that the very first gesture already counts,
and the drawing into a script of its own that is fetched afterwards.

## The five rules of the scroll

They are the project lead's, and `tests/film_feel.js` and `tests/journey_browser.js` check them.

1. **The answer is instant.** Something moves in the first frame after a scroll, a tap or a key.
2. **A move takes the time it deserves.** It has weight, a start, a middle and a soft landing.
3. **Nobody is held.** The smallest real scroll completes a move. One gesture is one stage, however hard. A new gesture during a move
   counts at once, either way, and carries on from where the picture is, with its speed.
4. **Nothing is swallowed.**
5. **Never slime.** Nothing sticks halfway, slides back, or hangs on how far somebody scrolled. Below the film the scroll belongs to the
   browser.

### The movement

`x` says where the film is: 0 opening, 1 Health, 2 Knowledge, 3 Opportunity, 4 the page. It is pulled towards its goal like something heavy
on a spring that never swings past it (`createMotion`). A push only moves the goal by one; the picture carries on from where it is with
the speed it has. That one rule makes a move interruptible, reversible and faster for the impatient, without a special case.

`FORWARD` and `BACK` in `start.js` are the seconds until a move is as good as finished. Half of the way is done after about a quarter of
that, so nobody waits for the last hair. A way over several stages takes 30 % longer for each stage more, and the stages it passes keep
their words dark.

### Telling gestures apart

A wheel or a trackpad sends hundreds of numbers and never says where one gesture ends. `createWheel` tells them apart:

- A mouse wheel has notches. A pause of 0.17 seconds ends a gesture; a wheel that spins on by itself for seconds is still one.
- A trackpad goes on gliding after the finger has left it. A new flick shows itself by a rise against that dying glide, by a pause, or by
  a change of direction. Played back 1,500 times each with a short rest of the finger between them, two to four flicks 0.24 to 0.3
  seconds apart are counted right in 99.9 % of the runs with even events and 90.7 % on a page that stutters. When every flick lands
  straight on the glide of the last one, without any rest, it is 77 % that close together and 96 % from 0.4 seconds on.
- Whoever goes on turning without a pause moves on, one stage at a time, once each stage has arrived.
- A finger moves the film directly (`createThumb`), at most one stage. Letting go always finishes the move, in the direction of the
  finger. The small sun in the header does the same for a mouse (`docs/GLASS.md`).

These are played gestures. No real trackpad and no real phone has been tried here.

### Lid and page

The film is a fixed layer over the page and takes no room in it. The page lies still underneath. On the last move the paper of the film
dissolves and the letter is simply there, so no large layer is pushed about. From then on the browser scrolls, and nothing listens in. A
new upward gesture at the very top brings the film back; a gesture that began lower down belongs to the page and ends at its top.

Whatever wants something in the page while the film lies on it lifts the lid at once: the browser's search, a link, the scroll bar, the
Tab key, a screen reader. Focus in one of the scenes brings the film to that stage. Every stage has its address (`#health`), kept in the
history without adding entries for scrolling. Pinch zoom, sideways scrolling and the wheel with Ctrl are left to the browser.

While nothing moves, nothing is drawn. After a move the hem and the water settle for at most two seconds.

## The picture

`engraving.js` works out for a position where everything stands (`look`), and the shader draws the lines. The four moves are four small
programs (`plate` 0 to 3 in `shader.js`), the first light a fifth, so no frame pays for a move it does not show.

- **The lines are the light.** They swell where it is dark and thin out where it is light. The spacing is fixed in pixels for each
  screen (`L.pitch`), so the picture looks cut for that screen.
- The plates hold directions and tones, not finished lines: `wave`, `person`, `mountain`, with `face-lines` for the finer hand in the
  face, and the Earth's land and light. The mountain and the Earth are traced from the layers of the old film; the wave, the person and
  the climber are drawn new. The person wears a scarf cut from the same wave, because many people with brain cancer lose their hair. They
  are the same person, small, on the summit.
- **The plates cannot be cut again from this repository.** They were drawn once, by hand and by scripts that are not kept here. Replace a
  plate as a whole, in the same size and position.
- A wide window shows more than the wave's plate holds. Past its edge the shader follows every line back to where the plate still knows
  it (`trail` in `shader.js`), so the back of the wave runs out as a swell instead of breaking off level.
- On wide screens the summit goes as high as the header leaves room for the climber: the mountain first gets smaller, then sinks into
  the clouds. Only words that show keep the lines away; a closed list in the header has places too, and once tore a hole into the summit
  (`summit` in `tests/journey_browser.js`).
- Everything has a second layout for tall screens (`isTall`, narrower than 0.95 times its height) and is mirrored for Arabic and Urdu,
  except the Earth: Africa may not be back to front.
- Round the globe, as the line that follows its lower edge, runs tiny writing: the words of the four screens, in the visitor's language
  (`inscribe`). Pressing and holding on the Earth shows them through a loupe.
- The quiet place behind the words (`hush`) is worked out from the words themselves, so it fits every language.
- The clouds between Knowledge and Opportunity are drawn once in small slices while the film rests (`billow`).

### Stripes

Strong regular stripes over much of a screen can set off seizures in people with photosensitive epilepsy, and one of these screens is about
the brain. The rule: **never more than 25 % of the screen strongly striped, at any position of the film, and no large area that turns
dark, light and dark again within a move.** It follows what broadcasters keep to. This is a measurement and not a medical test.

How it is measured: the picture alone, without words or header, is cut into windows two degrees wide as the eye sees them. A window counts
when one regular pattern of 1.2 to 9 lines a degree holds more than a quarter of what changes in it, with more than 20 candelas between
light and dark. A computer screen counts as 46 pixels a degree (55 cm away), a phone as 29 (30 cm away).

| Window | Most of the screen striped, over the whole film | in first light |
| --- | --- | --- |
| 1440 by 900 | 26 % with the words counted in, 14 % in the two hardest moves without them | 11 % |
| 1920 by 1080 and 2560 by 1440 | 21 % | 16 % |
| 768 by 1024 and 1024 by 768 | 20 % | |
| 390 by 844 | 17 % as a phone is held (21 % if it stood as far away as a computer) | 20 % |
| 360 by 640 | 14 % as a phone is held (26 % at one moment if it stood as far away as a computer) | |
| 844 by 390 | 9 % as a phone is held (23 %) | |

Three moves needed help. The dive from Health to Knowledge once covered 94 % of the screen: `melt` and `thin` in the shader brought it down.
On tall windows the folds of the scarf close as the dive begins (`shut`, `fold`), and the band in which the night opens round the Earth is
narrower (`slit`). Measure again after every change of spacing, tone or path, on tall windows too.

### First light

A visit that begins on the home page opens at night, and the dawn spreads from the sun as a growing circle: 1.3 seconds, once per visit
(`dawn.js`). The words can be read from the first moment: for that time they exist twice, pale on the dark side and dark on the light one,
cut along the same circle. Coming back from another page, a reload, a link to a stage and the still version skip it. Nothing is stored
for it: the history and the page one comes from say enough.

### The planet is the stamp

On the last move the Earth shrinks, turns and flies on an arc to the printed frame of the stamp on the letter. When it arrives, its last
picture is copied into the page (`land`), exactly on the pixels where the film showed it, and the film is empty. The postmark is pressed on
it. A push back up starts from the same picture.

## The day goes by

The page goes on where the Earth came from, at night, and the day comes up on the way down: the letter by night, What we do in the blue
hour, the two large links at dawn, Team in the peach of the morning, and at the foot the sun on the horizon of an engraved sea that thickens into
ink. The bands between the colours are lines, not blurs (`tools/engrave.py`). The colours belong to the places on the page and not to a
clock or to the scroll, so nothing has to be worked out while somebody scrolls. The small sun of the header has set by then: there is
never a second one in sight.

Every other page stays on calm paper. Its head has the colour of its sector and its foot is ink.

## The words

- They never move with the picture. They stand still and fade.
- `fitWords` in `start.js` makes the words of one stage smaller, by up to half, until they fit the space the picture leaves them. If they do
  not fit even then, the page becomes the still version for good. With all eleven languages at 24 sizes this happens at 568 by 320 only, in
  Spanish, French, Indonesian and Russian, and for somebody on a small screen who has set much wider letters and lines.
- Health, Knowledge and Opportunity carry the line "an education project run by young people" under the name in the header. Without it
  nobody who saw only that screen for five seconds could say who is behind the site.
- When a typeface arrives late or somebody sets wider letters, the film lays itself around the words again.

## Loading

The page shows its words and the colour of the first scene at once. The first two plates come next, the others only after the first sign
of a hand (a pointer, a finger, a key, a scroll): 325 KB before that, 635 KB with the whole film, on a phone and on a computer alike. The
pictures further down the page wait for the same sign.

A plate that is lost is asked for three times. A move never waits: if its plate is not there yet, its lines come in as soon as it is. If the
script or the graphics are lost for good, the page becomes the still version; a lost graphics context is started again up to three times.
On a page change the film goes to sleep and stands where it was on return (`docs/PASSAGE.md`).

`altioraStage` in the browser's console helps when looking at the film: `altioraStage.seek(1.4)` freezes it at a position,
`altioraStage.free()` lets it go, `altioraStage.go(2)` travels.

## The still version

Reduced motion, data saving, no WebGL 2 and no JavaScript all get the same page as four settled pictures with their words, one under the
other. Keep it complete. The pictures are frames of the film (`still-*.avif`, `.webp`), mirrored in Arabic and Urdu; the Earth has its own
there.

## The prints and the stills

`node tools/stills.js [part of a name]` plays the built film in a browser and photographs it: the stills as pictures, the prints of the
cards (`print-*.svg`) as lines. Then run `python3 build.py`. It needs Playwright, and for the prints Python with numpy, Pillow and
contourpy; set `PYTHON` to that Python. The site and the build need none of it. The globe of the Team page (`print-globe.svg`) is cut out of
the print of the Earth in the same step.

One wide still serves all eleven languages. So the tool first opens the page without the film in every language at five widths, notes
which part of the picture a word ever covers, and keeps that part and the strip beside it empty; everything else stays whole. After new
words or a new translation, make the stills again. `printed` in `tests/journey_browser.js` says when a word over a still no longer stands
out (4.5 to 1). On tall screens the words stand above the picture.

The prints are lines because a photograph of an engraving blurs or shimmers at every size but its own, and because they weigh less: 12 to
38 KB for a picture that is sharp from a thumbnail to a whole screen. A page change draws them on a canvas, and there every browser has
its own way with parts of pixels; `docs/PASSAGE.md` says what follows from that.

Change the direction, a colour or a plate, and the stills and prints have to be made again, or the still jumps when the film replaces it.

## The typefaces

Headings are Noto Serif Display in one weight and width, text is Instrument Sans. `python3 tools/fonts.py <folder of the whole files>` cuts
each into the everyday letters and a rarer part, which a browser fetches only when a page needs it, and prints the `unicode-range` lines
for the style sheets. The whole files are in the repository's history (`git show b644c66:src/media/fonts/…`). The hinting stays in the
files: without it headings are rougher on Windows. **A new word in any language may need a letter that was cut away: run the tool again
when words change** (`tests/test_new_copy.py` and the pages in the language tell). Instrument Sans has no Cyrillic, so Russian text is
Arial.

## Changing things

- **Words:** `content/home.json`, then `python3 build.py`, then the ten other languages (`python3 tools/translations.py` says what is
  missing). `tests/new_copy.txt` holds the approved words and has to change with them.
- **The letter:** the home page shows its beginning (`letter.home`), the About page all of it. `README.md` says how to add the founder's
  picture.
- **The team:** drawn by `people()` in `altiora/home.py` from the approved profiles, each person once, in the order set in the admin area.
  With nobody published there is no such part.
- **The pace of a move:** `FORWARD` and `BACK` in `start.js`. Look at it at 1440 by 900 and 390 by 844, both ways, slowly and in a hurry.

## Checking it

`python3 -m unittest tests.test_journey` runs the page in a browser. Among other things it checks: one gesture is one stage whatever its
shape; a push in the middle of a move, either way; that something moves in the first frame; that below the film the page scrolls like any
page; keyboard, Tab and addresses; that every language fits at fifteen sizes; that every word has 4.5 to 1 against the picture behind it;
what is fetched before and after the first sign of a hand; lost files; lost graphics; first light; the landing of the stamp, pixel by
pixel; and the still version. `node tests/film_feel.js` plays thousands of gestures into the engine alone, in two seconds.
