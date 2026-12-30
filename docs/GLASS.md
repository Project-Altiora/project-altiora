# The glass of the header

The header is one piece of glass, modelled on Apple's Liquid Glass. Its rim bends what passes behind it and splits the light into red, green and blue, like a real lens. Its middle stays calm, so that words can be read. It forms out of nothing, splits in two when the page moves on, and grows into a menu as one and the same shape.

It looks the same in Chrome, Edge, Safari and Firefox, because the project draws it itself. No browser is asked to bend its own picture: only Chromium can (WebKit bug 245510 was still open on 29 December 2026).

The same glass is used in four places and nowhere else:

- the header on wide screens;
- the bar at the bottom on phones, on tablets held upright and in low windows (up to 1020 pixels wide or 500 high);
- the menu that grows out of that bar, and the list of languages that grows out of the header;
- the bar with the saved listings in the finder.

Cards, sections, buttons, filters and dialogs stay solid. Glass never lies on glass.

## Where things are

| File | What it holds |
|---|---|
| `src/header/header.css` | Sizes and places of the bar, the plain bar that stands there before the glass, and the solid versions. |
| `src/header/header.js` | The bar itself: when it splits, how a menu opens, where the sun stands and how it is dragged. |
| `src/header/glass.js` | What the glass does over time: forming, following, growing, light or dark, and when it may rest. |
| `src/header/lens.js` | The drawing (`GLASS_LIGHT`) and its numbers (`GLASS_LOOK`). `createLens` draws over a page, `createFilmLens` over the film. |
| `src/header/echo.js` | The painter: a second, small picture of the page, which the glass bends. |
| `src/header/load.js` | Fetches all of this (24 KB) at the first sign of a hand, so that it does not delay a page. The home page with the film fetches it at once. Other scripts hear the same sign: `window.altioraHand`, and the event `hand` on the document. |

`header_script` in `altiora/site.py` puts the files together.

## How it is made

**Over the film** the glass is drawn into the film's own canvas, right after the film (`lid.lay`). It copies the strip of the picture that lies behind it and bends that.

**Over a page** a script cannot read what the screen shows. So the painter draws the page a second time: `echo.js` walks through the elements behind the glass and paints their grounds, borders, pictures, gradients, letters and signs into tiles of 128 pixels. The lens keeps those tiles in a ring and only paints one when it comes near, so scrolling costs a move of the ring and not a new picture. `tests/test_glass.py` compares the painter's picture with the page itself.

What the painter knows, and what a change to a page must respect:

- It paints in the order of the document and does not know `z-index` among elements that lie on each other. Put what lies on top later in the document.
- It knows `::before` and `::after` only when they are placed absolutely or stand in a flex box. Something large behind the glass should be a real element: the sea at the foot of the home page is one for this reason.
- It knows `clip-path: polygon()`, `mask` with a picture, `transform`, `rotate`, `scale` and `translate`, closed `<details>`, canvases, form fields and their hints. It does not know filters, blend modes, text shadows or other shapes of `clip-path`.
- It skips `header`, `.tray`, dialogs and everything in `[hidden]`.

It notices changes by itself. When something behind the glass changes, the glass shows it one frame after the page. When something moves behind it, the painter follows it, but spends at most about a quarter of the time on it: on a slow phone the picture behind the glass then follows a little later, and the page itself stays smooth.

**The bending** is worked out once, as if light went through a slab with a rounded edge (`bendTable`): how far a ray is moved at each distance from the rim, once for red, green and blue. At the rim the glass shows what lies further in, the inner third moves nothing. The middle (from about a third of the way in) is softened by 7 pixels and gets a thin tint, the rim gets neither.

**Light** runs along the rim. It wanders with the scroll position and follows a pointer near the bar. The small sun warms the glass around it.

## Numbers

All of them stand in `GLASS_LOOK` in `lens.js`, except where the table says otherwise.

| Number | Name | Value |
|---|---|---|
| Width of the band that bends | `band` | 23 pixels, 30 % more while a menu is open |
| Thickness of the slab and height of its edge | `thick`, `rise` | .78 and .75 of the band |
| How far red and blue part | `split` | .2 |
| Softness of the middle | `soft` | 7 pixels |
| Tint by day and by night | `day`, `dusk` | the cream of the plain bar, and a dark blue |
| How finely light and dark can change along the bar | `GLASS_COLS` | 64 steps |
| Room around the glass for its shadow | `GLASS_ROOM` | 52 pixels, less where the window ends |
| Sharpness | `most` | at most 2 pixels to a pixel |
| Forming and melting | `form` in `tick()`, `glass.js` | 420 ms and 260 ms |
| The spring of a growing menu | `glide(three …)`, `glass.js` | 90 % open after .23 seconds, 90 % closed after .18 |

The rim shows an edge that lies 12 pixels inside it a second time, 2 pixels from the rim in red, 3 in green and 4 in blue. In the middle the same edge stands where it is, in every colour. Chromium, WebKit and Firefox agree on this to a tenth of a pixel, over the film and over a page. `tests/test_glass.py` measures it.

## Light or dark

The glass looks at its own softened picture, at 64 places along the bar, and every word decides for itself: dark letters on light ground, cream letters on dark ground. Below a lightness of .43 a word turns cream, above .56 it turns dark, and in between it stays as it is, so it never flickers. The tint turns with the words, softly from one word to the next, so half the bar can be night while the other half is day.

- On phones the whole bar takes one tone, because there it is only one or two words wide.
- The name and the small line under it are judged together. Where the ground is too close to the colour of the letters, the tint becomes stronger behind those words only (`hold` in `GLASS_LIGHT`), down to the line under the name.
- A menu takes its tone when it opens. It turns less easily than the bar (below .46 and above .6 of its whole ground), because a large piece of glass that flips is unpleasant.

Words keep 4.5 to 1 against what is really seen behind them, on every page and at every place, measured in the finished picture. Reading the picture back never makes a frame wait: it goes through a buffer and is collected when it is ready.

## The bar

- **Wide screens.** At the top of a page the bar is one piece. After 90 pixels it splits into a drop with the name and a drop with the menu, and joins again above 40. No word moves when it does.
- **The line under the name** says who runs Altiora. It shows on the home page while the film shows Health, Knowledge or Opportunity. At the opening the headline says it.
- **Phones.** The name stands at the top of the page and leaves with it. The bar stands at the bottom with the name of the place, the sun and "Menu". After 90 pixels it shrinks to a drop around "Menu", so it covers as little as possible, and the end of every page leaves room for it. In low windows (a phone on its side) it stands at the end side. The button is always exactly as big as the drop that shows, with and without glass: a finger beside it reaches the page, and the focus ring runs round the drop (`tuck` in `header.js`, `--gap` in `header.css`). The check `pill` holds this.
- **The sun.** There is one, and it stands under the page the visitor is on. It can be dragged to another name: letting go opens that page, and over the film it plays the film there. Letting go less than half way still finishes the move towards the side it was dragged to. On pages the menu does not name, such as Privacy, there is no sun.
- **Menus** can be opened, turned round and closed at any moment. Escape, a press outside, a link and leaving with Tab close them.
- **A menu opened before the glass is there stays open.** The first press is also what fetches the glass. When it arrives it lies down under the open menu, and only then the solid ground fades away. A header that is built again, because the window changed from wide to narrow, does close it. The check `first` holds this.

## Settings a visitor can have

| Setting | What they get |
|---|---|
| Reduced motion | The same glass, bending and all. It is there at once, menus open and close at once, and no light moves with time. |
| More contrast, less transparency | A solid bar and menu with a border. |
| Forced colours (Windows contrast themes) | The same in the visitor's own colours. |
| No JavaScript, no WebGL, or a lost graphics card | The plain bar: cream, 74 % solid, blurred. Everything works. After a lost card the glass comes back, up to three times. |
| Print | No bar. |

## What it costs

Nothing runs while the page rests: no frame, no drawing. After a change the glass keeps drawing for a quarter of a second, because WebKit can show a canvas one drawing late. It also goes on until it has read back how light the last picture is. The answer comes a few frames later, on a slow graphics card much later, and without it the words could keep the colour that suited the picture before.

While something moves, a frame is three small passes: two that soften the strip at half its size, and one that draws the glass. No frame waits for the graphics card. The film's own cost does not change, because its picture is copied, not drawn again.

The script weighs 24 KB of the 150 KB a page may have (`docs/BACKEND.md`, "How heavy a page may be"). `tests/test_light_pages.py` counts it: the page as it arrives and the glass, which comes with the first sign of a hand, have to fit together.

## Changing things

- **A tint or a number of the lens:** change `GLASS_LOOK`, then run `tests.test_glass`. The plain bar in `header.css` (`--pane`) must keep the same cream, or the bar changes its colour when the glass arrives.
- **A new look on a page:** if it uses something the painter does not know (see above), teach the painter, or the glass shows something else than the page. The test names the page and the strip.
- **Another bar of glass:** `altioraGlass(host, { words, plan, step })`, as `static/finder.js` does for the saved listings. `words` are the elements whose colour follows the ground, `plan` says where the glass lies. Never put it over other glass, never give the host a `transform` or a `filter`, and give the page room so that nothing stays covered.
- **Widening the bar near the edge of the window:** the canvas is wider than the bar, for the shadow. `measure()` in `lens.js` cuts it at the window. If that breaks, every page can be pushed sideways.

`python3 -m unittest tests.test_glass` measures all of this in Chromium. The same script runs in the other engines if Playwright has them; that is how the numbers above were compared.

## Where the design comes from

Apple describes the material in words and gives no figures. These are the pages it follows:

- [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) and [Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/), the talks that introduce it;
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) in the Human Interface Guidelines;
- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass).

The width of the band, the strength of the bending and all times are this project's own, chosen by eye and then measured. Three things differ from Apple's: light and dark are decided word by word along the bar, because this header is much wider than a phone's; the light also follows the scroll position, because a computer cannot be tilted; and the sun that lives in it is Altiora's.
