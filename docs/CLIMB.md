# The Climb

A free course on youth mental health for ages 13 to 18. Nine camps go up the north face of Everest, and each one has a tent to look round, a lesson, a quick game (Rare Finds) and a storm. A final storm waits below the summit. A camp takes five to ten minutes.

It lives in `src/climb/` and has its own design, so it does not use `static/site.css` or `layout`. The build copies the folder to `/climb/` without changing it.

## Before it goes live

The course is switched off (`climb` in `content/modules.json`). It needs:

1. **A psychologist or school counsellor to read the wording.** Camps 8 (helping a friend) and 9 (getting help) matter most.
2. **A source for five claims:** morning light and steady wake-up times, anger sitting on top of other feelings, exact words helping with feelings, pushed-away thoughts coming back, and "a couple of weeks" as the point to ask for help.
3. **A line on the Cookies page**, because progress is saved on the visitor's device. The build refuses to switch the course on without one. A draft for `cookies` in `content/legal.json`: "The Climb saves which camps you have finished, your best scores and your settings in your browser, under the name altiora-climb-v2. Nothing you type is saved or sent. Clear it in the course's settings."
4. **A try on a real iPhone and a cheap Android phone.** So far it has been tested in Chrome and in Safari's engine on a computer.

Then set `"enabled": true` and `"status": "published"` on `climb`, run `python3 build.py` and commit what it writes. The course is in English only.

To look at it first: `ALTIORA_ENABLE=climb python3 build.py --preview --out /tmp/altiora`, then open `/climb/` on a local server.

## What is in the folder

| File | What it is |
|---|---|
| `camps/camp-1.js` to `camp-9.js`, `content.js` | **Every word of the course.** Change wording here. |
| `logic.js` | The rules: health, moves, which answers count, and the words that open Help. No page needed, so it can be tested alone. |
| `app.js`, `lessons.js` | The screens, the storms and the lesson activities. |
| `pixel.js` | The 8-bit climber in Rare Finds. |
| `world.js` | The camera, and what stands where. It fetches the mountain's code only when the mountain will be shown. |
| `mountain.js`, `mountain-data.js`, `legs/` | The 3D mountain, drawn with WebGL 2 and no library, with the finer ground near each camp. |
| `rocks.js` | Generates the rocks and decides where they lie. The graphics card draws all copies of a stone in one go (instancing). |
| `camps3d/` | The tents and gear of each camp. |

Without WebGL 2 the course shows still pictures and works the same. Its first load is about 2 MB on a phone and 3 MB on a computer, far above the 150 KB of the other pages, because of the mountain. With Save-Data on it leaves out the mountain, the web fonts and the background pictures and stays under the limit (`tests/test_light_pages.py`). It asks for nothing outside the site, needs no account, and sends nothing. It is also the one page that never loads the visitor statistics, and the build stops if it does.

If somebody types something that suggests they may be in danger, the course opens its Help page, stops the timer and clears what they typed. Keep that when you change `logic.js`: `tests/climb_logic.test.js` checks it.

## Sources

The mountain's shape is from the Copernicus DEM GLO-30, and its surface from modified Copernicus Sentinel data, 2025. Rock textures and some objects are from Poly Haven (CC0). The credits are also in the course's settings.
