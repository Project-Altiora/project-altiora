# For the contractors

Read `BRIEF.md` first. You were hired because of your taste, and your name is on this. Three others are building their own version at the same moment, out of materials that have nothing in common with yours. Afterwards the council tears all four apart and votes. The winner becomes the real site.

The project lead's words about the site they have now: "nowhere near what I imagine. It's uncreative." And about what they want: "Be unrealistically ambitious: assume perfection is possible and that you're the one who gets there. 'Good enough', 'mostly smooth' and 'works in theory' are failures. The bar is the best sites in the world and everything a modern browser can do."

## What you hand in

Everything in your own folder, `council/designs/<your name>/`:

1. **A moving prototype of all four screens and the three moves between them** (`index.html` and whatever it needs), built on the kit. It must be finished to look at, on a phone and on a desktop. It is what the lead will see and touch.
2. **`PITCH.md`**, at most one page: the idea in one sentence; why it could only belong to Altiora; the four screens; what happens on each of the three moves; type, colour, where the words stand and why; how the idea carries on (the glass header, the founder's letter, the inner pages, the list of opportunities, the team); what it costs a phone per frame; and what is still weak, honestly.
3. **Two films**: `film-wide.mp4` (1440x900) and `film-tall.mp4` (390x844, `dsf=2`).

## How the site moves (not up for discussion)

- Position `x` runs from 0 (opening) over 1 (Health) and 2 (Knowledge) to 3 (Opportunity). The smallest scroll, swipe or key completes a whole move. A new push in the middle carries on from where the picture is, with its speed. The kit does all of this. You draw the picture for any `x`.
- **Your picture is a pure function of `x`** (you also get the speed `v`, the time `t`, and the seconds `since` it came to rest). Played backwards it must look as good as forwards. Any `x` can be stopped at, so there is no ugly frame anywhere: people will drag it with a thumb and stop.
- At rest it rests. After arriving, something may settle for up to two seconds (`settle` in `createStage`), then nothing moves by itself. It may answer the finger or the pointer, on a phone as well as on a desktop.
- Moves take 1.5 to 2.2 seconds forwards. You may change that (`time`). A move needs weight: a start, a middle that is worth seeing, a soft landing. The middle frames are where this is won or lost.
- Sentences and buttons are real text in the page. They stand still and fade; they never ride on the picture. Big letters may be part of the picture if the same words are also there as real text for screen readers.

## Limits

- The logo with its star and the name stay as they are (`kit/brand/logo.svg`, see the starter). Keep the top 88 px free for the header: logo and name at the start, a few menu words, on a phone the logo and "Menu". Show a plain version of it, so that people can judge the whole picture. The real one will be made of Liquid Glass that bends what lies behind it, so think about what passes under it.
- The world stays: sea, dawn, summit, clouds, orbit. Nobody real is shown. A person may appear if you draw them yourself or use the silhouette in `kit/pictures`.
- Text keeps 4.5 to 1 contrast against what is behind it. Other languages run up to 1.6 times as long, two run from right to left. Leave room for that.
- The same design on phone, tablet, laptop and big screen. Only the layout adapts.
- **60 frames a second on a mid-range phone.** On average over the whole screen: at most 10 texture reads and about 250 arithmetic operations per pixel, at most two layers over each other. Everything dearer is baked beforehand (offline with Python or a shader, or once at load) or drawn small where nobody can tell. No loop per pixel longer than 8 steps. Say in the pitch what a frame costs.
- Under 900 KB before the first move and under 2.5 MB in all.
- Nothing from the internet at run time, no libraries. You may use WebGL 2, canvas, SVG and CSS. You may use a typeface with an open licence from npm (`npm pack @fontsource/<name>` works here) if it is truly better than the two in the kit. No pictures from the internet. Everything you show is drawn by you, computed by you, or made from `kit/pictures`.
- No comments in the code.
- It must look the same in Chrome, Safari and Firefox (`browser=webkit`, `browser=firefox` in the photo tool). So nothing that only Chrome can do.

## What loses at once

Soft gradient blobs, floating particles, a glowing orb, a wobbling 3D blob, a starfield as decoration, flat mountain silhouettes stacked in mist, film grain poured over something weak, a headline in the middle with two buttons under it, text on a frosted card, anything that looks like a template, a game menu or a phone wallpaper. Anything where the four screens are four unrelated pictures. Anything that needs explaining.

## What the best sites of this year do (take the standard, not the design)

One story told by one thing that never leaves the screen. An interface so quiet that the picture talks. Camera paths planned like in a film, with a slow start and a long landing. Edges between scenes that are made of the material itself, not a fade. One unexpected detail that people show each other. One message per screen, nothing twice.

## How to work

1. Think first. Write down at least five different ideas inside your material, kill four, and say why. The first idea is usually everybody's idea.
2. Build the picture for the four resting places before the moves.
3. **Then at least eight rounds of: photograph, look hard, write down what is wrong, fix it.** Look at 1440x900 and 390x844 every time, at the frames in the middle of the moves (`x=0,0.15,0.3,0.45,0.6,0.75,0.9,1`), and now and then at 2560x1440, 768x1024 and 360x640, and at details with `dsf=2`. You see pictures only when you open them with the Read tool. A picture you have not looked at is not finished.
4. Be your own worst critic. After every third round ask: would somebody stop and show this to a friend? If not, change something big, not something small.
5. The words: three writers are finishing complete versions in `council/writers/*.md`. Take the one that fits your picture best, or cut it further; never add claims. Until they are there, use short words of your own.

## The kit

`council/kit/` (do not change it; if something is broken, say so in your final message):

- `motion.js`, `stage.js`: the scroll engine. `createStage({ draw, time, settle, room, arrive })`. `draw(state)` gets `x`, `v`, `t`, `since`, `width`, `height`, `ratio` (pixels per CSS pixel, at most 2) and `pointer` (`x`, `y` from 0 to 1). Set `state.follows = true` on what `createStage` returns if the picture answers the pointer at rest. Elements with `data-stage="0"` to `"3"` fade in at their stage. `[data-go="2"]` jumps there. Set `window.__ready = true` when everything is loaded and drawn once.
- `gl.js`: a small WebGL 2 helper (`createGL(canvas)`, `program`, `set`, `fill`, `texture`, `load`, `target`, `size`).
- `base.css`, `brand/` (logo, Instrument Serif, Instrument Sans), `pictures/` (the layers of the present film: sky, sea, person, mountain, ranges, clouds, the Earth in seven sizes).
- `designs/starter/`: the smallest page that works. Copy it.

Commands (run from anywhere; a server for `council/` runs on port 4900; leave it running):

```
K=/tmp/claude-0/s/060437587266/scratchpad/council/kit/tools
node $K/shots.js <name> <out.jpg> x=0,1,2,3                       both sizes on one sheet
node $K/shots.js <name> <out.jpg> x=0,0.2,0.4,0.6,0.8,1 sizes=1440x900
node $K/shots.js <name> <out.jpg> x=1 sizes=390x844 dsf=2 browser=webkit
node $K/film.js <name> <out.mp4> size=1440x900 fps=30
```

Python with numpy and Pillow: `/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python`. Put your photographs in `council/shots/<your name>/`. Four people share four processor cores without a graphics chip: one browser job at a time, `sizes=` small while you try things, no loops that run for minutes, stop only what you started. The graphics are computed in software here, so speed on this machine says nothing about a phone; count the work per pixel instead.

The repository in `/home/user/project-altiora` is read only for you. No git. Tell no outside service anything about this project.

When you are done, your final message says in at most 250 words: the idea, what you are proud of, what is weak, and the paths of your files.
