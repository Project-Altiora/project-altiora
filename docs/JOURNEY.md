# Directing the home page (V7)

The home page is one continuous film, led by scrolling, with four places where it stops: the hero, Health, Knowledge and Opportunity. There is no video file. The film is drawn live from layers (sky, sea, person, mountain, clouds, Earth), and the drawing depends only on how far the page is scrolled. That is why it runs backwards exactly as it runs forwards, and why a visitor who stops sees a still, finished frame.

## Where things are

| File | What it holds |
|---|---|
| `content/home.json` | Every word that only the home page shows, and the founder's letter. |
| `src/home.html` | The page: header, four scenes of text, the founder's letter, What we do, Our global reach, Team, footer. |
| `src/journey/home.css` | Layout and type, for wide and tall screens. |
| `src/letter.css` | The founder's letter: paper, tape, stamp and picture frame. The About page loads it as a stylesheet of its own. |
| `src/journey/first.js` | Runs in the head. Sends old addresses on and decides between the film and the still version. |
| `src/journey/story.js` | The direction: where the camera, person, mountain, sun, clouds and Earth are at each moment, the list of shots with the pictures each one needs, and the place where the header turns dark (`NIGHTFALL`). |
| `src/journey/film.js` | The drawing (WebGL 2): how the layers are lit and combined, and how the header's glass bends them. |
| `src/journey/loading.js` | What is fetched, and when, and the narrow pictures for phones. |
| `src/journey/journey.js` | Scrolling: one stage for each push, the timed trips between stages, header links, keyboard, history. |
| `src/header/` | The header's glass and its styles, shared with every other page (`docs/GLASS.md`). |
| `src/journey/plates.json` | Measured positions of the seven Earth pictures, and the stars. |
| `src/media/home/film/` | The layers, the eight stills, the card and team pictures, the line globe. |
| `tools/stills.js` | Renders the eight stills from the film, and cuts the narrow pictures for phones (only those with `--cuts`). |

`build.py` (`build_home`) joins `src/header/glass.js`, `story.js`, `film.js`, `loading.js` and `journey.js` into one fingerprinted script.

## The film's time

Position `p` runs from 0 to 3: hero 0, Health 1, Knowledge 2, Opportunity 3. `story.js` receives `p` and nothing else that changes while the page is open, so keep it that way: no clocks and no randomness. The page is measured in screen heights. `REST` in `journey.js` gives the four resting places (0, 1.35, 3.35 and 6 screens) and `place()` turns screens into `p`.

`place()` is not a straight line. Between two resting places it gives each part of the film scroll distance in proportion to how much the picture changes there, measured frame by frame at 1440 by 900 and 390 by 844. Without that, the climb lingers inside the cloud and then bursts out of it. `flow` is the same measurement written against `p`, and every trip uses it. If you change what happens in a shot, the pace changes with it: scroll through at an even speed, look for a place that lingers or rushes, and move the keys of both tracks there.

| Shot | `p` | What happens |
|---|---|---|
| `shore` | 0 to 1 | The camera comes in from the empty sea to the person. |
| `restage` | 1 to 2 | Person to mountain in one take. The camera pulls back, the sun goes behind the head, the shoulders give way to a dark ridge, the ridge becomes the summit and daylight comes down it. |
| `climb` | 2 to 2.2 | The camera rises into the cloud bank. |
| `above` | 2.2 to 2.57 | Out above the cloud sea. The horizon starts to bend and the summit sinks into the cloud. |
| `deck` | 2.57 to 2.76 | The clouds open over the Earth. |
| `orbit` | 2.76 to 3 | Out to the whole planet, with the sun on its edge. |

`SHOTS` in `story.js` holds these places. The film and the loading both read them there.

Things that hold it together:

- The sun is one object through the whole film. Every shot starts with the sun where the last one left it. If you move it in one shot, move it in the next.
- Two shots must draw the same picture where they meet: same horizon, same curve, same glow. If something starts before the join, both must draw it. `node tests/handover_browser.js` compares both sides of every join and looks for any frame that jumps.
- Every movement is a `track` of keys, which never overshoots and has no corners. Add or move keys rather than adding easing on top.
- Text does not belong to the film. It never moves or scales. It fades with distance from the resting place (`HOLD` and `FADE`).
- Inside a hold the camera still creeps a little, so a trip comes to rest softly behind words that are already lit.
- A tall screen has its own framing (`tall` in `direct`). `clear` is where each text block ends, measured from the page. The person and the Earth are kept below it, and the mountain and its hills go down as far as the words need.
- The mountain has to reach the lower edge of the screen on every frame until the clouds have closed over it. Where its picture ends above that edge, its last row is drawn out into stripes. So on a tall screen it rises larger than it will stand (`tower`), shrinks to its size at rest while it settles (`stone`), and later sinks with its foot on the lower edge. The sun comes down its slope with it. Inside the clouds it rises again (`sunk`), so that its summit looks out above them when they open, however low the words made it stand.
- On a wide screen the words stand beside the subject: in front of the empty sky at Health and Opportunity, and to the right of the mountain at Knowledge. `peak` and `hillsX` in `story.js` say how far left the mountain and its hills begin.

## Scrolling

The film is locked to its stages. One turn of the wheel, one flick on a trackpad, one swipe or one key moves exactly one stage, however hard it is, and runs the same timed trip as a click in the header. While a trip runs, every other push is ignored. A new push counts after 600 ms without one (`PAUSE`), or, if it comes sooner, once the new stage's words have been lit for 800 ms (`DWELL`). One unbroken spin never counts twice. `hear()` tells a new push from the dying end of the last one by a pause, a change of direction or a jump in speed.

After Opportunity the next push goes on to the founder's letter, and from there the page scrolls as any page does. Scrolling back up into the film stops at Opportunity first. A turn of the wheel that began below the film belongs to the page: it ends at Opportunity too, however hard it was, and the next stage needs a push of its own. The two listeners that hold the page still (`guard()`) are only there while the film is on the screen.

`AHEAD` and `BACK` in `journey.js` give the length of each trip in seconds, forwards and backwards. `haste` shortens a trip that passes more than one stage. Such a trip does not stop at the stages it passes and does not show their words. Dragging the scrollbar is followed, with 85 ms of damping, and the page comes to rest at a stage when it is let go. Home goes to the hero and End to the end of the page. Back, forward and links such as `/#knowledge` work the same way. Tab does too: the film travels to the stage of the link that gets the focus, and a trip ends at once when the focus goes on to a link below the film.

## Loading

The page first shows HTML text and one still. Once the browser reports that the heading is painted, the film gets ready out of sight with the pictures of the shot it opens with and nothing else: sky, sea and person at the hero, 183 KB, or 137 KB on a phone. The film replaces the still when the visitor first moves, scrolls, touches or tabs.

The other pictures wait for the first scroll, tap or key press. A pointer that only moves does not count. From then on `needed()` in `journey.js` asks for the shots on both sides of the stage the visitor is at or going to, the nearest first. The way to Knowledge arrives while the visitor goes to Health and reads it, and the way to Opportunity while they go to Knowledge and read that. A visitor who stops for three seconds at each stage waits nowhere at 1.6 Mbit/s, and one who stops for one second waits nowhere at 4 Mbit/s (measured on 24 December 2026).

`SHOTS` lists every picture a shot draws, including the ones it shares with other shots, because a link such as `/#knowledge` can open the film in the middle. The way out to the planet is cut into parts, because each part draws only two of the seven Earth pictures. `loading.js` fetches four pictures at once, asks twice more for one that is lost, and hands the graphics card one picture at a time, between two frames.

A screen up to 740 film units wide (its width times 1080, divided by its height: a phone held upright) gets `sky-narrow`, `sea-narrow` and `deck-narrow`. They hold the part of those layers that such a screen can show, and a small copy of the whole layer for the rest. `CUTS` in `loading.js` says which part. When the window gets wider than that, the whole pictures take their place. Every other layer is needed whole, because a phone draws it larger than its own pixels.

If a later shot has not arrived, a trip waits with the last frame on the screen. After 450 ms (`LATE`) it asks for the still of the stage it was going to, and shows that still and the words as soon as it is there, or the words alone after three seconds (`BLANK`). The same happens when somebody arrives at a stage in any other way before its shot is there, for example with the scrollbar, or from the page below. While the film is out of sight below, Opportunity stands ready in it, as its shot or as its still. The film takes over again once the shot is there. If a picture stays lost, or the graphics are lost for more than four seconds, the page falls back to the stills. On a slow device it lowers its resolution while moving and draws the settled frame at full sharpness. No frame draws the picture twice.

## The still version

Reduced motion, data saving, no WebGL 2 and no JavaScript all get the same page as four stills with their text, one under the other. Keep that version complete. A still grows with its words. On phones and tablets the picture stands below them, at the lower edge of the stage.

The film cannot grow, so it gives way to the stills when the words of a stage do not fit on the screen. `tight()` in `journey.js` decides. It is always so on a phone held sideways, which is too low for the words, and `first.js` never starts the film there. It is so on the smallest phones (320 by 568) in most languages, and for a visitor who has set much wider letters and lines (WCAG 1.4.12). On an upright screen the words may use 92 % of the height (`ROOM`), so that something of the picture is left.

When there is room again, the film comes back: a phone that is turned upright shows the stage it was at, and somebody who was reading further down the page stays where they were (`leave()` and `again()`). While the stills are on the screen the film is asleep. It fetches nothing and listens to nothing.

## Changing things

- **Words:** `content/home.json`, then `python3 build.py`. `list` holds the initiatives of a pillar, and `pillars.list_title` the line above them. On a tall screen the subject makes room for longer text by itself, and in the still version the stage grows. Look at the page on a phone after every change, once as the film and once with reduced motion. The tests say when a text no longer fits, and in which of the sizes. If a text on a phone grows by more than a line or two, raise `clear` for the tall shape in `tools/stills.js` and render the stills again, or the still will jump when the film replaces it. The sentence under the name is broken evenly (`text-wrap:balance`). Chrome does that for up to six lines only; in English, French and Portuguese it takes seven or eight on a phone, so there it is `pretty`, which leaves no word alone on the last line. The test names a language that needs it too.
- **The letter:** its words are under `letter` in `content/home.json`, one entry in `sheets` for each sheet of paper: an `opening` in larger type and the paragraphs that follow it. The paper, tape, stamp and frame are CSS in `src/letter.css`, and `letter()` in `altiora/home.py` puts it together, once for this page and the About page. The second sheet lies under the first. On wide screens the picture stays beside the letter while it is read, on phones it stands above it. It is signed in the typeface of the name Project Altiora. `README.md` says how to add the founder's picture.
- **The team:** the scroll at the bottom of the page is drawn by `people()` in `altiora/home.py` from the approved profiles, each person once, in the order an admin sets in the admin area, whatever groups they stand in on the Team page. Each name opens that person's profile there. With nobody published, seven round pictures without names stand there instead.
- **Spacing:** `--gap` in `home.css` is the space above and below every part under the film, on every screen. Change it there and not part by part.
- **The person or the hair:** replace `src/media/home/film/person.webp` (790 by 950, transparent, same position), run `node tools/stills.js`, then build. The hair is one unretouched, unmoving frame of the V7 film until the project lead decides how it should move.
- **Any other layer, or the direction:** run `node tools/stills.js` too, or the still will jump when the film replaces it. It needs Playwright. The site and the build do not. If a phone now shows another part of the sky, the sea or the clouds, `node tests/handover_browser.js` says so, and `CUTS` needs new numbers.
- **Which pictures a shot draws:** change its line in `SHOTS` too. `node tests/handover_browser.js` compares the list with what the film draws.
- **Sharper pictures:** the layers come from a 1920 by 1080 film, so they cannot be sharper than that on a large or dense screen. A larger export of the same framing can replace a layer. Keep its proportions, since `film.js` places layers in 1920 by 1080 units.

Check a change at 1440 by 900 and 390 by 844, slowly and quickly, in both directions. `python3 -m unittest tests.test_journey` checks the words, the lists, the links, that text stays still, fits the screen at fourteen sizes and keeps a contrast of at least 4.5 to 1 against the picture behind it, that one push moves one stage however hard it is, travel by header, history, keyboard and touch, tabbing out of the film, wider letters and lines, which pictures come before the first touch and on the way to each stage, pictures that are late on a trip, at rest or on the way back up, that no empty picture ever shows, a slow or lost download, a phone that is turned on its side and back, a finger on the still version, the team scroll, reduced motion, no JavaScript and no WebGL, and that no shot jumps into the next.
