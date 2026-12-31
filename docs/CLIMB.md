# The Climb

A free course on youth mental health for ages 13 to 18. Ten camps go up the north face of Everest, and each one has a tent to look round, a lesson, a quick game (Rare Finds) and a storm. A final storm waits below the summit. A camp takes five to ten minutes.

It lives in `src/climb/` and has its own design, so it does not use `static/site.css` or `layout`. The build copies the folder to `/climb/` without changing it.

## Switched on, and what is still to do

The course is switched on (`climb` in `content/modules.json`) and stands at `/climb/`. The search on Start here finds it. It is not in the menu or the footer: `nav` and `footer` on the same line put it there. To switch it off, set `"enabled": false`, run `python3 build.py` and commit what it writes. The Cookies page names it, because progress is saved on the visitor's device, and the build refuses to run with the course on and that line gone.

Tick these off here, with a name and a date, as they are done:

- [ ] **A psychologist or school counsellor has read the wording.** Camp 8 (body image and body dysmorphia) matters most, then 9 (helping a friend) and 10 (getting help). Camp 8 follows eating disorder prevention advice: no weights, sizes, calories, before-and-after pictures or descriptions of disordered eating. Keep it that way; `tests/climb_logic.test.js` checks the words.
- [ ] **Five claims have a source:** morning light and steady wake-up times, anger sitting on top of other feelings, exact words helping with feelings, pushed-away thoughts coming back, and "a couple of weeks" as the point to ask for help.
- [ ] **Somebody has tried it on a real iPhone and a cheap Android phone.** So far it has been tested in Chrome and in Safari's engine on a computer.

The course is in English only.

To look at a change first: `python3 build.py --preview --out /tmp/altiora`, then open `/climb/` on a local server.

## What is in the folder

| File | What it is |
|---|---|
| `camps/camp-1.js` to `camp-10.js`, `content.js` | **Every word of the course.** Change wording here. |
| `logic.js` | The rules: health, moves, which answers count, and the words that open Help. No page needed, so it can be tested alone. |
| `app.js`, `lessons.js` | The screens, the storms and the lesson activities. |
| `pixel.js` | The 8-bit climber in Rare Finds. |
| `world.js` | The camera, and what stands where. It fetches the mountain's code only when the mountain will be shown. |
| `mountain.js`, `mountain-data.js`, `legs/` | The 3D mountain, drawn with WebGL 2 and no library, with the finer ground near each camp. |
| `low.js`, `sky-low.webp` | The low-poly mountain and its sky. |
| `rocks.js` | Generates the rocks and decides where they lie. The graphics card draws all copies of a stone in one go (instancing). |
| `camps3d/` | The tents and gear of each camp. |

On the first visit the course asks which mountain to show, **Realistic** or **Low-poly**, before it fetches anything heavy. The answer is kept with the progress and can be changed in Settings. The lessons are the same in both.

| | Realistic | Low-poly |
|---|---|---|
| First load on a phone | about 2.3 MB | about 0.7 MB |
| Ground | the real shape under a baked photo, finer near each camp (`mountain.webp`, `legs/`) | 4,700 flat triangles coloured from that photo, with the ledges built in (`low.js`, `sky-low.webp`) |

Without WebGL 2 the course shows still pictures and works the same. Its first load is far above the 150 KB of the other pages, because of the mountain. With Save-Data on it leaves out the mountain, the web fonts and the background pictures and stays under the limit (`tests/test_light_pages.py`). It asks for nothing outside the site, needs no account, and sends nothing. It is also the one page that never loads the visitor statistics, and the build stops if it does.

If somebody types something that suggests they may be in danger, or that they are starving themselves or making themselves sick, the course opens its Help page, stops the timer and clears what they typed. Keep that when you change `logic.js`: `tests/climb_logic.test.js` checks it.

## Sources

What Camp 8 says rests on these:

- Body dysmorphia: who gets it, that it is not vanity, what it does to daily life and mood, and that treatment helps. [NHS, Body dysmorphic disorder](https://www.nhs.uk/mental-health/conditions/body-dysmorphia/).
- Feeling bad about your body for a long time can pull your mood down: teenagers unhappy with their bodies at 14 were more likely to have depressive episodes at 18. [Bornioli and others, 2021](https://doi.org/10.1136/jech-2019-213033).
- Around half of the 1,648 people aged 12 to 18 who answered said body image had stopped them to some extent from putting a hand up in class. [Butterfly Foundation, BodyKind Youth Survey 2024](https://butterfly.org.au/get-involved/campaigns/youthsurveyfindings/). Most of those who answered were girls.
- Three weeks of less social media helped with how people felt about their looks. [Thai and others, 2023](https://doi.org/10.1037/ppm0000460), with 220 students aged 17 to 25 who had symptoms of anxiety or depression.

The mountain's shape is from the Copernicus DEM GLO-30, and its surface from modified Copernicus Sentinel data, 2025. Rock textures and some objects are from Poly Haven (CC0). The credits are also in the course's settings.
