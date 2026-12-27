# The day goes by

Below the film, scrolling takes you through a day. The home page goes on in the night the film ends in, dawn breaks beside the founder's letter, What we do stands in full daylight, Team in gold, and the sun sets over the footer. Every other page has its own hour at the top and ends in the same dusk.

The little sun on the rim of the header keeps the time: half risen at the top of a page, highest in the middle, set with the dusk (docs/GLASS.md, "One sun"). It is the only sun beside the film's.

It is only light. The colours are painted on the page itself, so the day goes by because the page goes by: no script, nothing runs while someone scrolls, and it is the same with reduced motion, without JavaScript and while saving data.

## Where it is

| Where | What |
| --- | --- |
| `src/day/day.css` | What every page shares: morning, noon and late light, the dusk before the footer, the footer's night and the stars. Goes into both the home page and `static/site.css`. |
| `src/journey/home.css` | The home page: `.letter` (night to dawn), `.work`, `.reach` and `.team` (morning, noon, gold). |
| `static/site.css` | The other pages: `--hero` is the sky at the top of a page, `#main` the light behind the reading. |

## The hours

| Page | Top of the page |
| --- | --- |
| Home, below the film | night with stars, then dawn |
| Start here | sunrise, in its picture |
| About, Find local help, Privacy, Terms, Cookies, Accessibility, Corrections | a clear blue noon |
| Contact | late afternoon |
| Everything else | early morning |

A programme opens in the light of its own picture (`static/programmes.css`).

## Rules

- **Words never stand in between.** Dark ink needs light behind it, cream needs night. The colours in the middle (rose, plum) have no words on them: beside the letter the words are on paper, and the dusk is an empty strip. `tests/test_day.py` measures every line of text on every page and wants 4.5 to 1.
- **The night of the letter begins in exactly the black the film ends in** (`#020207`). While the page slides over the film, a soft edge runs ahead of it (`.film.playing .page::before`), so no line shows between the two.
- **Gradients use percentages, colours in full.** The glass header reads the colours behind it from the gradients themselves (docs/GLASS.md) and understands these.
- **The stars are irregular on purpose** and small. Where a star stands for something (Opportunities), the ones in the background must not look like it.
- Printed pages and Windows contrast themes leave the sky out.

To change an hour, change the colours in the place above, look at the page at 1440 by 900 and 390 by 844 from top to bottom, and run `python3 -m unittest tests.test_day`.
