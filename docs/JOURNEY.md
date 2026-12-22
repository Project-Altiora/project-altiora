# Directing the home page (V7)

The home page is one continuous film, led by scrolling, with four places where it stops: the hero, Health, Knowledge and Opportunity. There is no video file. The film is drawn live from layers (sky, sea, person, mountain, clouds, Earth), and the drawing depends only on how far the page is scrolled. That is why it runs backwards exactly as it runs forwards, and why a visitor who stops sees a still, finished frame.

## Where things are

| File | What it holds |
|---|---|
| `content/home.json` | Every word that only the home page shows, and the founder's letter. |
| `src/home.html` | The page: header, four scenes of text, the founder's letter, What we do, Our global reach, Team, footer. |
| `src/journey/home.css` | Layout and type, for wide and tall screens. |
| `src/journey/first.js` | Runs in the head. Sends old addresses on and decides between the film and the still version. |
| `src/journey/story.js` | The direction: where the camera, person, mountain, sun, clouds and Earth are at each moment. |
| `src/journey/film.js` | The drawing (WebGL 2): how the layers are lit and combined, the header glass, loading. |
| `src/journey/journey.js` | Scrolling: how the page position becomes film position, settling, header links, keyboard, history. |
| `src/journey/plates.json` | Measured positions of the seven Earth pictures, and the stars. |
| `src/media/home/film/` | The layers, the eight stills, the card and team pictures, the line globe. |
| `tools/stills.js` | Renders the eight stills from the film. |

`build.py` (`build_home`) joins `story.js`, `film.js` and `journey.js` into one fingerprinted script.

## The film's time

Position `p` runs from 0 to 3: hero 0, Health 1, Knowledge 2, Opportunity 3. `story.js` receives `p` and nothing else that changes while the page is open, so keep it that way: no clocks and no randomness. The page is measured in screen heights. `REST` in `journey.js` gives the four resting places (0, 1.35, 3.35 and 6 screens) and `place()` turns screens into `p`.

`place()` is not a straight line. Between two resting places it gives each part of the film scroll distance in proportion to how much the picture changes there, measured frame by frame at 1440 by 900 and 390 by 844. Without that, the climb lingers inside the cloud and then bursts out of it. `flow` is the same measurement written against `p`, and header travel uses it. If you change what happens in a shot, the pace changes with it: scroll through at an even speed, look for a place that lingers or rushes, and move the keys of both tracks there.

| Shot | `p` | What happens |
|---|---|---|
| `shore` | 0 to 1 | The camera comes in from the empty sea to the person. |
| `restage` | 1 to 2 | Person to mountain in one take. The camera pulls back, the sun goes behind the head, the shoulders give way to a dark ridge, the ridge becomes the summit and daylight comes down it. |
| `climb` | 2 to 2.2 | The camera rises into the cloud bank. |
| `above` | 2.2 to 2.57 | Out above the cloud sea. The horizon starts to bend and the summit sinks into the cloud. |
| `deck` | 2.57 to 2.76 | The clouds open over the Earth. |
| `orbit` | 2.76 to 3 | Out to the whole planet, with the sun on its edge. |

Things that hold it together:

- The sun is one object through the whole film. Every shot starts with the sun where the last one left it. If you move it in one shot, move it in the next.
- Two shots must draw the same picture where they meet: same horizon, same curve, same glow. If something starts before the join, both must draw it. `node tests/handover_browser.js` compares both sides of every join and looks for any frame that jumps.
- Every movement is a `track` of keys, which never overshoots and has no corners. Add or move keys rather than adding easing on top.
- Text does not belong to the film. It never moves or scales. It fades with distance from the resting place (`HOLD` and `FADE`).
- Inside a hold the camera still creeps a little, so the picture answers the hand at once.
- A tall screen has its own framing (`tall` in `direct`). `clear` is where each text block ends, measured from the page, and the subject is kept below it.

## Scrolling

The film follows the page with 85 ms of damping (45 ms under a finger). When scrolling stops between two scenes, the page carries on in the same direction and comes to rest at the next one. After a flick it takes over while the push is still dying away, so the picture never stalls first. It only does that once the push has fallen steadily to under half its peak, because a slow, careful hand must never be overruled. That carry is one curve with a fixed length: it starts at the speed the page already has, slows evenly and cannot overshoot. `CALM` in `journey.js` gives its length in seconds for each of the three transitions. A wheel, touch, scroll key or the scrollbar takes over at once. Header links travel through the film, forwards or backwards, and do not stop at or show the text of the scenes they pass. Back, forward and links such as `/#knowledge` work the same way.

## Loading

The page first shows HTML text and one still. Once the browser reports that the heading is painted, the film's layers load and are prepared out of sight, the nearest shot first. The film replaces the still when the visitor first moves, scrolls, touches or tabs. If a later shot has not arrived, the film waits at its edge instead of skipping. `NEEDS` in `film.js` lists every layer a shot draws, including the ones it shares with other shots, because a link such as `/#knowledge` can open the film in the middle. If a download fails or the graphics are lost for more than four seconds, the page falls back to the stills. On a slow device it lowers its resolution while moving and draws the settled frame at full sharpness.

Reduced motion, data saving, no WebGL 2 and no JavaScript all get the same page as four stills with their text, one under the other. Keep that version complete.

## Changing things

- **Words:** `content/home.json`, then `python3 build.py`. On a tall screen the subject makes room for longer text by itself. The stills cannot, so if a text grows, raise `clear` for the tall shape in `tools/stills.js`, render the stills again and look at the page with reduced motion on a phone.
- **The letter:** the paper, tape, stamp and frame are CSS in `home.css` (`.letter`). The signature is set in La Belle Aurore, a free typeface kept in `src/media/fonts/`. `README.md` says how to add the founder's picture.
- **The person or the hair:** replace `src/media/home/film/person.webp` (790 by 950, transparent, same position), run `node tools/stills.js`, then build. The hair is one unretouched, unmoving frame of the V7 film until the project lead decides how it should move.
- **Any other layer, or the direction:** run `node tools/stills.js` too, or the still will jump when the film replaces it. It needs Playwright. The site and the build do not.
- **Sharper pictures:** the layers come from a 1920 by 1080 film, so they cannot be sharper than that on a large or dense screen. A larger export of the same framing can replace a layer. Keep its proportions, since `film.js` places layers in 1920 by 1080 units.

Check a change at 1440 by 900 and 390 by 844, slowly and quickly, in both directions. `python3 -m unittest tests.test_journey` checks the words, the links, that text stays still, that the page settles, that a slow hand is not overruled, travel by header, history, keyboard, reduced motion, no JavaScript and no WebGL, and that no shot jumps into the next.
