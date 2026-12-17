# Project Altiora

*Ad Altiora. Towards higher things.*

The website for Project Altiora, a global youth-led organisation uniting young people across borders to address inequalities in health, knowledge and opportunity. A project by Yale Young Global Scholars.

## What is here

| Path | What it is |
|---|---|
| `index.html` | The whole site in one file. This is the only file a host needs. |
| `src/shell.html` | The page itself: styles, the home page, the scholars list and the scripts. |
| `src/parts/` | The Health, Knowledge and Opportunity sector pages. |
| `src/data/` | The text of the four programme pages, one JSON file per foundation. |
| `src/media/` | The sector pictures, the intro film and clips, and an animated-picture copy of each clip. |
| `build.py` | Puts everything in `src/` together into `index.html`. |

## Putting it online

Upload `index.html` to any static host. Nothing else is needed: fonts, pictures and clips are built into the file.

- **Cloudflare Pages:** connect this repository, leave the build command empty and set the output directory to `/`.
- **GitHub Pages:** Settings, Pages, deploy from the `main` branch, root folder. The repository must be public on a free GitHub plan.

## Changing things

Edit files in `src/`, never `index.html` directly, then rebuild:

```
python3 build.py
```

Needs Python 3 and nothing else.

- **Scholars** (names, interests and the programme each belongs to, intros, photos): in `src/shell.html`, find `EDIT SCHOLARS HERE`.
- **Programme pages:** edit the text in `src/data/health.json`, `knowledge.json` or `opportunity.json`. Add `"reviewed": true` to an entry to remove its "Draft page" tag once the group has checked it.
- **Sector pictures and clips:** replace the files in `src/media/`, keeping the same names.

## Status

- The four programme pages (Health & Medical, Mental Health & Psychological Wellbeing, Financial & Digital Literacy, Youth Innovation & Entrepreneurship) are first drafts and carry a "Draft page" tag until the group has reviewed them. The earlier 27 focus-area pages are in the git history.
- Scholar intros are not written yet, and profile boxes show initials until photos are added.

## Credits

- Sector pictures, clips and the intro film were generated with Higgsfield.
- Typefaces: Instrument Serif and Instrument Sans, SIL Open Font License 1.1.
- Altiora is an education project, not a crisis or medical service.
