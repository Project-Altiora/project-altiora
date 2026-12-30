# The Team page and a person's profile

Two of the thirteen picks live here: **the team in orbit** (19) and **the portrait steps out** (20). The people, their order and their
groups come from the database and the admin area ("The team page" in `EDITING.md`); nothing here knows a name.

## What a visitor sees

The engraved Earth stands on the edge between the peach head of the page (day) and the night below it. The people hang below the Earth
on half circles, one group behind the other in the order of the page, so the founder is nearest. Everybody is there at once and nobody
hides behind a press. The button in the head, "List", shows the same people in the plain list the page always had: group beside
people on a wide screen, group above people on a phone. "Orbit" brings the rings back.

- Without scripts the page is the complete list, with every statement and link written out. On paper too, whatever the screen shows.
- With reduced motion or forced colours the rings are the same, and nothing moves.
- The choice between orbit and list is kept in the entry of the browser's history (`history.state.list`), so Back and a reload show what
  was there. It is not stored anywhere else: the Cookies page promises to ask before storing anything new.
- Photographs of people stay whole photographs. Only what surrounds them is engraved.

## Finding the seats

`plan()` in `static/team.js` places the groups one after the other. For each group it measures the real height of every name and
programme in the present language, looks for the smallest ring on which all its people fit without touching, and moves outwards in steps
of three pixels until neither the people nor the name of the group touch anything placed before. A group that does not fit on one ring
takes several; on a phone that means about three people a ring. The rules, in the order they matter:

1. Nobody leaves the window, nobody stands above the horizon.
2. Faces and words never touch other faces, words or titles.
3. A group's first ring lies outside the first ring of the group before it.
4. People on one ring stand at equal distances. If there is room they move apart a little (up to 1.28 times).

The engraved rings are drawn by `lanes()` (`static/parts/lanes.js`): one filled path whose lines grow thin where they end, with gaps
around every face and every word. Pieces shorter than about 72 pixels are left out, because they read as dirt. The rings lie close
together near the Earth and further apart outside.

`tests/team_seats.js` checks these rules for teams of 1 to 40 at ten window sizes in English, Arabic and Russian, and that no line
crosses a word.

## Arriving, and changing between orbit and list

When a ring first comes into view its faces roll along it into their places, all from the side where reading starts, and the names
appear when the faces are nearly there. It takes 1.35 seconds once and never comes again on that visit to the page. While a cloud still
covers the page (a page change), the rings wait for it. A link to one person skips the arrival.

Between orbit and list each face travels round the Earth: the way is worked out as an angle and a distance from the Earth, not as a
straight line, so faces do not fly through one another. Old words fade first (0.14 s), new ones come when the faces have arrived.

## A person opens

`static/person.js` is one overlay for every page that shows people: the Team page, the home page and the programme pages. The pressed
portrait itself travels: it leaves its place, the night opens out of it as a circle, and it comes to rest inside a ring of fine engraved
lines that is different for every person (`rose()` in `static/parts/rose.js`, drawn from the letters of the card's id). The people before
and after stand beside it on the rim of a large wheel. Next, Previous, the arrow keys, a swipe, pulling the portrait with the mouse and a
press on a neighbour all turn the same wheel. Closing puts the portrait back into its place on the page, also when the person last
seen is another one than the one that was pressed.

- **It can be turned round at any moment.** Two numbers describe everything: how far the profile is open, and where the wheel stands.
  Each follows a curve that starts with the place and the speed it has at that moment. A press on Next while the wheel still turns, or
  Escape while the profile still opens, carries on from the picture on the screen.
- **The frames are worked out before the move starts** and given to the browser, so the move does not wait for scripts.
- Opening takes 0.72 seconds, a turn 0.64, closing 0.62. With reduced motion everything is there at once.
- The words fade in when the portrait has left their place, never underneath it.
- The names on Previous and Next take two lines at most and then end in dots. The whole name is read out, and it stands above the words
  when the wheel gets there.
- **Focus:** it goes to Close, and after closing to the person last seen. If the wheel went all the way round, it goes back to the card
  that was pressed, which matters for people who stand in two groups.
- The words come from the person's card on the Team page. On another page that page is fetched, once in 30 seconds at most, as soon as
  a pointer or finger comes to a face. If it cannot be fetched, the link leads to the Team page as it always did.

### The address

A person has one address everywhere: `/team/#their-id`. Opening adds one step to the history, turning replaces it, and Close, Escape and
Back all take that step back. Over the home page or a programme page this means that the address bar shows the Team page while the other
page is still there underneath. Its relative links and late pictures would then point into the wrong folder, so while a profile is open
the page carries a `<base>` with its own address. It goes when the profile closes.

A page change needs to know which page it stands on. If somebody opens a person before `passage.js` has arrived, it therefore waits until
the profile is closed (`src/passage/start.js`).

### When the script comes

`src/header/load.js` fetches `person.js`. On the Team page that happens at the first sign of a hand (a pointer that moves, a finger, a
key, a scroll), or at once when the address names a person. A press that is quicker than the script is kept and opens the portrait as
soon as the script is there; if the file is lost on the way, the next press asks for it again. On other pages it comes when the faces
are within 600 pixels of the window, so nobody pays for it who never scrolls that far. Until it is there a face is what it always was:
a link to the Team page.
Email and contact buttons work inside the profile because `member.js` and `contact.js` listen on the whole document.

## Pictures

Every portrait exists at 128 and 512 pixels, about 7 and 57 KB each, so thirteen people are 87 KB of small pictures alone. The page has
to stay under 150 KB (docs/BACKEND.md, "How heavy a page may be"), whoever joins the team. So:

- **Before a hand is there** only faces inside the window get their small picture, from the middle outwards, and only while their files
  and the page itself stay under 30 KB (`data-size` on each portrait, `MOST` in `static/team.js`). The others show the letter of their
  name, as people without a picture do.
- **With the hand** every face within 200 pixels of the window gets its small picture. Somebody who comes from another page of the site
  has a hand already, so they never see the letters.
- **The large pictures** come only on screens with so many pixels that the small one would look soft, only for faces that lie in the
  window, only once the page has stood still for 0.6 seconds, and one after the other: for the faces somebody looks at, not for those
  that pass by. They never come when the visitor saves data or the browser reports a slow line.

The profile shows the small picture at once and the large one as soon as it is decoded.
Because the largest file is 512 pixels wide, a portrait in the profile is never drawn wider than 460.

## Tests

- `tests/test_team_page.py` with `team_page.js` (groups, orbit, list, profile, links from other pages, paper, no scripts),
  `team_seats.js` (the seats) and `profile_moves.js` (opening, turning, closing, turning round in the middle, touch, mouse, reduced
  motion).
- `tests/test_team.py`: order, groups and roles, without a browser.
