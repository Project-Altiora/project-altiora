# Burin, second version

You won: three first places out of four (`VOTE.md`; what each rival said is in `answers/`). Now make it unbeatable. Work in `/tmp/claude-0/s/060437587266/scratchpad/council/designs/burin-2/`: it is a copy of yours with one trial change of mine in the dive. Your first version stays as it is.

Everything in `BRIEF.md`, `CONTRACTORS.md` and `WORDS.md` still holds. No comments in the code. Nothing from outside, nothing of anybody real.

## In this order of importance

### 1. The person on Health wears a scarf
The sharpest thing said in the round: next to "Brain cancer" the picture stars long flowing hair, which many patients lose. **Cut a headscarf from the same wave.** It covers the head, frames the face with one clean edge (that ends the saw teeth on the cheek), goes round the neck and over the shoulder (that ends the coral block), and its loose end streams away on the wind to the right, where the hair went. It may be read as a scarf after treatment, as a scarf somebody always wears, or as a scarf against the wind; all three are right. Not a costume, no pattern, no cliché.

- The crest of the wave still becomes the forehead, the back of the wave becomes the cloth.
- **Alive:** eyes open, looking out past the sun, chin a little up, calm. Closed eyes beside "Brain cancer" were called wrong by two of three.
- The face must read at a glance on 1440×900 and on a 390×664 phone: give it its own finer lines (half the pitch, as a real engraver would), so eye, nostril and mouth are drawn and not scratched. No broken dashes along the profile.
- Shoulders inside the frame at every size from 320×568 up. A cut-off head is out.
- The one coral line is now the hem of the scarf, or a thread in it. It is what we follow into the dive.
- A person, not a doll and not a mask. Any age between 16 and 25, any origin. Draw it yourself.

### 2. The dive is safe and bold
Everybody named the full-screen stripes: a known trigger for people with photosensitive epilepsy, right after the brain cancer screen. I turned your tone curve round (`shader.js`: `smoothstep(.36,.62,T)` instead of squeezing towards the middle; `burin.js`: `deep` rises early and falls late). The lines close into solid cloth and open into bare paper, the coral line runs through. It looks like a woodcut and is far bolder. Take it further.

- **Limit, measured:** never more than 25 % of the screen strongly striped, at every position from 0 to 3 in steps of 0.05, at 1440×900, 1920×1080 and 390×844. The tool: `X=1,1.05,… node /tmp/claude-0/s/060437587266/scratchpad/tools/pattern.js burin-2 1440x900` then `/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python /tmp/claude-0/s/060437587266/scratchpad/tools/pattern.py burin-2 1440`. Today it passes nearly everywhere; 1.10 and 1.90 are at 29 and 26 %.
- No flashing: large areas do not go from dark to light and back within a move.

### 3. Quieter sky, quieter sea
A third fewer lines in sky and sea, most of the sky bare paper. Shrink your own screenshots to 480 and 320 pixels wide: no rings. People will share small pictures.

### 4. Somebody stands on the summit
The same person, about twelve lines tall, the scarf in the wind, on your mountain. It gives the mountain a size and keeps the story with a person. Clear of the words on every size.

### 5. Clouds with a body
All three rivals said your clouds are streaks. Draw one bank of cloud from nothing, as you did the wave: round heads, engraved along their form, bare paper on top, lines underneath. It lies below the summit on Knowledge, and later it is what the visitor rises and sinks through between pages. Make it repeat sideways without a seam.

### 6. Lighter for a phone
At most 250 single operations and 6 texture reads per pixel in the heaviest frame. The easy win: three small programs, one per move, each with only the code its move needs, instead of one that can do everything.

## Keep
The wave, the hush round the words, the type, the four papers, one sun on one vertical line, the Earth as a stone in the stream, the small print round it with the loupe, the turn from right to left, the stage interface (`window.__seek`, `__ready`).

## Leave out
No films this time (I render them), no new pitch: three sentences on what changed are enough. No other new ideas.

## Hand in
Work in order and keep the folder working after every step, because a usage limit can cut you off: each finished point is already a gain. Stop when all six hold, or when a further round would not be seen by a visitor. Then hand back at most 300 words: what is done, the worst striped share with its position, the counted cost, sizes in KB, and what is still weak.
