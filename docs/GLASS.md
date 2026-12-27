# The glass of the header

The header is one piece of glass, modelled on Apple's Liquid Glass. It bends what passes behind its rim, keeps its middle calm so that words stay readable, carries a light that moves, and turns dark over dark content and light over light content.

The same glass is used in four places and nowhere else:

- the header, on the home page and on every other page;
- the phone menu, which grows out of the header as part of the same shape;
- the language list, which opens under its button on wide screens;
- the bar with saved listings in the finder.

Cards, sections, buttons in the text, the filters and the dialogs stay solid. Glass never lies on glass: while an open menu would lie over the bar with saved listings, that bar withdraws, and on a phone the language list opens inside the menu.

## Where things are

| File | What it holds |
|---|---|
| `src/header/header.css` | Sizes, tints, the rim, the calm middle, the soft edge under the header, and the solid versions. The home page and the other pages share it. |
| `src/header/glass.js` | Everything that moves: bending, light, tone, softness, and how a menu grows. |
| `src/journey/film.js` (`GLASS`) | The bending over the film, drawn by the film's own renderer. |
| `src/journey/story.js` (`NIGHTFALL`) | The place in the film where the header turns dark. |
| `altiora/site.py` (`layout`), `altiora/pages.py`, `altiora/i18n.py`, `src/home.html` | The markup: `<span class="glass">` as the first part of each control, and `<span class="edge">` in the header. |

## What it is made of

From back to front:

1. **The soft edge** (`.edge`). Text loses its sharpness before it reaches the glass: a strip that ends 32 pixels below the header blurs what is behind it, fully behind the header and less and less below it. It adds no colour of its own, so plain paper beside a picture stays as it is. It is only there while something has scrolled under the header.
2. **What is behind, bent and softened.** Over the film, the film's renderer draws it, so it works in every browser. On the other pages it is an SVG filter inside `backdrop-filter`. Only Chrome, Edge and other browsers built on Chromium can do that. Safari and Firefox show the same glass with a blur and no bending.
3. **The tint** (`--tint`, `--base`) over the whole shape, and a second layer of it over the middle (`--core`). The band along the rim has only the first layer, so the bending shows there. No word, logo or icon stands on the band.
4. **The rim**, a line 1.3 pixels wide with two lights that move along it.
5. **The words.**

## Numbers

| Number | Where | Value |
|---|---|---|
| Width of the band that bends | `SLIM.band`, `--band` | 0.135 of the header's height (8 pixels at 1440, 7 on a phone); 13 pixels while a menu is open |
| How far the rim moves what is behind it | `SLIM.deep` | 0.4 of the header's height, falling to nothing at the inner end of the band; 34 pixels while a menu is open |
| Tints from light to dark | `TINTS`, and `--tint`, `--base`, `--core` | four steps |
| Turning light or dark | `FLIP` | 260 ms |
| Forming | `FORM` | 340 ms |
| Letting go of the bend while the edge of the sliding page rushes past | `BOW` | 48 ms |
| How often a scrolling page is looked at | `LOOK` | at most every 90 ms |
| How often the shadow and the blur change | `STEP` | every 45 ms |

The styles and the script need the same band and the same tints. `tests/test_glass.py` compares them, and works out the contrast of the header's words over black, grey and white at 200 steps from light to dark: it never falls below 4.5 to 1, whatever is behind the glass.

## Light or dark

Over the film the tone depends on the film's position alone (`NIGHTFALL`), so it is the same forwards and backwards. The film decides until the edge of the page has passed the middle of the header; at that moment the glass looks at the page, at all twelve points at once, and only at the page. The film's picture knows nothing of the glass: time only plays a part inside the header.

On the other pages a script cannot read what the screen shows. `look()` asks the page which elements lie behind twelve points of the glass and works out their colour from their backgrounds, gradients and pictures: of a gradient it takes the colour at that very point, of a picture a copy of 24 by 24 pixels is enough. Below a lightness of 46 the glass turns dark, above 54 it turns light, and in between it stays as it is, so it never flickers. When a menu opens, the glass looks at all twelve points at once, so a menu opened in the middle of scrolling suits the place where it opens. From then on it keeps its tone, because large pieces of glass do not flip.

`look()` also counts how much text is behind the glass. More text means more blur and a stronger shadow. Over plain paper the shadow fades.

While one page changes to another the browser hides what lies behind any point from scripts. The glass therefore looks at all twelve points just before (`passing`), so the header already has the right tone in the first frame, and once more when the change is over (`passed`, docs/PASSAGE.md).

A page that opens on a dark picture says so in its HTML, so that the header does not start light: `night=True` in `layout()`, and `first.js` for the home page opened at `/#opportunity`.

## Light, touch and shape

- The two lights on the rim follow the scroll position. When a pointer is within 60 pixels, they follow the pointer.
- Under a pointer the glass brightens and swells a little. A press makes both stronger, where the finger is.
- The glass forms by bending more and more. It never fades in. Where the film ends and the page begins, the film's glass stops bending before the edge of the page reaches it, the page's glass takes over at that moment, and bends again. If the film stops for good (the words no longer fit, or the graphics card is lost), the page's glass takes over at once.
- The phone menu grows downwards from the end where its button is, as one shape with the header, and becomes thicker: more shadow, more blur, a wider band. The language list grows out of its button the same way. Its words show only where there is glass behind them. Over the film they wait until the page has taken the glass over. A line under a name marks the page the visitor is on, as in the wide bar.

## Settings a visitor can have

| Setting | What they get |
|---|---|
| Reduced motion | No moving light, no swelling, no growing: every state is there at once. |
| More contrast, less transparency | A solid header, menu and bar with a border. |
| Forced colours (Windows contrast themes) | The same in the visitor's own colours, over the film too. |
| No JavaScript | The glass with a blur, light on light pages, and the menu as a solid sheet. |
| Print | No glass. |

## What it costs

Nothing runs while the page rests. Over the film a frame draws what it drew before this glass came: the picture, its stars, the strip behind the header and the header itself. There is no further pass over the whole screen, and nothing is read back from the graphics card. When the film lowers its resolution on a slow device, the strip follows.

On the other pages a frame moves two lights, which needs no painting, and does at most one of the heavier jobs, so that it stays short on a slow phone: it looks at three of the twelve points behind the glass, or it changes the shadow and the blur, which have to be painted again. While the glass turns light or dark it looks at nothing. Keep to that when you add something: read first, write afterwards, and share the turn (`turn` in `run()`) with the other jobs that paint.

The script weighs 8.5 KB and the styles 3 KB of the 150 KB a page may have (`docs/BACKEND.md`, "How heavy a page may be").

## Changing things

- **A colour behind the words:** change the tint in both files, then run `tests.test_glass`. It fails if a word could become hard to read over any background.
- **The header's height:** `--bar-h` in `header.css`. The band and the bending follow, and so does `--inset`, the room between the round buttons and the rim.
- **The words in the header:** they stand where the home page has always had them. Only on screens under 340 pixels do they move together, because Menu would otherwise stand on the band that bends.
- **A new control on this layer:** put `<span class="glass" aria-hidden="true"><i></i></span>` first in it, give it `--r` and `--band`, and add a line with `pane()` in `glass.js`. Do not put it on top of other glass, and leave everything in the page itself solid.
- **A new dark section at the top of a page:** pass `night=True` to `layout()`.

Check a change at 1440 by 900 and 390 by 844: scroll slowly and quickly in both directions, hover, press, open the menu and the language list, and try every setting in the table above. `python3 -m unittest tests.test_glass` measures the pixels: what bends and what does not, how sharp text is under the header, the tone on every page and along the whole film, the contrast at every step of every trip, how the glass forms and hands over, that one glass never covers another, that the soft edge adds no colour to a plain page, that the words keep their places, and what a frame costs.

## Where the design comes from

Apple describes the material in words and gives no figures. These are the pages it follows:

- [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), the talk that introduces it;
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) in the Human Interface Guidelines;
- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass).

The width of the band, the strength of the bending, the two lightness limits and all times are this project's own, chosen by eye and then measured. Two things here go further than Apple's text: the light also follows the scroll position, and the header flips on pages by asking the page for its colours.
