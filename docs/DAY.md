# The day goes by

Below the film, scrolling takes you through a day. The home page goes on in the night the film ends in, dawn breaks beside the founder's letter, What we do stands in full daylight, Team in gold, and the sun sets over the footer. Every other page has its own hour at the top and ends in the same dusk.

The little sun on the rim of the header keeps the time: half risen at the top of a page, highest in the middle, set with the dusk (docs/GLASS.md, "One sun"). It is the only sun beside the film's.

It is only light. The colours are painted on the page itself, so the day goes by because the page goes by: no script, nothing runs while someone scrolls, and it is the same with reduced motion, without JavaScript and while saving data.

The one hour that comes by itself is the very first: a visit to the home page opens at night, and dawn spreads from the sun (below, "First light").

## Where it is

| Where | What |
| --- | --- |
| `src/day/day.css` | What every page shares: morning, noon and late light, the dusk before the footer, the footer's night and the stars. Goes into both the home page and `static/site.css`. |
| `src/journey/home.css` | The home page: `.letter` (night to dawn), `.work`, `.reach` and `.team` (morning, noon, gold). |
| `static/site.css` | The other pages: `--hero` is the sky at the top of a page, `#main` the light behind the reading. |
| `src/day/night.css` | The night at the top of Opportunities and Team and the strip of daybreak under it. Goes into their own stylesheets (`src/sky/sky.css`, `static/team.css`), because no other page needs it. |
| `src/journey/dawn.js`, `dawn.css` | First light: the night over the hero and how it lifts. Both stand inside the home page itself. |

## The hours

| Page | Top of the page |
| --- | --- |
| Home, below the film | night with stars, then dawn |
| Start here | sunrise, in its picture |
| About, Find local help, Privacy, Terms, Cookies, Accessibility, Corrections | a clear blue noon |
| Contact | late afternoon |
| Opportunities | night, with a constellation of listings (docs/FINDER.md), and the break of day in a strip above the list |
| Team | the same night, with the team in orbit (docs/TEAM.md), and the same break of day; early morning while nobody is published |
| Everything else | early morning |

A programme opens in the light of its own picture (`static/programmes.css`).

## First light

The night is a layer of its own in front of the hero (`.dawn`): a sky and a sea with a spark on the horizon, exactly where the sun of the hero stands, and the words in cream. As soon as the picture behind it is there, a band of dawn colours rises from the horizon and another one runs down over the water, and what they leave behind is the day that was there all along. It takes 0.8 seconds, the whole page is light after 0.55, and then the layer is gone.

- **The words are there from the first frame and never move.** The layer has two copies of them, a cream one and a dark one, each cut off at the line where the band is as light as it is dark (`--line`). So a letter is cream above that line and dark below it, and it can be read at every moment. The boxes travel and what is in them travels the other way by the same amount, which keeps the words on the same pixel. The real words lie underneath, and only they exist for a screen reader.
- **Any input ends it.** A wheel, a touch, a press, a key, the focus or a scroll fades the night out in 0.12 seconds, and the input itself counts as always: the film goes to Health, the link opens. Moving the pointer does not count, or nobody with a mouse would ever see the dawn.
- **It waits for nobody.** The dawn begins when the hero's picture has been decoded, and after 1.2 seconds in any case, over the plain colour of the stage.
- **Once per visit.** `first.js` decides before anything is painted: only the first page of a tab, opened by an address or a link, without a place in the address. Not after a reload, not on the way back, not when the logo brings somebody home. The browser's own history answers that, so nothing is stored.
- **Not for everybody.** No night with reduced motion, data saving, forced colours, more contrast or without JavaScript. If anything in the script fails, the night is taken away at once, and 1.5 seconds after it began at the latest.
- **Only `transform` and `opacity` move**, so the browser's compositor does the work while the page is still loading. The film's first pictures are fetched during the dawn, but the film is prepared only when it is over, unless somebody already scrolls (`lit` in `journey.js`).
- **The header reads the night too.** `self.dawn` says whether it is still dark behind the name (`sky`) and behind the phone's bar (`sea`). The event `dawn` tells the header when that changes.

`tests/test_dawn.py` checks all of this in a real browser, and measures the words at twelve moments in nine sizes and languages.

## Rules

- **Words never stand in between.** Dark ink needs light behind it, cream needs night. The colours in the middle (rose, plum) have no words on them: beside the letter the words are on paper, and the dusk is an empty strip. `tests/test_day.py` measures every line of text on every page and wants 4.5 to 1.
- **The night of the letter begins in exactly the black the film ends in** (`#020207`). While the page slides over the film, a soft edge runs ahead of it (`.film.playing .page::before`), so no line shows between the two.
- **Gradients use percentages, colours in full.** The glass header reads the colours behind it from the gradients themselves (docs/GLASS.md) and understands these.
- **The stars are irregular on purpose** and small. On Opportunities a star is a listing, so that night has no other stars at all, and the night of the Team page has none either: there the lights are people.
- Printed pages and Windows contrast themes leave the sky out.

To change an hour, change the colours in the place above, look at the page at 1440 by 900 and 390 by 844 from top to bottom, and run `python3 -m unittest tests.test_day tests.test_dawn`.
