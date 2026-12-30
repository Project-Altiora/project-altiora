# Changing pages without a load

Three of the thirteen picks live here: **the door is the thing you press** (10), **every page has a height** (11) and **a listing opens
where it lies** (18). They are one system: the next page is fetched and put into the same document while something of ours covers the
old one. A person's profile (20) is not a page change; it opens over the page (`docs/TEAM.md`).

## What a visitor sees

| Pressed | What happens |
|---|---|
| a link to another page (header, menu, footer, buttons, text) | **the cloud**: one rises or sinks through an engraved bank of cloud, with a scale of heights at the side |
| a programme: a card on the home page, a row or a name on What we do | **the door**: the card, the row or the entry grows into the head of the programme's page |
| a listing: a card, a star, Previous, Next, the last line of a listing | **the line**: the ink line above the card opens into the listing's night head |

The header stays and its glass bends whatever passes behind it. Back does the same the other way round: the programme folds into
the very card it came from, the listing into its line, and the page below stands where it was left. Everything can be interrupted.
Pressing another link in the middle changes the goal at once, Back in the middle turns the picture round from where it is and with the
speed it has, and scrolling or typing while something folds ends the folding.

## Why this way

- The browser's own transitions between two pages do not exist in Firefox (version 155, December 2026), so it would have been a cheap
  version for one of the three.
- A real load freezes the picture for a tenth to a quarter of a second, lets the glass and the small sun appear again, and starts the
  film of the home page from the beginning.

## When a page is loaded the ordinary way

The first page of a visit, always. After that: an account, form or planner page, The Climb (`docs/CLIMB.md`), another language, a file,
another site, a new tab (also with Ctrl, Shift or the middle button), reduced motion and forced colours. Also when anything goes wrong: the
server does not answer within nine seconds or answers with an error, the site was built anew in the meantime (the header's script has
another name), or the browser is too old. The address is already the new one then, so the visitor always arrives.

With reduced motion and with forced colours the script is not even fetched. It comes as soon as the visitor changes that setting.

A link to a place on the same page belongs to the browser. When it is pressed a second time, browsers report it like a step back to the
same entry (`popstate`), so `passage.js` remembers which entry it stands on (`entry`) and moves the page only when that really changes.

`content/heights.json` decides which pages take part: a page without a height is loaded the ordinary way.

## Where things are

| | |
|---|---|
| `src/passage/passage.js` | links, addresses, Back and Forward, fetching, the swap |
| `src/passage/cloud.js`, `bank.js` | the cloud's way, and its drawing |
| `src/passage/door.js` | the door |
| `src/passage/sheet.js` | the line of a listing |
| `src/passage/swing.js` | small helpers, and one movement that can be turned round at any moment |
| `src/passage/start.js` | begins it all, a moment after the page has loaded |
| `src/header/header.css` | the look of the covers (`.cover`, `.d-…`, `.s-…`) |
| `content/heights.json` | the height of every page, in metres |

`header_script` in `altiora/site.py` puts the scripts together into one file, which `src/header/load.js` fetches 300 ms after the page has
loaded.

## How a page is swapped

1. A finger or a pointer on a link already fetches the page (a pointer after 70 ms; with data saving only a real press does).
2. The press changes the address, starts the cover in the first frame, and waits for the page, its style sheets and the full cover.
3. The old page leaves the document as it is and is kept, with its scripts asleep: up to eight pages, so that Back is exact. Team and
   Get help are never kept, because a person or a service that was taken off must be gone.
4. The new page comes in: title, description, language facts, style sheets, `<html>` and `<body>` attributes, the content, and its
   scripts in their order. The header stays the same element; only its links and its mark are changed.
5. When the pictures in sight are ready (at most 0.7 s), the cover opens.

The page's first focus goes to a hidden line with its title, so a screen reader starts at the top. Back returns the focus to the link
that was pressed. The scroll position is kept in the entry of the browser's history (`history.state.y`), and is put back once more after
the page's own scripts have run, because WebKit moves it when a script changes the height of the page.

Nothing is stored on the visitor's device for this. The statistics count a page that came this way like any other
(`docs/ANALYTICS.md`).

## Writing a page that lives with this

- Page-wide listeners go through `hear(target, name, does, options)` from the page's head. It sleeps while the page is put away and ends
  with it. A plain `addEventListener` on `window` or `document` would go on working on the next page.
- Nothing about one page's elements is kept on `window`; it hangs on an element of that page (`docs/FINDER.md` has two examples).
- `document` hears `leave` just before the old page goes, and `page` when the new one stands (`detail.back` says whether it is a kept one).
- What has to stay over all pages carries `data-stay`.
- While the next page is on its way the address in the bar is already the new one. A `<base>` keeps the old page's links and pictures
  right until it has gone.

## The cloud

`paintBank()` draws the bank once, in small slices while nothing else happens, and it is only moved after that. Going to a higher page it
comes from above. The scale at its side counts from the height of the one page to the height of the other, in the visitor's own way of
writing numbers.

The heights belong to the climb and say nothing about Altiora. They are all in `content/heights.json`: change them there. `*` stands
for every page under an address, and `#health`, `#knowledge` and `#opportunity` are the stages of the home film.

**Stripes.** Strong regular stripes that fill much of a screen can be dangerous for people with photosensitive epilepsy. Of the bank at
most 22 % of the screen is strongly striped at any moment (measured from 390 by 844 to 2560 by 1440), below the 25 % that broadcasters keep
to. Anyone who changes the drawing has to measure that again: fine lines close together are fine, broad regular ones are not.

## The door

The paper of the pressed thing grows to the size of the window while its engraving grows into the picture at the head of the page. What
was only a row of words gets the engraving on the way. Three things make the end invisible:

- `.d-hall` and `.d-frame` have the same rules as the head of a programme page (`.prog-hero .art` in `static/programmes.css`), so the door
  knows where the picture will lie before the page has arrived. **Change them together.**
- The picture's box is a whole number of pixels on both sides (`round()` in both files). With parts of pixels every browser rounds in
  its own way: WebKit drew the picture up to 1.4 pixels away from the others.
- The prints are aligned to their upper left corner (`preserveAspectRatio="xMinYMin"`, written by `tools/trace.py`). Firefox makes a
  picture for a canvas one pixel too wide at some sizes, and would put a centred drawing half a pixel to the side.

Page and door then lie on each other within 0.02 pixels in Chromium, WebKit and Firefox, also mirrored for Arabic and Urdu.

## The line of a listing

Each card of the finder has a line of ink above it. That line thickens into the night head of the listing's page while cream opens below
it, and thin lines follow both edges like a wake. From the star chart the same line grows out of the star. Next and Previous come from
below and above. They follow the visitor's own filtered order (`static/detail.js`), and leave a single entry in the history, so that Back
always leads to the list.

## Checking it

`tests/test_passage.py` checks the heights and the pictures of the doors, and uses the pages in a browser: links, Back and Forward,
changes of mind at several moments, five quick presses on Next, a server that is slow or broken, the keyboard, what must stay an ordinary
load, that something moves in the first frames and nothing runs afterwards, and that the door lies exactly on the page. Single checks run against any
running copy of the site: `node tests/passage_browser.js '{"base": "http://127.0.0.1:8000", "check": "doors,fit"}'`.
