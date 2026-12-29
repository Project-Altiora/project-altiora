# ONETAKE: one sun, one lens, one horizon

**The idea.** The lens looks at the place where the sun will rise and never looks away: that point stays nailed to one spot of the screen for the whole film, and the only thing that changes is the horizon running through it. It is a bowl ∪ above us under water, a straight line at sea and over the clouds, and an arch ∩ below us from space.

**Why only Altiora.** The name means "higher", so we do the climbing and the light stays put. It is not a metaphor laid on top: under calm water the whole sky is squeezed into a circle 97.2° wide, and from 2,124 km up the Earth fills exactly the same 97.2°. First and last frame are one circle turned over, seen through one lens. On each push a ceiling becomes a floor: water, then cloud, then air. The last screen has no ceiling.

**The four screens**
1. *Opening.* A few metres down, looking up through a broken water ceiling. The words stand in the dark.
2. *Health.* Two people in the sea, face to face, and the light exactly between them. One is speaking: you can see their breath. Hard words, silence, plain words.
3. *Knowledge.* Above the cloud, first bead of sun, a granite summit close enough to touch.
4. *Opportunity.* Night side of the Earth, the sun whole at last, the Nile lit. "Free" is set as small print, the answer is set large.

**The three moves**
- *Up through the surface (2.2 s).* The bowl flattens, the waterline runs down the glass, drops hang on the lens and bend the sky, and the two are there.
- *Up through the cloud (2.1 s).* They sink out of the frame, the slot of light closes like an eyelid, cloud streams past, then silver light and the rock.
- *Up out of the air (2.2 s).* We pass the summit, the blue drains out, and at 40 km the horizon starts to bend.
- At rest everything stands still within two seconds, like a photograph. A mouse moves the camera by a few centimetres at sea and a few metres at the summit; the sun never moves.

**Type, colour, words.** Spectral Light (open licence, 25 KB) for the sentences, the kit's Instrument Sans for everything small. One warm white, #f3eee4, on every screen; no accent colour, because the light is the accent. The words are the film's subtitles, which is also why eleven languages feel natural: low on the left, on the floor of each picture (deep water, sea, cloud), where it is dark. On wide screens the last text stands above the line, because there the line has turned over; on a phone it stays low, on the night sea. Like every DP I darken corners with a filter on the lens, never with a box behind the text. Measured behind the letters, contrast is at least 4.5:1 for small text and 3:1 for large on the seven sizes tested, apart from one label on a phone held sideways.

**How it carries on.** *Menu:* the icon is the horizon itself, one line that bends ∪ — ∩ as you climb; the word you are at gets the same line. *Glass header:* it has real waterline, cloud edge and limb to bend; here it is plain. *Founder's letter:* one still, the empty sea a minute later, and a page of text under a straight line. *Inner pages:* paper-white, one hairline horizon at the height the visitor left the film. *List of opportunities:* each row lies on that hairline; opening one bends it. *Team:* portraits by window light, everyone looking the same way, towards the same point.

**Everything in the pictures is made here.** Light computed for a round Earth with ozone and dust, sea from a wave spectrum, rock from simulated erosion, cities at their real coordinates, the two people modelled by me. No stock, no photograph of anybody.

**What a frame costs a phone.** 390×844 at 2×: on average about 8 texture reads and 200 operations a pixel, at most two layers over each other plus the wet lens or the cloud, one mesh of 35,000 points, no loop over four steps. At rest nothing is drawn. About 470 KB before the first move, 1.3 MB in all. This is counted from the code; it has not been timed on a real phone.

**Still weak**
- The two people hold up as backlit figures, not in a close-up; a real photograph of two friends in the sea would beat my model.
- From 5 to 20 km the cloud looks a little like cloth; it lasts a tenth of a second.
- Coastlines are drawn by hand from memory, so small islands are missing.
- No version yet for people who ask for less motion (it should cross-fade the four stills), and no still for browsers without WebGL2.
