# Directing the home page (V7)

The home page is one continuous film with four places where it stops: the hero, Health, Knowledge and Opportunity. There is no video file. The film is drawn live from layers (sky, sea, person, mountain, clouds, Earth), and the drawing depends only on its own position. A scroll only says "go": the film then runs to the next stage by itself, fast, and can be turned round at any moment. It runs backwards exactly as it runs forwards, never rests between two stages, and rests on the same frame at the same stage every time.

## Where things are

| File | What it holds |
|---|---|
| `content/home.json` | Every word that only the home page shows, and the founder's letter. |
| `src/home.html` | The page: header, four scenes of text, the founder's letter, What we do, Our global reach, Team, footer. |
| `src/journey/home.css` | Layout and type, for wide and tall screens. |
| `src/letter.css` | The founder's letter: paper, tape, stamp and picture frame. The About page loads it as a stylesheet of its own. |
| `src/day/day.css` | The day that goes by below the film, shared with every other page (`docs/DAY.md`). |
| `src/journey/first.js` | Runs in the head. Sends old addresses on, decides between the film and the still version, and whether the visit opens at night. |
| `src/journey/dawn.js`, `dawn.css` | The night a visit opens in and the dawn that ends it (`docs/DAY.md`, "First light"). |
| `src/journey/story.js` | The direction: where the camera, person, mountain, sun, clouds and Earth are at each moment, the list of shots with the pictures each one needs, and the places where the header and the phone's bar turn dark (`NIGHTFALL`, `DEEP`, `ROCK`). |
| `src/journey/film.js` | The drawing (WebGL 2): how the layers are lit and combined, and how the header's glass bends them. |
| `src/journey/loading.js` | What is fetched, and when, and the narrow pictures for phones. |
| `src/journey/gestures.js` | Tells a new push of the wheel or trackpad from the glide of the last one, and from scrolling on and on. |
| `src/journey/motion.js` | How a move runs: a spring that never overshoots and can be sent elsewhere at any moment. |
| `src/journey/flight.js` | The Earth on its way from the film to the stamp on the letter, and back. |
| `src/journey/journey.js` | The stages: what a push, a finger, a key, a link or the scrollbar does, the page that slides over the film, history. |
| `src/header/` | The header's glass and its styles, shared with every other page (`docs/GLASS.md`). |
| `src/journey/plates.json` | Measured positions of the seven Earth pictures, and the stars. |
| `src/media/home/film/` | The layers, the eight stills, the Earth on the stamp, the card and team pictures, the line globe. |
| `tools/stills.js` | Renders the eight stills from the film, and cuts the narrow pictures for phones (only those with `--cuts`). |

`build.py` (`build_home`) joins `src/header/glass.js`, `story.js`, `film.js`, `loading.js`, `motion.js`, `gestures.js`, `flight.js` and `journey.js` into one fingerprinted script.

## The film's time

Position `p` runs from 0 to 3: hero 0, Health 1, Knowledge 2, Opportunity 3. `story.js` receives `p` and nothing else that changes while the page is open, so keep it that way: no clocks and no randomness in a shot. The clock is in `journey.js` alone. `reel` there is the place between the stages, and it chases the stage it was sent to (see "Scrolling").

The film does not run through `p` evenly. `flow` in `journey.js` gives each part of a move its share of the time: first in proportion to how much the picture changes there, measured frame by frame at 1440 by 900 and 390 by 844, and then moved wherever a shot looked rushed at the speed of the site. If you change what happens in a shot, look at the move again at full speed, find a place that lingers or rushes, and move the keys there. If a shot still looks rushed, direct it differently in `story.js`. Do not slow the move down.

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
- Text does not belong to the film. It never moves or scales, also not under a finger. It goes at once when a move begins, and the new words come as soon as the picture has left the place where they stand. `CLEAR` says when that is, for each of the four legs. So words are readable while the camera is still settling behind them, and the picture must stay out of their place from then on.
- A tall screen has its own framing (`tall` in `direct`). `clear` is where each text block ends, measured from the page. The person and the Earth are kept below it, and the mountain and its hills go down as far as the words need.
- A phone held upright is framed more closely (`low` in `direct`), because its lower edge belongs to the bar with the menu and its words take most of the rest. `berth` looks for the largest circle that is free between the words, line by line as they really stand, the bar and the edges of the screen. The head goes into the one at Health and the whole Earth into the one at Opportunity. So the picture is as large as the words leave room for, in every language and on every phone, and neither the face nor the planet is ever cut or covered.
- The picture is as high as the screen without the browser's own bars (`100lvh`), and a phone shows less than that while its bars are out. What counts for the framing is the part that shows (`frame.seen`): `measure()` reads it from the height of a scene, and the drawing carries the body further down behind the bar, so there is no gap when the browser's bar goes away.
- The mountain has to reach the lower edge of the screen on every frame until the clouds have closed over it. Where its picture ends above that edge, its last row is drawn out into stripes. So on a tall screen it rises a little above the place where it will stand (`summit`), as large as that place needs (`reaching`), and shrinks to its size at rest while it settles (`stone`). It never rises behind the words of Knowledge. The sun comes down its slope with it. Later the mountain sinks with its foot on the lower edge. Inside the clouds it rises again (`sunk`), so that its summit looks out above them when they open, however low the words made it stand.
- On a wide screen the words stand beside the subject: in front of the empty sky at Health and Opportunity, and to the right of the mountain at Knowledge. `peak` and `hillsX` in `story.js` say how far left the mountain and its hills begin.

## Scrolling

These are the rules of the project lead (December 2026), for the wheel, a trackpad, a finger and the keys alike:

1. The smallest real scroll completes a whole move. Nothing rests halfway or slides back.
2. One gesture moves one stage, however hard it is. A quick hard spin is one gesture, and the glide after a flick is not a second one.
3. A new gesture during a move counts at once, in either direction. Nothing is ignored, and nothing is saved up to play later.
4. Scrolling on and on keeps the film moving, at a pace where one can still stop at the stage one wants.
5. The next words are readable in about half a second, and the picture settles soon after.
6. Below the film the scroll belongs to the browser.

**A move.** `createMover` in `motion.js` is a critically damped spring with a small push at the start, so something moves in the first frame, nothing overshoots, and it slows down softly. It holds no queue and no fixed duration: a new gesture only changes the goal, and the speed carries over. `REEL` sets it for the film and `SHEET` for the page that slides over the film. `most` caps the speed, so a move across several stages stays a move and not a cut. It does not stop at the stages it passes and does not show their words.

**What counts as a push.** A wheel or trackpad only sends amounts and times. `gestures.js` reads three things in them: `push` (a new gesture: one stage, at once), `on` (scrolling on and on: another stage once `PACE`, one second, has passed since the last) and nothing (the glide of a flick, or a finger that rests on the pad). A new push is a change of direction, a pause, or a clear rise in speed after the last one has faded. How long a pause has to be depends on the rhythm of the hand (`usual`), and at least 230 ms for a wheel with notches. Chrome and Safari on a Mac send a slow notch as 4.000244140625 pixels and a fast one as a multiple of it (`TICK`), so such an event counts as one notch, however small it is. The smallest push is three pixels. The file knows nothing about the page, so `tests/gestures.js` can try it on thousands of made-up hands: flicks and their glides, hard spins, a wheel that spins freely, slow and fast steady turning, strokes, single notches, stray pixels, and events that a busy page has merged. If a real device behaves otherwise, add its trace there first.

**A finger** moves the film itself (`pull`), one stage for `SWIPE` of a screen, and the words fade in and out where they stand. The picture follows from the first pixel. Letting go always finishes the move in the direction the finger had, however short the swipe was (`drop`). One swipe moves one stage at most. A finger that takes hold of a running move holds it, and a second swipe during a move counts as a second stage.

**The light on the phone's bar** (docs/GLASS.md, "The phone's bar") moves the film as well (`slide`): it stands over the stage the film is at, and the film goes where it is pushed, over several stages if need be. Letting go finishes the way in the direction it had; a tap on one of the five stops goes there.

**Keys.** Arrows, Page Up and Down, and Space move one stage for each press, also during a move. A key that is held down goes on at the same pace as the wheel. Home goes to the hero and End to the end of the page. Tab takes the film to the stage of the link that gets the focus.

**Where the film is.** The film is not part of the page's height. The stage is fixed to the screen, and while it shows, the page with the letter waits below the lower edge (`translate` in `lay()`). After Opportunity the next push slides the page up over the film. Once it covers the film (`land()`), the shift is gone, the page stands at scroll position 0, and it scrolls as any page does: there is no listener left between the wheel and the page (`guard()`). That is why nothing can rest between two stages, and why no effect can hold the scroll below the film. Scrolling up from below always ends at the top of the letter, however hard it was; the next push enters the film.

**Things that scroll without a wheel.** Extensions, reading helpers, a dragged scrollbar and find-in-page set the scroll position themselves. For them the document keeps half a screen of room at each stage (`NOTCH`, `base()`), so that the film can be moved both ways. A step of that kind counts as a push (`stray()`), a jump further down opens the page at that place, and the scrollbar moves the film for as long as it is held (`scrub()`), then finishes the move in its direction.

**The place on the page.** Back, forward and links such as `/#knowledge` move the film like a press in the header. An entry of the history remembers whether the reader was in the page below (`history.state.below`); there the browser itself restores the position, and `first.js` lets the page open there without showing the film first. While the page slides away, its text keeps the reader's place (`kept`), so nothing in it jumps.

## The planet is the stamp

After Opportunity the Earth leaves the film, turns from night to day on its way, and lands as the stamp on the founder's letter. On the way back up it leaves the stamp and becomes the film's planet again.

- **It belongs to the direction.** `parting` in `story.js` moves the globe of the last shot from its place to a landing place. How far it has come depends only on how far the page has come, so one push flies it by itself, a finger carries it, and it can be turned round at any moment. Its size and its place shrink together, as if it moved away in a straight line.
- **It passes no word.** The words of Opportunity are gone before it reaches the place where they stood (`GONE`, `CLEAR` in `journey.js`), and on the way back it is home before they come. The heading of the letter comes up behind it and never catches up with it. `STAY` says how long the planet waits for the words. That number is worked out from the places of the planet, the words and the letter at thirteen screen sizes in all eleven languages: longer, and the letter runs into the planet; shorter, and the planet runs into the words.
- **There is one planet.** The page lies over the film and would hide it. So `flight.js` lays a copy exactly over the film's own globe, above the page, and `fly()` takes its place from the same drawing in the same frame. The stamp is empty for as long as the planet is away. The copy is the film's picture `earth0`, lent by the loader (`lent`) so that nothing is asked for twice, over it the same globe by day, which comes through on the way, and a glow. Both pictures are there before the flight, so it draws nothing twice.
- **`stamp.webp`** is `earth0.webp` by day, seen from the same place, so that one lies on the other. It was painted once from that picture: the land and the sea are in its dark side too, the coastlines of Natural Earth (public domain) helped to tell land from cloud. The About page shows the same stamp.
- **On a narrow screen**, where the letter stands in one column, the stamp is below the lower edge. There the planet waits in the night sky above the letter (`SKY`). As soon as the reader scrolls and the stamp is in sight, it comes down onto it by itself (`HOP`), and at the top of the letter it goes back up, ready for the film. If the title of the letter reaches into its way, it waits until the title has left the screen (`free`), and on the way up it fades over instead of flying.
- **When there is no flight,** the planet simply is on the stamp: in the still version, when the film or one of the two pictures is not there yet, when the page is opened further down or left from further down, and on paper. A stamp never rests empty except while its planet waits in the sky above it.
- It has no scroll listener and no timer of its own. `look()` runs in the frame that a scroll asks for anyway.

## Loading

The page first shows HTML text and one still. Once the browser reports that the heading is painted, the film gets ready out of sight with the pictures of the shot it opens with and nothing else: sky, sea and person at the hero, 183 KB, or 137 KB on a phone. The film replaces the still when the visitor first moves, scrolls, touches or tabs. While the dawn runs at the start of a visit, these pictures are only fetched, and the film is prepared right after it, so that the dawn is never disturbed.

The other pictures wait for the first scroll, tap or key press. A pointer that only moves does not count. From then on `needed()` in `journey.js` asks for the shots on both sides of the stage the visitor is at or going to, the nearest first. The way to Knowledge arrives while the visitor goes to Health and reads it, and the way to Opportunity while they go to Knowledge and read that. A visitor who stops for three seconds at each stage waits nowhere at 1.6 Mbit/s, and one who stops for one second waits nowhere at 4 Mbit/s (measured on 24 December 2026).

`SHOTS` lists every picture a shot draws, including the ones it shares with other shots, because a link such as `/#knowledge` can open the film in the middle. The way out to the planet is cut into parts, because each part draws only two of the seven Earth pictures. `loading.js` fetches four pictures at once, asks twice more for one that is lost, and hands the graphics card one picture at a time, between two frames.

A screen up to 740 film units wide (its width times 1080, divided by its height: a phone held upright) gets `sky-narrow`, `sea-narrow` and `deck-narrow`. They hold the part of those layers that such a screen can show, and a small copy of the whole layer for the rest. `CUTS` in `loading.js` says which part. When the window gets wider than that, the whole pictures take their place. Every other layer is needed whole, because a phone draws it larger than its own pixels.

If a later shot has not arrived, nothing waits for it. The words of the stage come at their time, on a sky in the right colour, and the still of that stage comes in as soon as it is there (`veil()`). The picture of the stage the visitor goes to is asked for first (`lightest` in `needed()`), then the ones on the way. While the film is out of sight below, Opportunity stands ready in it, as its shot or as its still. The film takes over again once the shot is there. If a picture stays lost, or the graphics are lost for more than four seconds, the page falls back to the stills. On a slow device it lowers its resolution while moving and draws the settled frame at full sharpness. No frame draws the picture twice.

## The still version

Reduced motion, data saving, no WebGL 2 and no JavaScript all get the same page as four stills with their text, one under the other. Keep that version complete. A still grows with its words. On phones and tablets the picture stands below them, at the lower edge of the stage.

The film cannot grow, so it gives way to the stills when the words of a stage do not fit on the screen. `tight()` in `journey.js` decides. It is always so on a phone held sideways, which is too low for the words, and `first.js` never starts the film there. It is so on the smallest phones (320 by 568) in most languages, and for a visitor who has set much wider letters and lines (WCAG 1.4.12). On an upright screen the words may use 92 % of the height (`ROOM`), so that something of the picture is left, and on a phone they must end at least 8 pixels above the bar.

When there is room again, the film comes back: a phone that is turned upright shows the stage it was at, and somebody who was reading further down the page stays where they were (`leave()` and `again()`). The same happens when somebody switches reduced motion on or off while the page is open. A link to a stage always lands exactly at the top of its picture, behind the header. While the stills are on the screen the film is asleep. It fetches nothing and listens to nothing.

## Changing things

- **Words:** `content/home.json`, then `python3 build.py`. `list` holds the initiatives of a pillar, and `pillars.list_title` the line above them. On a tall screen the subject makes room for longer text by itself, and in the still version the stage grows. Look at the page on a phone after every change, once as the film and once with reduced motion. The tests say when a text no longer fits, and in which of the sizes. If a text on a phone grows by more than a line or two, raise `clear` for the tall shape in `tools/stills.js` and render the stills again, or the still will jump when the film replaces it. The sentence under the name is broken evenly (`text-wrap:balance`). Chrome does that for up to six lines only; in English, French and Portuguese it takes seven or eight on a phone, so there it is `pretty`, which leaves no word alone on the last line. The test names a language that needs it too.
- **The letter:** its words are under `letter` in `content/home.json`, one entry in `sheets` for each sheet of paper: an `opening` in larger type and the paragraphs that follow it. The paper, tape, stamp and frame are CSS in `src/letter.css`, and `letter()` in `altiora/home.py` puts it together, once for this page and the About page. The second sheet lies under the first. On wide screens the picture stays beside the letter while it is read, on phones it stands above it. It is signed in the typeface of the name Project Altiora. `README.md` says how to add the founder's picture.
- **The team:** the list at the bottom of the page is drawn by `people()` in `altiora/home.py` from the approved profiles, each person once, in the order an admin sets in the admin area, whatever groups they stand in on the Team page. Each name opens that person's profile there. The list stands in two columns, in one on a phone, and gets denser from the 17th person on. It has no scroll area of its own, because that would catch the wheel of somebody who only wants to go on. With nobody published, seven round pictures without names stand there instead.
- **Spacing:** `--gap` in `home.css` is the space above and below every part under the film, on every screen. Change it there and not part by part.
- **The person or the hair:** replace `src/media/home/film/person.webp` (790 by 950, transparent, same position), run `node tools/stills.js`, then build. The hair is one unretouched, unmoving frame of the V7 film until the project lead decides how it should move.
- **Any other layer, or the direction:** run `node tools/stills.js` too, or the still will jump when the film replaces it. It needs Playwright. The site and the build do not. If a phone now shows another part of the sky, the sea or the clouds, `node tests/handover_browser.js` says so, and `CUTS` needs new numbers.
- **Which pictures a shot draws:** change its line in `SHOTS` too. `node tests/handover_browser.js` compares the list with what the film draws.
- **Sharper pictures:** the layers come from a 1920 by 1080 film, so they cannot be sharper than that on a large or dense screen. A larger export of the same framing can replace a layer. Keep its proportions, since `film.js` places layers in 1920 by 1080 units.

Check a change at 1440 by 900 and 390 by 844, slowly and quickly, in both directions, and turn round in the middle of a move. `python3 -m unittest tests.test_gestures` tries the pushes and the move without a browser. `python3 -m unittest tests.test_flight` checks the way of the planet frame by frame: that there is only one, that it crosses no word in six languages at eleven sizes, where it lands, and that it can be turned round. `python3 -m unittest tests.test_journey` checks the words, the lists, the links, that text stays still, fits the screen at eighteen sizes and keeps a contrast of at least 4.5 to 1 against the picture behind it, that one push moves one stage however hard it is, that a push during a move counts at once in both directions, that steady scrolling goes on and leaves time to stop, how soon the first frame, the words and the picture come, that nothing holds the wheel below the film, travel by header, history, keyboard, touch, scrollbar and helpers, tabbing out of the film, wider letters and lines, which pictures come before the first touch and on the way to each stage, pictures that are late on a trip, at rest or on the way back up, that no empty picture ever shows, a slow or lost download, a phone that is turned on its side and back, a finger on the still version, that no list on the page has a scroll area of its own, reduced motion, no JavaScript and no WebGL, and that no shot jumps into the next.
