# Essentials of Entrepreneurship

A free course from the Youth Innovation & Entrepreneurship programme. Prototype, January 2027. It is switched off on the site.

**Why:** anyone should be able to learn one useful thing about starting something without signing up for a whole course, and anyone who wants more should be able to build a real venture step by step.

## The design in short

| Part | What it does |
|---|---|
| Market (home) | Your stall in the middle of a small square, in 3D. You can spin it, zoom in and press a number to see a lesson. Each finished lesson adds its own piece and lights more of the square. |
| Lessons | Eight short lessons, open in any order. 1, 2, 3 and 5 are written. The others show their outline. |
| Notebook | Keeps every answer and sorts it by capstone step, so the full course fills itself in. |
| Resources | Worksheets and checked outside links. No lesson or sign-up needed. |
| Full course | How the lessons, the venture project and the grading fit together. |

Each lesson: a question first, the ideas, a true case with a decision to make, a game, a four-question check, then the learner's own venture.

**Groups:** grades 6–9, grades 9–12 and young adults. Grades 9–12 comes first (Simon, 2 January 2027). The course proposal says "ages 6–9 and 9–12"; Neer's message says grades, and that is what is built.

## Choices, and why

- **No accounts, no email, nothing sent.** Progress stays in the visitor's browser under `altiora-essentials-v1`. Under-13 rules in the US and under-16 rules in Australia and the UK start to matter once accounts or a community exist. Get advice before adding either.
- **No points and no leaderboard.** A 2025 review of gamification found that points made no clear difference, and one of the analyses in it found people learned more without leaderboards. Badges mark things people did.
- **One small real-world step in each lesson.** In Togo, training people to act on ideas raised small firms' profits by 30%. Ordinary business training gave no clear gain. That study was with adults.
- **It never promises to make founders.** Studies of school programmes disagree: a Dutch one found interest in starting a business fell, and a Swedish one found more alumni started firms.
- **Practice customer first.** Nobody has to talk to a stranger to finish a lesson.

## Before it goes live

- [ ] Somebody with business or finance experience has read lessons 1, 2, 3 and 5. Then take out the "early version" line on the home screen (`app.js`).
- [ ] The figures in the case studies have been opened and checked on their live pages (sources are in each lesson).
- [ ] Strategyzer has been asked about putting the Business Model Canvas in lesson 4. It is free to use with a visible credit, and they ask to hear about software first.
- [ ] A line on the Cookies page names the course. The build refuses to switch it on without one. Draft for `cookies` in `content/legal.json`: "Essentials of Entrepreneurship saves your progress, your notes and your settings in your browser, under the name altiora-essentials-v1. Nothing you type is sent. Clear it in the course’s settings."
- [ ] Tried on a real iPhone and a cheap Android phone.

Once it is on, a band at the top of the Youth Innovation & Entrepreneurship page opens it (`courses` in `altiora/pages.py`; the words are its `title` and `summary` in `content/modules.json`). While it is off, that page stays as it was.

To look at it on the site: `ALTIORA_ENABLE=essentials python3 build.py --preview --out /tmp/altiora`, then open `/essentials/` on a local server. To switch it on, set `"enabled": true` and `"status": "published"` on `essentials` in `content/modules.json`, run `python3 build.py` and commit what it writes.

## What is in the folder

| File | What it is |
|---|---|
| `course.js`, `lessons/` | **Every word of the course.** Change wording here. |
| `logic.js` | The rules: progress, badges, the sums, the question checker, the market game. Tested alone with `node tests/essentials_logic.test.js`. |
| `games.js` | The activities inside lessons. |
| `app.js` | The screens. |
| `market.css` | The look. |
| `market3d/model.js` | Builds the whole square by code: the stall and its eight pieces, houses, lanterns, trees and people. |
| `market3d/shaders.js`, `view.js` | How it looks (wet ground, lanterns, drizzle, soft focus) and the camera. WebGL 2, no library. |
| `market3d/world.js` | Joins the market to the page: loading, dragging, pins and views. |
| `market3d/light.js`, `light-low.js` | How light falls on every surface. Made by `node tools/essentials_light.js` (about two minutes). Run it after any change to `model.js`; a test fails if you forget. |
| `art/` | Still pictures of the same scene, shown while it loads and on devices that can't run it. `stall.webp` is for the programme page. |

## The two looks

On the first visit the course asks which market to show. The answer is kept and can be changed in Settings.

| | Realistic | Low-poly |
|---|---|---|
| Download for the market, packed | about 0.33 MB | about 0.12 MB |
| Shapes drawn | about 500,000 triangles | about 100,000 |
| Ground | every stone, puddles, a true mirror image of the scene | flat tiles with a simple mirror image |
| Soft focus, glow, rain rings | yes | a simple glow round each lantern |

If a device can't keep up, the picture gets a little less sharp, and then the page offers the low-poly market. With Movement off there is no rain or drifting. With Save data on there is no 3D and no pictures. Without WebGL 2 the page shows the stills.

## Sources for the design

- Campos and others, 2017, Togo: https://openknowledge.worldbank.org/entities/publication/f57d60bc-1e92-528f-be1a-ff833e42548a
- Oosterbeek and others, 2010, Netherlands: https://research.vu.nl/en/publications/the-impact-of-entrepreneurship-education-on-entrepreneurship-skil/
- Elert and others, 2015, Sweden: https://swopec.hhs.se/ratioi/abs/ratioi0245.htm
- Schlag and others, 2025, gamification review: https://opus.bibliothek.uni-augsburg.de/opus4/files/117367/117367.pdf
- US children's privacy rule: https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule
- Australia, under 16: https://www.infrastructure.gov.au/media-communications/internet/online-safety/social-media-minimum-age
- Strategyzer, use of the canvas: https://www.strategyzer.com/legal/usage-of-our-tools
