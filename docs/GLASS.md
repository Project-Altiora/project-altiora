# The glass of the header

The header is one piece of glass, modelled on Apple's Liquid Glass. It bends what passes behind its rim, keeps its middle calm so that words stay readable, carries a light that moves, and turns dark over dark content and light over light content.

The same glass is used in four places and nowhere else:

- the header, on the home page and on every other page: a bar at the top of a wide screen, a small bar at the bottom of a phone;
- the menu, which grows out of that bar as part of the same shape;
- the language list, which opens under its button on wide screens;
- the bar with saved listings in the finder.

Cards, sections, buttons in the text, the filters and the dialogs stay solid. Glass never lies on glass: while an open menu would lie over the bar with saved listings, that bar withdraws, on a phone the two share one row, and on a phone the language list opens inside the menu.

## Three headers from one piece of HTML

| Screen | What stands there |
|---|---|
| Wider than 1020 pixels | The full bar at the top, with the menu in it. It closes around the menu further down a page. |
| 1020 pixels and less, and a phone on its side | The bar at the top with the word Menu. The menu grows downwards. |
| A phone held upright: up to 480 pixels wide, or up to 740 wide and more than 500 high | Only the logo and the name at the top, without glass. The menu is a small bar at the bottom ("The phone's bar" below). |

The last condition stands in `header.css`, `home.css`, `passage.css`, `static/site.css`, `static/programmes.css` and `glass.js`, word for word. `.hold` is the part that moves to the bottom: the glass, the links, the languages and the menu. On wide screens it is not a box of its own (`display:contents`).

## Where things are

| File | What it holds |
|---|---|
| `src/header/header.css` | Sizes, tints, the rim, the calm middle, the soft edge under the header, the sun, the closed bar, and the solid versions. The home page and the other pages share it. |
| `src/header/glass.js` | Everything that moves: bending, light, tone, softness, the sun, how the bar closes, and how a menu grows. |
| `src/journey/film.js` (`GLASS`) | The bending over the film, drawn by the film's own renderer. |
| `src/journey/story.js` (`NIGHTFALL`, `DEEP`, `ROCK`) | The places in the film where the header, or the phone's bar, turns dark. |
| `altiora/site.py` (`layout`), `altiora/pages.py`, `altiora/i18n.py`, `src/home.html` | The markup: `<span class="glass">` as the first part of each control, and `<span class="edge">` in the header. |

## What it is made of

From back to front:

1. **The soft edge** (`.edge`). Text loses its sharpness before it reaches the glass: a strip that ends 32 pixels below the header blurs what is behind it, fully behind the header and less and less below it. It adds no colour of its own, so plain paper beside a picture stays as it is. It is only there while something has scrolled under the header.
2. **What is behind, bent and softened.** Over the film, the film's renderer draws it, so it works in every browser. On the other pages it is an SVG filter inside `backdrop-filter`. Only Chrome, Edge and other browsers built on Chromium can do that. Safari and Firefox show the same glass with a blur and no bending.
3. **The tint** (`--tint`, `--base`) over the whole shape, and a second layer of it over the middle (`--core`). The band along the rim has only the first layer, so the bending shows there. No word, logo or icon stands on the band.
4. **The rim**, a line 1.3 pixels wide with two lights that move along it.
5. **The words.**

## One sun

The lower rim of the bar is a horizon, and one small sun stands on it under the link of the page you are on (`.sun`, `travel()`). It is the only mark for that; nothing else is underlined. It is one element with one shape, so it slides and never stretches, splits or leaves a glow behind.

- **It answers at once.** Point at another link, or reach it with the keyboard, and the sun goes there; leave, and it comes back. It can be turned round anywhere on its way. Press a link of the menu, there or anywhere else on the page, and it sets off before the next page has arrived.
- **Its height is the hour** (`hour()`, docs/DAY.md). At the top of a page it has half risen, in the middle it stands highest, and with the dusk at the end of the page it sets. Then only the lit horizon marks the place, as it does over the film and its stills, which have a sun of their own.
- **A page without a link of its own** stands under the foundation it belongs to: the opportunities under Opportunity, local help under Health (`nav_items` in `altiora/site.py`). A page that belongs to none, such as About or Privacy, has no sun.
- **It is one header all the way.** A page change hands over where the sun is, how fast it moves, the size of the bar and its tone (`leaving` and `follow()`, docs/PASSAGE.md), and the next page goes on from there.
- The lit horizon is at least 3 to 1 against what it lies on, wherever it stands, also without a script: then the same picture is drawn by the link itself (`.nav a[aria-current]::before`).

## The bar closes around the menu

Going down a page, the glass closes around the menu and moves up a little: a fifth less tall, a third less wide. Near the top it opens again. Nothing goes away except the name beside the logo, and the menu never moves sideways, so a word is where you left it. The logo and the language button travel with the two ends of the glass, and the logo wipes the name away as it passes over it.

`plan()` measures the full bar and works out the closed one; `lean()` moves between the two on a spring, so it can turn round at any moment. The styles do the rest from one number, `--slim`, 0 to 1. What lies beside the closed bar can be pressed. The bar opens to its full size while the keyboard is in it, holds its size while the language list is open, and on the home page it closes when the letter arrives. Tablets and low windows keep their bar as it is.

If the words of the menu do not fit beside each other, for a visitor who has set wider letters, the name beside the logo takes two lines: `min-width` on `.brand` is as wide as the name is with ordinary letters, so nobody else ever sees that.

## The phone's bar

A thumb reaches the bottom of a phone and not the top, so the menu lives there. It is one small piece of glass, 50 pixels high, with the sun and the word Menu. It stands in the corner where a line of text ends, always in the same place, 10 pixels above the edge that the phone keeps for itself (`env(safe-area-inset-bottom)`). It never rides on the browser's own bar and never moves with a scroll.

- **It covers nothing.** It is as small as its word, and the line beside it stays readable to its last letter. Only what is about to pass under the bar itself loses its sharpness first (`.edge`, here a soft oval around the bar and not a strip). Every page ends with enough room to scroll its last line free (`.site-foot`, `.foot`), a link that gets the focus or an anchor stops clear of it, and a dialog lies over it.
- **Tap or pull.** A tap opens the menu. A pull upwards brings it out with the finger, and any real pull finishes by itself, however short; so does a pull back down (`PULL`). A finger that stays on the glass can slide over the names and let go on one: the sun stands beside the name under the finger, or beside the page you are on.
- **The menu grows upwards** out of the bar, as one shape, never over the browser's bar. It holds everything the wide header holds, and a first link to the home page.
- **On the film the bar is a horizon** (`.track`): it opens to the width of the screen and gets five stops, the hero, the three foundations and the letter. The light on it shows where the film is, and it is a handle: slide it and the film goes with it, let go and the film finishes the way (`slide` in `journey.js`). It has no disc there, because the film shows its own sun. When the letter arrives, the start of the bar closes in towards Menu and the disc rises beside the word.
- **A swipe up or down on the horizon belongs to the film.** Only the end with the word Menu pulls the menu up.
- **Saved listings share the row.** In the finder the bar with saved listings stands beside Menu in the same height, says how many are saved and compared, and unfolds its buttons upwards (`#tray-open`). The two never lie on each other.

The logo and the name stand at the top of the page and leave with it. They stand on the page itself, so they have no glass and take their colour from the page: `data-top="dark"` on `<html>` says that the top of a page is dark (`DARK_TOPS` in `altiora/pages.py` for the pages, `NIGHTFALL` for the film). Over the film they stay at the top until the letter covers them. There they lie straight on the picture as large type, so they need 3 to 1, and they change colour in the same frame as the sky.

## Numbers

| Number | Where | Value |
|---|---|---|
| Width of the band that bends | `SLIM.band`, `--band` | 0.135 of the glass's height (8 pixels at 1440, 7 closed and on a phone); 13 pixels while a menu is open |
| How far the rim moves what is behind it | `SLIM.deep` | 0.4 of the glass's height, falling to nothing at the inner end of the band; 34 pixels while a menu is open |
| Tints from light to dark | `TINTS`, and `--tint`, `--base`, `--core` | four steps |
| Turning light or dark | `FLIP` | 200 ms, and over the film it begins 0.1 s ahead (`AHEAD` in `journey.js`) |
| Closing and opening the bar, sliding the sun | `SWIFT` | a spring without a swing, there in about 0.3 s |
| Where the bar closes and opens | `LEAN` | below 90 pixels, above 40 pixels |
| The sun lighting up or going out | `DAWN` | 140 ms |
| How long a pressed link keeps the sun when its page does not come | `WAIT` | 8 s, or Escape |
| Forming | `FORM` | 340 ms |
| Letting go of the bend while the edge of the sliding page rushes past | `BOW` | 48 ms |
| How often a scrolling page is looked at | `LOOK` | at most every 90 ms |
| How often the shadow and the blur change | `STEP` | every 45 ms |
| Height of the phone's bar, and its room to the edge | `--bar-h`, `--bar-x` | 50 and 10 pixels |
| The smallest pull that counts on the phone's bar | `PULL` | 8 pixels |
| A finger that rests on the glass can choose a name after | `HOLD` | 320 ms |

The styles and the script need the same band and the same tints. `tests/test_glass.py` compares them, and works out the contrast of the header's words over black, grey and white at 200 steps from light to dark: it never falls below 4.5 to 1, whatever is behind the glass.

## Light or dark

Over the film the tone depends on the film's place alone (`NIGHTFALL`). While the film moves, the place it will have a tenth of a second later counts, because turning takes time as well; at rest it is the place itself, so it is the same forwards and backwards. The film decides until the edge of the page has passed the middle of the header; at that moment the glass looks at the page, at all twelve points at once, and only at the page. The film's picture knows nothing of the glass: time only plays a part inside the header.

The phone's bar lies over the lower edge of the picture, where night comes later (`DEEP`). Between Health and Knowledge dark rock passes under it. A move goes through that in a moment, so the bar keeps its tone; only when somebody holds the film there with a finger or the scrollbar does it turn dark (`ROCK`). The letter reaches the bottom of the screen first, so the bar looks at the page all the while it slides in, and on the way back it is dark from the first frame, because night is what it goes back to.

On the other pages a script cannot read what the screen shows. `look()` asks the page which elements lie behind twelve points of the glass and works out their colour from their backgrounds, gradients and pictures: of a gradient it takes the colour at that very point, of a picture a copy of 24 by 24 pixels is enough. Below a lightness of 46 the glass turns dark, above 54 it turns light, and in between it stays as it is, so it never flickers. When a menu opens, the glass looks at all twelve points at once, so a menu opened in the middle of scrolling suits the place where it opens. From then on it keeps its tone, because large pieces of glass do not flip.

`look()` also counts how much text is behind the glass. More text means more blur and a stronger shadow. Over plain paper the shadow fades.

A surface that is painted on a pseudo-element cannot be found this way. It says its colour in `--leaf` (the paper of the letter, `src/letter.css`).

While one page changes to another the browser hides what lies behind any point from scripts. The glass therefore looks at all twelve points just before (`passing`), so it turns from the tone of the old page to the tone of the new one while that arrives, and looks once more when the change is over (`passed`, docs/PASSAGE.md).

A page that opens on a dark picture says so in its HTML, so that the header does not start light: `night=True` in `layout()`, and `first.js` for the home page opened at `/#opportunity`. It does the same for a visit that opens at night (docs/DAY.md, "First light"). There `self.dawn` says how far the light has come, and the header turns when the dawn reaches it: at the top of a wide screen and behind the name on a phone with `sky`, at the phone's bar with `sea`.

## Light, touch and shape

- The two lights on the rim follow the scroll position. When a pointer is within 60 pixels, they follow the pointer.
- Under a pointer the glass brightens and swells a little. A press makes both stronger, where the finger is.
- The glass forms by bending more and more. It never fades in. Where the film ends and the page begins, the film's glass stops bending before the edge of the page reaches it, the page's glass takes over at that moment, and bends again. If the film stops for good (the words no longer fit, or the graphics card is lost), the page's glass takes over at once.
- The menu grows from the end where its button is, as one shape with the bar, downwards from the top of the screen and upwards from the bottom of a phone, and becomes thicker: more shadow, more blur, a wider band. The language list grows out of its button the same way. Its words show only where there is glass behind them. Over the film they wait until the page has taken the glass over. In the menu of a tablet a line under a name marks the page the visitor is on, on a phone the sun stands beside it, in the place of the coloured dot.

## Settings a visitor can have

| Setting | What they get |
|---|---|
| Reduced motion | No moving light, no swelling, no growing: every state is there at once. The bar keeps its full size, and the sun stands still under its link; a link under the pointer gets a line instead. |
| More contrast, less transparency | A solid header, menu and bar with a border. |
| Forced colours (Windows contrast themes) | The same in the visitor's own colours, over the film too, with a line in place of the sun. On the film's horizon the same line is the handle. |
| No JavaScript | The bar of a wide screen as glass with a blur, light on light pages, with the sun under its link. On smaller screens a solid bar with two lines beside the word Menu, and the menu as a solid sheet. |
| Print | No glass. |

## What it costs

Nothing runs while the page rests. Over the film a frame draws what it drew before this glass came: the picture, its stars, the strip behind the header and the header itself. There is no further pass over the whole screen, and nothing is read back from the graphics card. When the film lowers its resolution on a slow device, the strip follows.

On the other pages a frame moves two lights, which needs no painting, and does at most one of the heavier jobs, so that it stays short on a slow phone: it looks at three of the twelve points behind the glass, or it changes the shadow and the blur, which have to be painted again. While the glass turns light or dark it looks at nothing. Keep to that when you add something: read first, write afterwards, and share the turn (`turn` in `run()`) with the other jobs that paint.

The script weighs 11 KB and the styles 4 KB of the 150 KB a page may have (`docs/BACKEND.md`, "How heavy a page may be").

## Changing things

- **A colour behind the words:** change the tint in both files, then run `tests.test_glass`. It fails if a word could become hard to read over any background.
- **The header's height:** `--bar-h` in `header.css`. The band, the bending and the closed bar follow, and so does `--inset`, the room between the round buttons and the rim.
- **The words in the header:** the menu stands in the middle of the bar, so that the closed bar lies in the middle of the screen, and nothing may move it sideways. On screens under 340 pixels the words move together, because Menu would otherwise stand on the band that bends. Give `.bar` itself no transform or filter: the soft edge inside it is fixed to the screen.
- **A longer word or a new link in the menu:** `tests/header_browser.js` (`languages`) checks that the full and the closed bar have room for it in every language from 1021 pixels up, and `tests/pocket_browser.js` (`languages`) does the same for the phone's bar and its menu.
- **A page whose top is dark:** pass `over=True` to `layout()`, or add its picture to `DARK_TOPS`, so that the name on a phone is light there. `tests/pocket_browser.js` (`tops`) measures it.
- **A new control on this layer:** put `<span class="glass" aria-hidden="true"><i></i></span>` first in it, give it `--r` and `--band`, and add a line with `pane()` in `glass.js`. Do not put it on top of other glass, and leave everything in the page itself solid.
- **A new dark section at the top of a page:** pass `night=True` to `layout()`.

Check a change at 1440 by 900 and 390 by 844: scroll slowly and quickly in both directions, hover, press, open the menu and the language list, and try every setting in the table above. `python3 -m unittest tests.test_header` follows the sun and the closing bar frame by frame: one mark on every page and in every setting, one sun in one piece, words that keep their places, no two words over each other, no hole in the bar and nothing caught beside it. `python3 -m unittest tests.test_pocket` does the same for the phone's bar: that it stands in one place and covers nothing, taps, short and long pulls, the finger that slides over the names, the film's handle, the keyboard, turning the phone, every language, the saved listings, and every setting above. `python3 -m unittest tests.test_glass` measures the pixels: what bends and what does not, how sharp text is under the header, the tone on every page and along the whole film, the contrast at every step of every trip, how the glass forms and hands over, that one glass never covers another, that the soft edge adds no colour to a plain page, that the words keep their places, and what a frame costs.

## Where the design comes from

Apple describes the material in words and gives no figures. These are the pages it follows:

- [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), the talk that introduces it;
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) in the Human Interface Guidelines;
- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass).

The width of the band, the strength of the bending, the two lightness limits and all times are this project's own, chosen by eye and then measured. Two things here go further than Apple's text: the light also follows the scroll position, and the header flips on pages by asking the page for its colours.
