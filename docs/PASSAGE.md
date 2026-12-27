# Going from one page to another

Every page of the site is a real page with its own address. Nothing is swapped inside a page, and no script from another page is ever run. What a visitor sees between two pages is one system with four moves:

- **A door.** A card, a row or an entry you press opens into its page, and Back folds the page into the same card.
- **A climb.** Between pages at different heights you rise or sink through cloud, and an altimeter counts the metres.
- **A step sideways.** From one listing to the next or back to the one before, a soft light passes from side to side.
- **A plain change.** Between pages at the same height the old words go and the new ones come, never both at once, while the header stays where it is.

The header is never part of the change. It is one live piece from page to page: the old page writes down where the sun is, the size of the bar and its tone (`leaving`), and the new one goes on from there (`bar.was`, docs/GLASS.md). On a phone that is true of the bar at the bottom (`.hold`). The logo at the top belongs to the page there and changes with it.

It uses the browser's own page transitions (`@view-transition`, Chrome and Edge 126, Safari 18.2). A browser without them, or without the Navigation API, changes pages the usual way, and so does everybody who asks for reduced motion or has switched scripts off: a page transition catches every press while it runs, and only a script can pass it on. The page is complete either way.

## The rules

1. **The press is answered in the first frame.** A pressed card gets a ring at once; with a climb the cloud looks in and the altimeter appears. Then the new page takes over from exactly there.
2. **Words never travel.** The words of the new page stand in their final place from the first frame and only fade in. What moves is the window they are seen through, the cloud, and a picture that both pages share.
3. **Nobody waits.** The new page can be scrolled, pressed and read while it is still arriving. Back or Forward in the middle turns the move round from where it is.
4. **Nothing is kept in the visitor's browser.** The Cookies page lists everything the site stores, and these moves are not on it. What a page must know about the page before travels in the browser's own history entry (`navigation.updateCurrentEntry`), which ends with the tab.
5. **The numbers belong to the climb.** They show only while a page changes and for less than a second after it. No page at rest shows its height.

## Where things are

| File | What it does |
|---|---|
| `src/passage/stub.js` | The few lines in the head of every page. They load the rest when somebody first moves the pointer, touches or tabs, and at once when the visitor came from another page of the site. |
| `src/passage/door.css` | On every page: switches the browser's page transitions on, and the ring of a pressed card. |
| `src/passage/passage.js` | Works out which move it is, sets it up on both pages, passes presses on, fetches ahead. |
| `src/passage/passage.css` | The moves themselves. The build puts it inside the script. |
| `src/media/passage/bank.avif` | The cloud, 720 by 400 pixels, 9 KB. It repeats sideways. |
| `content/heights.json` | The height of every page, in one list. |
| `static/pager.js`, `static/listing.css` | The arrows and the row "Next" on a listing. |
| `tests/test_passage.py`, `tests/passage_browser.js` | The checks. `tests/ways.js` holds what they share with `tests/pager_browser.js`. |

`passage()` in `altiora/site.py` puts them together. The script and the cloud load after the first paint, so a first visit pays about a quarter of a kilobyte for all this.

The cloud is our own picture, computed, not photographed: a block of noise with a flat base, lit from above and in front, in the rose and cream of the site. A second, smaller layer of the same cloud lies behind the first, so that its thick middle has no gap through which the old page could show.

## Doors

A box becomes a door with `data-door`. Its value names the picture that waits behind it, which is fetched when the pointer comes near (it can be empty). The box needs one link to the page, or is that link itself. Doors today: the four cards on the home page, every row and entry on What we do, "More programmes" at the end of a programme page, every listing on Opportunities and Volunteer (its title and "Details"), every star (its own answer to a press is to grow), the row "Next" at the end of a listing.

On the way in, the new page is drawn at full size behind a window that starts as the card and opens to the whole screen (`clip-path`, 0.4 s). On the way back the old page fades into its own ground colour while the window closes on the card (0.36 s). An entry with a picture hands it over: the same picture grows into the head of the page and comes back.

The page that is left writes down which door was used. Back folds into it only while that door is in the window; if it is not, the change becomes a climb. A page can put its door in place first: it hears `arriving` just before the way is chosen. The list of listings uses that to bring the card of the listing shown last into the window.

## Steps

`Next` and `Previous` on a listing (`rel="next"` and `rel="prev"` in `.pager`) lead sideways. The old words fade into a strip of light as wide as 280 pixels, which crosses the page in 0.28 seconds, and the new ones come out behind it; the two are never seen over each other. In Arabic and Urdu it runs the other way. The arrows stand at the same place on every listing, so you can press again without looking.

- **A step takes the place of the page before it** (`location.replace`), as long as there is a list to go back to. So one Back, Escape, or the link in the path leads to the list, however many listings were looked at. Without a list behind it a step is an ordinary link.
- **Every press counts.** The number beside the arrows answers in the first frame, also while a page is still loading. A press whose beginning fell on the old page and whose end fell on the new one still counts, and so do presses in the moment in which neither page can hear anything: the next one brings them along, because the browser goes on counting quick clicks from page to page. (Fingers are not counted that way; a tap in that moment, about a twentieth of a second, is lost.)
- **It can be taken back.** Escape, the browser's own Stop, or a step back to where you are ends the loading and puts the number right.
- After the first step the listing that follows in that direction is fetched ahead.

## Climbs

`content/heights.json` gives every page a height in whole metres. The build refuses anything else, and a test refuses a page without a height or a height without a page. A difference under 15 metres is a plain change. The heights are a picture of the site, not facts: legal pages lie near the sea, Start here stands on a hill, the programmes in the mountains, the opportunities and the team above the clouds, and the three stages of the film have the heights they show, up to orbit. Below the film the home page is the ground: whoever leaves from the letter or from What we do starts at 0 m, although the address may still name a stage.

The cloud bank crosses the screen in 0.46 s, down when you rise and up when you sink, and is thicker the further you go. Its thick middle hides a soft edge between the old page and the new one. Only transforms move: the new page sits in a tall clipped box that slides, and slides back inside it by the same amount.

The altimeter stands in the free margin beside the page. On screens up to 740 pixels wide there is no margin, so only its number shows, in the top corner opposite the logo, where no page has words.

## Fetching ahead

With a mouse, a page is fetched when the pointer rests on its link for a moment (speculation rules, `moderate`); on a touch screen when the finger comes down (`conservative`). Account pages and the server's own addresses are left out. Only the page itself is fetched, never run, so the statistics count nobody who did not come. With `Save-Data` nothing is fetched ahead, no picture travels and pages change plainly.

## In the middle of a move

- During a page transition the browser gives every press to the page's root and not to the button under the finger. `passage.js` finds the button and presses it, if that part of the new page is already showing. Presses in the header always count.
- `elementsFromPoint` sees nothing but the root either. The header's glass, which looks at what lies behind it, therefore chooses its tone just before the move (`passing`) and looks again after it (`passed`).
- A browser shows a page as soon as its first part has arrived. A move needs the whole of it, or the card to fold into is missing and the page grows while it opens. So on a change inside the site the new page waits for its own footer (`<link rel="expect" href="#foot">`, written by `stub.js`), but never longer than 0.9 seconds: then it shows what is there. A first visit and `Save-Data` never wait. The footer therefore needs `id="foot"` on every page.
- On the way back it waits for its scripts too, up to `#end`, the last thing on the page: the list must be filtered and in its order before anybody sees it. They come from the browser's cache then. For this the scripts of a page are not deferred; they stand at its end, one after the other.
- What is half done travels as a marked box in the old page (`frame`, `door`, `bank-was`), so that the next page can start from the same place.
- A page that never arrives lets go again: Escape, the browser's Stop, or eight seconds take the ring or the cloud away.
- A press that is passed on ends the move at once. What belongs to the old move is cleared before the press is passed on, never after it, or it would clear the new one.

## Changing things

- A new kind of card: give it `data-door`, nothing else.
- A new page: give it a height. The test says so if you forget.
- Never give two things on one page the same `view-transition-name`: the browser then skips the whole move.
- Do not animate the position of `main` or of anything in it when a page loads. The browser remembers positions for Back while the animation runs, and Back then lands that far off. Until December 2026 every inner page came back 5 pixels too low for that reason.
- Playwright's small headless browser has no page cache for Back and Forward. `chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] })` starts the full one, which has. Both must work.
- The checks allow a move 620 ms from its first frame to its last. Only the way back to the film may take 1.5 seconds there: a computer without a graphics card needs up to half a second to draw the film once, and the move is over only after that.
