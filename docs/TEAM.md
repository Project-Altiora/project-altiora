# The Team page

`/team/` opens under a night sky with the whole team in orbit, and the plain list follows in the morning below it. The people, their groups and their order come from the admin area (`altiora/team.py`); nothing about them is written into the files.

## The orbit

In the middle stands a dark planet with the dawn behind its rim. It is nobody's portrait and no second sun. The people go round it.

- **The groups are the ones the list has.** The founder is on the innermost orbit, at the front. Executives, Heads and Team members follow, each group a stretch of an orbit that begins with its name. A group of one has no name at its beginning: it stands under the person's own.
- **A programme with people is a small planet of its own,** in the colour of its foundation, with its title above and its people around it. That is how the page shows who works on what. The small planets stand below the large one.
- **Everybody is there once,** in the first of their groups. The list below shows a person in every group they belong to.
- **Groups nobody is in show nothing,** neither a name nor an empty orbit.
- **It is a picture of the team.** The complete list is right below, "Show as a list" leads to it from the first screen, and it is what screen readers and the keyboard meet: the orbit is hidden from both. On paper and with the colours of a Windows contrast theme there is only the list.
- With nobody published yet, the page has its morning head and no orbit.

### Where people sit

`altiora/orbit.py` seats everybody while the site is built, once for wide windows and once for phones, so the page needs no script to be complete and nothing moves when it opens. It goes from the largest portraits to smaller ones and takes the first size at which everybody has room:

- No portrait, name or group title touches another one, no name lies on the planet, and none leaves the window. A line never runs through words or faces: the orbits are drawn with openings.
- A group's title is measured in every language, so the same places work for all of them.
- With about twenty people or more the names go. On a wide window a name shows when the pointer is on the person, and the others step back. On a phone a press opens the person, who then has a name.
- A large group is shared out over several orbits, and its title stands at the beginning of the first.
- With several hundred people there is no picture any more, only the list.
- Right to left the whole picture is mirrored, never a portrait.

The sizes are in units that grow with the window (`--u` in `static/team.css`), so a picture that fits once fits everywhere. `python3 -m unittest tests.test_orbit` seats twelve kinds of teams, from one person to forty in four groups, and measures them in the browser from 320 to 2560 pixels and in every language.

### Turning it

Whoever takes hold of an orbit can turn it. The person under the hand comes along on their rail, everybody else follows, the names step aside and the lines close. Letting go finishes the round in about a second, the way the hand went, and everybody is back in their own place with their name. So it can never rest where names would cover each other, and nothing has to be put back.

- It can be held and pulled the other way at any moment, and a press still opens a person.
- Up and down belongs to the page: on a touch screen only a movement to the side turns, and the wheel never does.
- No turning with reduced motion or data saving. Nothing runs while it rests.

The script is `orbit()` in `static/team.js`. It reads the size of each orbit and everybody's seat from the markup (`data-wide`, `data-tall`, `data-o`).

### Pictures

The page may weigh 150 KB on its first load (docs/BACKEND.md, "How heavy a page may be"), and thirteen small portraits can weigh 130. So the page carries as many as fit into 32 KB (`FACES` in `altiora/pages.py`), beginning with the founder. The others show their first letter and come with the first sign of life: a pointer that moves, a touch, a key, a scroll. Somebody who comes from another page of the site sees all of them at once, and without scripts they are all there. With data saving the letters stay.

## The files

| File | What it is |
| --- | --- |
| `altiora/orbit.py` | Seats everybody, draws the orbits and writes them into the page. |
| `static/team.css` | How the orbit and the list look. Loaded only by this page. |
| `src/day/night.css` | The night at the top, shared with the Opportunities page (docs/DAY.md). |
| `static/team.js` | Pictures when they are needed, turning, opening a person. |
