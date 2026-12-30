# Member accounts, member listings and richer profiles (backend)

Built on 18-19 December 2026 for the project lead's plan. Merging this changes nothing a visitor sees: the
database gains new tables, the new addresses answer only to signed-in members, editors or the review password, and
the account pages stay switched off until the project lead switches them on (see "Pages").

Everything here needs the database (`DATABASE_URL`). Without it, these addresses answer "needs the database" and
the rest of the site works as before. The server still runs on Python's standard library alone; only the database
store uses `psycopg`.

## What it does

**Accounts.** Each account belongs to one member card in the database (`altiora_members`); an account whose card is
missing is shown in the roster under its id until its member writes a profile. The username is the card id, for example `ney`. Roles: member, editor, admin.

- **First sign-in:** a one-time setup link per member, made with `tools/members.py create <id>` (or
  `POST /api/admin/accounts`). The member opens it and chooses their own password. The link works once, for 7
  days; a newer link switches off the older one; only a fingerprint of it is stored. Send it privately, never in
  the group chat. A forgotten password: make a new link (`tools/members.py link <id>`). The server sends no email.
- **Passwords:** stored only as scrypt hashes with a salt of their own. At least 12 characters; the most guessed
  passwords and passwords containing the username are refused.
- **Guessing:** 5 wrong passwords for one account in 15 minutes lock it for 15 minutes; one connection gets 20
  tries an hour. Counts are kept in the database, so a restart does not reset them. Wrong username and wrong
  password get the same answer. A try is counted before it is checked, so many guesses sent at the same moment cannot
  pass the limit. The same limit, counted apart, covers the password a signed-in member must type to change it.
- **Sessions:** a random token in a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict), stored only as a
  fingerprint, for 30 days. Changing the password signs out every other session; suspending signs out all.
- **Forged requests:** every change must carry an Origin header from the site itself.
- **Two-step sign-in:** switched off since 29 December 2026, so a password is enough for everyone. See "Two-step
  sign-in" below.
- **Digits:** a number can be typed as 0-9, ٠-٩ or ۰-۹ wherever one is typed: codes, usernames, email addresses,
  ages, amounts, dates and times, the Input sheet, the audit log's dates, the finder's age box and search. The server
  turns them into 0-9 (`western` in `altiora/util.py`), and so do the pages (`digits` in `static/desk.js` and
  `static/search.js`). A browser's own date and time boxes ignore ٠-٩ in most languages, so the box takes the date as
  text and turns back into a date box once it is whole. Passwords, links and written text are kept exactly as typed.
- **Suspend:** `tools/members.py suspend <id>`. Takes effect at once.
- **Audit log:** every account event, sign-in, change, publish, hide and restore is in `altiora_events`, with who
  and when, never passwords, links or profile text.

**Profiles.** A signed-in member edits their own: name, statement, introduction, up to 8 activities, and contact.

- **Contact** is off until the member switches each item on: an email address (they must tick that it is their
  own), and up to 4 links to LinkedIn, GitHub, Instagram or a personal https website. Phone numbers, street
  addresses and short links are never allowed. The name a link shows is worked out from its address as a browser reads
  it (`web_host` in `altiora/util.py`), when it is saved and again at every build, so a link that says LinkedIn opens
  LinkedIn. The email is never written into any page: a visitor presses Show email and the server returns it, 30 an hour
  per connection.
- **Text** goes live at once unless a check flags it; a flagged edit waits for an editor and the live profile
  stays as it was. Refused outright: phone numbers or email addresses typed into the text. Flagged: what looks like
  a street address, any personal website link, and what `altiora/wordscreen.py` finds: a social media name or an
  invitation to one (Instagram, Snapchat, Discord, WhatsApp, Telegram, TikTok and similar, short forms and @names
  included), an email address written out in words, an age next to a school, profanity in English or Arabic, starred
  forms included, and some words an editor sees first (drugs, kill, suicide, betting and similar). Those pass in ordinary
  phrases such as "addicted to drugs", "antibiotics kill bacteria" or "suicide prevention" (`ORDINARY`); selling or buying
  drugs is always flagged. `tests/test_word_screen.py` holds the table of what must and must not be flagged: add a line
  there first when changing the lists.
- **Pictures** always wait for one editor tap, because no automatic check can judge a picture. Only the parts of the
  file that draw the picture are kept; anything else inside it or after it is removed. A waiting picture carries only
  the picture, and a waiting change of words only the words: each is approved by itself.
- **An old answer never overwrites a newer profile.** A live edit replaces any older words still waiting. An answer sent
  before the newest live words brings only its picture; without one it is refused.
- **Consent:** the first time, the member must tick the same consent line as the profile form.
- **History:** every replaced profile is kept; an editor can restore any earlier version's words (name,
  statement, introduction, activities). What is hidden, the contact settings, programmes and picture stay as they are now.

**Listings.** Opportunity listings live in the database (`altiora_listings`), in the same format and checked by the
same rules as the files (`records.validate_opportunity`): https source page, at least one exact quote, deadline time
zone, unknown costs shown as "not stated". Six costs must have an answer (`COST_KEYS`). Four more may be left out
(`MORE_COSTS`: visa, tests, documents, device), as may `payment`, a line of text; left out means nobody has looked yet.
`records.derive` works out whether a listing is free (`no_required_spending`) from every cost that has an answer, and
with the `student-costs` module on also from the four when they have none.

- A member who adds a listing can verify it themselves by ticking "I opened the provider's page today and it says
  this". That records today's date and their account, sets the next check at most 90 days ahead, and publishes it.
  No one else has to approve. A listing with flagged words anywhere it shows text, or whose links are short links, waits
  for an editor instead.
- Without the tick it waits, and any member can open it and verify it.
- Only the member who added it, or an editor, can change it. Two edits at once cannot overwrite each other: the
  second is refused and asked to reload.
- **Daily check:** at start-up and once a day, published listings whose deadline passed or whose 90-day check is
  overdue go back to waiting, with a note saying why. Any member can verify them again.
- A verify by a person sets the next check to 90 days from that day, or to the deadline when that is sooner.
- **What an editor hides stays off the site** until an editor releases it (`held_by`, `held_on` and `held_reason` on
  `altiora_listings`, change 7). Until then nobody can verify it, its author and editors included; its author can still
  correct it. Releasing puts it back among the waiting listings.
- Changing a listing someone else added, or one brought in from a file, needs an editor or admin.
- Hiding, archiving, restoring and releasing name the version the editor was looking at. If someone changed the listing
  meanwhile the server answers 409 and changes nothing.
- An editor can publish a listing the word and link checks flagged by sending back the exact flags they were shown
  (`accept_flags`). The audit log keeps those flags with the editor's name.
- Saving a listing with nothing changed saves nothing, so a live listing stays live.
- The server makes each new listing's id from its title and adds -2, -3 and so on when the id is taken.
- Closed listings can be archived together (`POST /api/editor/listings/archive-closed`, with each listing's id and version
  and how many there are): all of them or none.
- **Every version is kept;** an editor can hide or archive a listing and bring back any earlier version. Archiving needs
  a confirmation that names the listing (`{"confirm": "<id>"}`). A version brought back, and an archived listing brought
  back, always comes back waiting with the human check removed, and passes the same checks as any listing: a member
  verifies it before it goes live. Each restore is in the audit log (`listing-editor-restore`, with who and which version).
- A database listing that would break the build is left out of the build (and logged), so one bad record never
  takes the site down.

**AI import from the shared doc.** An AI session turns the doc into records, which are loaded with
`tools/members.py import-ai drafts.json` (or `POST /api/admin/listings/import-ai`). Each must say how it was read
(`checks.research_method`) and pass the same rules; it is saved as waiting, never published, with any human check
removed. A draft whose apply or source page matches an existing listing is marked as a possible copy. A member must
open the source page and verify it. The server needs no AI key.

**Existing listing files.** `tools/members.py import-files` copies `content/opportunities/` into the database once,
every field unchanged (a test compares each). Every file is checked by every listing rule first: if one has a problem,
nothing is brought in and each problem is named with its file. After that, the database version is the one the site shows: edit
listings through the account pages, not the files.

**Reports from visitors were removed** on 23 December 2026: no page offers Report and `POST /api/report` answers 404.
The table `altiora_reports` and every stored report stay. Editors can still read and close any report that is open, and
the Reports part of the queue disappears once none is. The Report button on a contact request (below) is a separate,
switched-off feature that uses the same table.

**Editors** (signed in) see the queue of waiting profile edits and pictures, waiting listings,
archived listings and every earlier version of a listing; approve or reject waiting profile edits; correct a member's
words, remove their picture, hide the profile or one field (statement, bio, activities, links, email, photo); verify, hide, archive or restore listings. Members never see
archived listings (except their own, in Your listings) or the history.

## Two-step sign-in

The six-digit code from an authenticator app after the password. The project lead switched it off for everyone on
29 December 2026: module `two-step` in `content/modules.json`, `two_step` in `.altiora-build.json`. The code stays, and so
does everything people had set up.

**While it is off**

- A password is enough for members, editors and admins, whether or not they had set up a code. `owes_two_step` in
  `altiora/account_desk.py` decides that for the whole site, and an active admin with a password counts as one who can use
  the admin area.
- Its addresses answer 404, and no page, message or command speaks of it. Site settings in the admin area leaves it out
  too, because its entry in `content/modules.json` says `unlisted`.
- Nobody was reset or signed out. The keys people had set up stay in `altiora_accounts` (`totp_secret`, `totp_on`,
  `totp_last`), untouched. So the privacy page still says that a key is kept, and the audit log still shows when someone
  had turned it on or off.
- A stolen password alone opens an account, an admin's included. What still protects one: passwords of at least 12
  characters, the lock after five wrong tries, 20 tries an hour from one connection, and Suspend.

**To switch it on again** set `enabled` to true and `status` to published. Then it works as it did before: members may turn
it on on Your account; editors and admins must, their tools refuse them until they have, and they cannot turn it off;
whoever had set it up is asked for the code from the same entry in their app; each code works once. For a lost phone there
is **Turn off two-step** in the admin area, under Account (never for your own), and `tools/members.py two-step-off <id>`,
which also works for the last admin. EDITING.md then needs a sentence about it for editors and admins again.

`tests/test_two_step_off.py` tests the site as it is live. The other account tests run with the module switched on
(`two_step_on` in `tests/test_server.py`), so the code that is kept stays tested.

## Database changes

Tables now carry a schema version (`altiora_schema_version`). Numbered changes in `altiora/pgstore.py` (1, the
original tables) and `altiora/pgschema.py` (2, this work) run once, in order, when the server starts, under the
same lock as before. A database made by the older version is brought up to date and keeps its data (tested).
Never edit a change that has shipped: add the next number.

Change 2 adds `altiora_member_history`, `altiora_accounts`, `altiora_account_links`, `altiora_sessions`,
`altiora_login_attempts`, `altiora_listings`, `altiora_listing_history` and `altiora_reports`, and a check on the
answer statuses (for new rows).

Change 3 adds `altiora_stats_events` and `altiora_stats_daily` for the site statistics (`docs/ANALYTICS.md`). They stay
empty while the analytics module is off.

Change 4 adds `altiora_notifications` and `altiora_contact_requests`, a date column `contact_consent_on` on
`altiora_accounts`, and lets a report be about a contact request. They stay empty while the inbox and contact requests
are off.

Change 5 adds `altiora_listing_drafts` (a member's unfinished listings) and `altiora_pending_members` (members waiting
from an import), and lets a listing's origin be `input` (the Input button). Both tables stay empty while the
listing-drafts and input modules are off. Tested: a database made by the code before it upgrades and keeps its data
(`tests/test_admin_area.py`, `Schema`), and the shipped changes 1 to 5 are fingerprinted so an edit to one fails the tests.

Change 6 adds `altiora_team_places`: who is on the team page, in which order, and who is left out. It stays empty until
an admin saves an order, and a row goes when its member card goes.

Change 7 adds the editor's hold to `altiora_listings` (`held_by`, `held_on`, `held_reason`) and holds the listings an editor
had hidden before it. Change 8 adds `reason` to `altiora_submissions`: what an editor wrote when they did not publish an
answer. Both only add columns with a default, so the code before them still runs against the same database.

Change 9 lets a name have 200 characters in `altiora_pending_members` and `altiora_contact_requests`. It only loosens two checks, so
the code before it still runs against the same database.

Change 10 adds `altiora_team_roles`: who is the founder, an Executive or a Head on the Team page, one row for each (`member_id`,
`role`), with one founder at most. It stays empty until an admin sets somebody, a row goes when its member card goes, and nothing that
was there changes, so the code before it still runs against the same database.

Before the first deploy with this change, take a backup of the Railway database (or check the latest scheduled one).

## Fixes from the 18 December audit

1. An answer already decided can no longer be approved again (a second open tab could put an old profile back), nor marked as not published.
2. Two new members with the same name approved at the same moment get two cards.
3. A link's use limit is checked and counted in one statement.
4. Approving a profile and marking its answer approved happen in one transaction.
5. The rebuild reads profiles and pictures from one snapshot.
6. Schema versions (above).

Tests: `tests/test_integrity.py` (14 of the 17 it had then fail on the code before the fixes), `tests/test_members.py`,
`tests/test_safety.py`. Run with a throwaway database: `ALTIORA_TEST_DATABASE_URL=... python3 -m unittest
discover -s tests`.

A test that uses the files in `content/opportunities/` together with today's date calls `no_deadline_has_passed()`
(`tests/helpers.py`) first. Without it, the test fails by itself on the day after a listing closes.

## Rebuilding the site

Every change that shows on the site rebuilds it (`App.rebuild`, `altiora/rebuild.py`):

1. The build writes into `.altiora-next/` inside the served folder. The server never serves that folder.
2. Only when `build.py` ends without a single problem are the finished files moved into place, pictures first and the
   file list last. Pages and pictures the new build no longer has are removed after that.
3. A build that fails changes no served file. Its problem lines go to the server's log, each starting with
   `site build failed:`, and to `GET /api/manage/site` (editors and admins), which the admin area shows as "The site has
   stopped updating".
4. The person who made the change is told it is saved but not on the site yet. Nobody sees build output outside the
   admin area, and nothing says "Published" unless the listing's page is really on the site.
5. The daily check tries the build again for as long as the last one failed.

6. A record the build cannot show (a field of the wrong kind, a file that is not JSON, words of an unpublished record on
   a page) is named, and the server builds again without it (`build.py --without opportunities/<id>.json`). So one bad
   record never holds up the rest. The admin area lists what was left out and why, and the log has a line for each,
   starting with `site build left out`. When a build stops without naming a record, the server looks for the cause
   (`search` in `altiora/rebuild.py`): it builds without the records that changed since the last good build, or without
   any, then once more with all of them in case the failure was a passing one, and halves the group until only the cause
   is left out. A record found this way stays out until it is changed, an admin presses **Rebuild site now** or the
   server restarts. The search ends after 60 seconds, or at once when the build fails without any record too; then
   point 3 applies.
7. When the server starts, an earlier good build in the folder stays up until a new one passes. With none there and
   nothing to build, the server shows the site as it was committed (no members, no listings from the database) and
   `/healthz` answers 503, so Railway does not replace a working deploy with it.

`altiora/shapes.py` lists the kind of every field in a listing, a help record and a member profile. Every save, import,
draft and build checks a record against it, and a value of the wrong kind is refused by name.

Every evidence item needs a fact, a quote and a full `https://` address, on save, on import and in the files. A listing
that was already live before this rule stays up without the item that breaks it, and the admin area names it. No link
on a listing is ever written unless it is a full `https://` address.

The check for unpublished records looks for the record's own words, address and picture, never for its bare id, and
ignores words the site shows anyway. The ids `mine` and `queue` are refused, because the listing API uses them.

Whatever somebody types in a text is shown as typed. In the data a page carries for its scripts, `js_json` writes every
`<` as `\u003c`. The translation step (`altiora/i18n.py`) does not mistake a typed `<7>` for one of its own marks, and it
does not look up texts of 4,000 characters or more. A profile text that is too long is refused before it is searched.
Short lines in a request (a name, a reason, a username) lose characters nobody can type before they are used
(`typed_line` in `altiora/forms.py`), and a value of the wrong kind or nested too deep is refused, never a 500.

Tests: `tests/test_rebuild.py`, `tests/test_bad_records.py`.

## Pages

Built (behind the `accounts` module, now switched on in `content/modules.json`):

- **Choose your password** (`/account/setup/`, the address the setup link opens). The link's key is removed from
  the address bar as soon as the page reads it.
- **Your account** (`/account/`): sign in, edit your profile
  (name, statement, introduction, activities, email with the "my own address" and "show" boxes, up to 4 links,
  the consent box the first time), send a new picture with the existing picture editor (an editor approves it),
  change your password, sign out.
- **Listings** (`/account/listings/`): your listings, add one, and verify listings waiting for a member. **Read it, then
  verify** fetches `GET /api/listings/<id>/view` (the listing as its public page) and only then shows the tick. Needs you
  also shows the listings of yours the daily check took off the site, and published ones the build left out.
- **A listing** (`/account/listings/edit/#<id>`): the listing as its public page, each value edited where it appears. See
  "The listing page" below.
- **Editors' queue** (`/account/editor/`, editors and admins only): waiting profile
  changes and pictures (approve or not), waiting listings (closing soonest first; read and verify each exactly as on
  Listings, sent to the same address, `POST /api/listings/<id>/verify`, so the same server code decides; edit it; or archive,
  after a confirmation that names the listing), archived listings (newest first, each with Bring back to waiting and
  Earlier versions, `GET /api/editor/listings/<id>/history`, any of which can be brought back to waiting), and any member's
  card. A list that reloads keeps the rows somebody is working on (`sync` in `static/desk.js`). See "A member's card" below.
- **Team page:** every published profile, in the order saved in the admin area; `arrange()` in `altiora/team.py` decides it for the
  Team page, the home page and the admin area alike. `groups()` there puts the Team page into groups: Founder,
  Executives, Heads, each programme, Team members. Somebody in two groups has two cards. Only the first has their id; the second
  has `data-person`, and `static/team.js` opens the same profile from both. Activities and the links a member chose show on
  their card. With the module on, a card
  also gets Show email where the member chose it (the address is fetched one at a time, never written into
  the page). Listing pages link to the corrections page ("Report something out of date") while a contact address is set.
- **Review page** (`/admin/`, retired on 20 December 2026 when the admin area was switched on): it had an Accounts
  section to make accounts with their setup link, make a new link, suspend or restore, and change a role. All of that is
  now in the admin area.

To try them: `ALTIORA_ENABLE=accounts` when building or starting the server. To switch them on for everyone, set
the module's `enabled` to true and `status` to published.

What the privacy policy, the terms and the cookies page say about accounts, contact details and pictures is in
`content/legal.json` (EDITING.md, "The legal pages").

### How heavy a page may be

An inner page (every page except the home page) stays **under 150 KB on its first load**, tab icon included, and it stays under 150 KB
with everything that comes by itself once a hand is there: the glass of the header and the script that opens portraits. A visitor whose
browser asks to save data gets no web font and no decorative picture. `tests/test_light_pages.py` loads every inner page in every
language on a phone and on a computer, with all 39 listing files and 13 synthetic people who all have a picture, fails above the limit,
and writes each request with its size to `requests.txt`, `requests-translated.txt` and the same names with `-save-data` in the folder
`ALTIORA_SHOTS` names. Measured on 30 December 2026, first load and then with the glass:

| Page | First load | With the glass |
|---|---|---|
| Admin area, before anybody signs in | 117 KB | 142 KB |
| Start here | 117 KB | 142 KB, at most 145 (Hindi) |
| Finder, wide window | 116 KB, at most 122 (Hindi) | 141 KB, at most 147 (Hindi) |
| Financial & Digital Literacy | 116 KB | 141 KB |
| Team page | 112 KB, at most 113 | 148 KB, at most 149 |
| Everything else | at most 114 KB | at most 139 KB |

On the finder up to 12 KB more follow when they are needed: the rules of the search at the first touch of its field and the wave once the
list is near (docs/FINDER.md). Each further listing adds about 0.4 KB to the finder and 0.15 KB to Start here. The home page has rules
of its own (docs/JOURNEY.md, "Loading").

- **What comes later.** `src/header/load.js` decides it for every page. The glass comes at the first sign of a hand (a pointer that
  moves, a finger, a key, a scroll), the page changes 0.3 seconds after the page has loaded, the portraits when their faces are near
  (docs/GLASS.md, docs/PASSAGE.md, docs/TEAM.md). A tool that few presses need loads when it is opened, as the picture editor does in
  the admin area and the Editors' queue (`tool()` in `static/picture-desk.js`).
- **Styles.** Every inner page loads `static/site.css`, so each rule in it counts for every page. What only a few pages show has a
  stylesheet of its own, named in `styles` where the page is made (`layout()` in `altiora/site.py`): the founder's letter on the About
  page (`src/letter.css`), What we do and the programme pages (`static/programmes.css`), the finder (`static/finder.css`), the Team page
  (`static/team.css`).
- **Scripts** are written to be read and sent without their indentation and notes (`lean()` in `altiora/site.py`).
- **Compression.** `built()` in `altiora/server.py` sends the text files of the built site as gzip to a browser that takes it. The
  answers of `/api/` are never compressed: they are small and private, and the size of a compressed answer can give away what is in it.
- **Save-Data.** Chrome and the browsers built on it can send `Save-Data: on` with every request, for example while the phone's data saver
  is on; Safari and Firefox do not. The server then leaves out every `<link>`, `<source>` and `<img>` marked `data-decoration` and marks
  the page `data-light`, which switches `static/site.css` to typefaces the device already has (`light()` in `altiora/site.py`). A
  member's picture counts as decoration in a list: the first letter of the name stands in for it, and the picture loads when somebody
  opens that profile. The home page chooses its still pictures by itself (docs/JOURNEY.md).
- **Member pictures on the Team page.** Before a hand is there, only faces inside the window get a picture, from the middle outwards,
  and only as long as their files and the page itself stay under 30 KB; the letter of the name stands in for the rest. With the hand
  every face within 200 pixels of the window follows (docs/TEAM.md, "Pictures"). So the page keeps its promise with any number of
  people. The picture editor lowers the quality of the small copy until it is about 7 KB. Pictures sent before 23 December 2026 can
  weigh 10 KB until somebody crops them again.
- **Pictures** on inner pages are drawings made of lines, sent as compressed SVG: 6 to 38 KB each, sharp at every size (docs/JOURNEY.md,
  "The prints and the stills"). There are no photographs besides the members' own.
- **Translated pages** carry the words of the scripts they load and no others (`script_words()` in `altiora/i18n.py`).
- **Typefaces** (`src/media/fonts/`) are cut in two: the letters of every day, and a second file with the rare ones, which a browser
  fetches only when a page shows one of them (`tools/fonts.py`).

### Arabic text, and pages that read right to left

The Arabic and the Urdu pages read right to left (EDITING.md, "Languages"). Besides that, Arabic can stand in any member's profile,
listing or help service, typed as it is, on a page in any language:

- **Marking.** `mark()` in `altiora/arabic.py` goes over each page as it is built, and `static/arabic.js` over whatever a script adds to a
  page later. Both give Arabic words `lang="ar"` and `dir="rtl"` and keep them apart from the English around them, so nobody marks
  anything by hand. Words with letters Arabic does not use (Persian, Urdu) are marked `und-Arab`: the same care, and no claim about
  the language. The two files follow the same rules, and the test compares what they make of the same words.
- **Phone numbers** always read left to right, in Western and in Arabic digits (`<bdo dir="ltr">`). A text field cannot hold marks, so a
  number typed between Arabic words in a form is drawn the way the browser draws it, and reads as it should once it is on the page.
- **Type.** `static/site.css` never spaces or slants Arabic letters and gives them taller lines. The site's typefaces have no Arabic
  letters, so the device's own typeface draws them.
- **Styles.** Write `start` and `end` (`margin-inline-start`, `inset-inline-end`), never `left` and `right`. An icon inside a link is
  taken to be an arrow and is mirrored on a page that reads right to left; give any other arrow the class `arrow`.

`tests/test_right_to_left.py` turns every inner page round, the signed-in ones included, which exist in English only
(`<html lang="en" dir="rtl">`), at 360 and 1280 pixels: nothing may run off the page, be cut off or lie over something else, and every
arrow must point the right way. To see one yourself, change the first tag of the page in the browser's developer tools.
`tests/test_every_language.py` does the same for the real Arabic and Urdu pages, the home page included.

### What every public page is checked for

`tests/test_every_page.py` opens every page of the committed site, the home page included, and every page of a preview with every
module on, at 320 and 1440 pixels. It runs with the other tests, in CI too, and fails when:

- axe finds anything against the A and AA rules of WCAG 2.0, 2.1 or 2.2, or the page scrolls sideways;
- text is cut off, runs off the page or lies over other text once a visitor spaces it out as WCAG 1.4.12 describes;
- a button, link or field is smaller than 24 by 24 pixels (a link inside a sentence may be), or, at 320 pixels, a button or a link in
  the menu is less than 44 pixels tall;
- the edge of a field, a tick box or a round button is weaker than 3 to 1 against what is around it (`--field` in `static/site.css`);
- the page looks the same with and without the focus on a control, or a control that gets the focus lies under the header, the open
  menu or the finder's tray;
- a control has no name, or two controls with the same name do different things. A button that is repeated for each listing or person
  points at the item with `aria-labelledby` or `aria-describedby`, or names it in an `aria-label`.

The signed-in pages get the same checks in `tests/test_right_to_left.py`. axe alone finds none of the last four. The header stays in
place while a page scrolls, so axe can meet a control that is half covered by it and call it too small: `tests/browser_kit.js` measures
such a control a second time in the middle of the window.

**The picture editor** (`static/avatar.js`, markup in `altiora/extras.py`) works with single taps, without a drag or a keyboard (WCAG
2.5.7): four arrows move the picture by a fifteenth of the circle, minus and plus zoom by a fifth. A button that is at its limit stays
in reach (`aria-disabled`) and says why when it is pressed. `PictureByTaps` in `tests/test_member_cards.py` places, sends, corrects and
approves a picture on a touch screen with nothing but taps.

**Names** can have 200 characters, so that every script gets at least 100: some letters, Adlam's for example, count as two in a browser,
and vowel signs count as well. The number is `NAME_MAX` in `altiora/forms.py`; the scripts, the form file and the database (change 9)
have it too, and `tests/test_names.py` fails when they differ. A box for a name has `spellcheck="false"` and `autocorrect="off"`.

**Password fields** get their Show and Hide button from `static/password.js`, which comes along with `desk.js`. A new field only needs
`type="password"`, and `data-secret` with the words to read out when a page has more than one (`text_field` writes both). The password
is hidden at first, when the form is sent and when somebody leaves the page. It is never spell-checked, because the spelling check of
some browsers sends the text to a server. `tests/test_password_fields.py` goes through every one of them.

On Start here, `#ask-count` is the only thing read out while somebody types: the number of results, half a second after the last key,
together with the heading of the "Need help now?" line when that shows. Enter opens the first result when it is a page of this site.
When it leads somewhere else, or when the words are about a crisis, Enter only moves the focus there.

**Forced colours** (Windows contrast themes): the browser replaces every colour, and drops shadows and gradients, so a state or a shape
that is only a background colour disappears. Two blocks `@media (forced-colors:active)` draw those in system colours: the one in
`src/header/header.css` the logo, the line under the current page and the edges of the header, the menu and the saved-listings bar, the
one in `static/site.css` the edges of the dialogs, the focus on the search box and a solid panel behind the words on Start here.
`tests/test_forced_colours.py` goes through every inner page and every signed-in one, dark at 390 and light at 1440 pixels. Do not use
a full-page screenshot there: it switches the emulation off without saying so.

If a change makes a sentence on the Accessibility page untrue (`accessibility_prose` in `altiora/pages.py`), fix the page or the
sentence in the same commit. The build refuses a published team video without captions and a transcript, because that page promises both.

## Inbox and contact requests

Two modules, both off (`content/modules.json`), both needing member accounts and the database. The build writes
`inbox` and `contact_requests` into `.altiora-build.json`; the server reads those flags, so with a module off its
addresses answer 404 and nothing is stored (tested).

**Inbox** (`inbox`, page `/account/inbox/`, script `static/account-more.js`). A member gets a note when an editor
publishes or declines their profile change or picture, when the daily check takes a listing of theirs off the site,
and when a contact request is passed on. Editors
get one "something waits in the queue" note until they read it, not one per item. The account page shows the unread
count on an Inbox button; opening the inbox marks everything read. Read notes are deleted after the retention period
(90 days). Code: `altiora/inbox.py`, `altiora/pg_inbox.py`, routes in `altiora/api.py`.

Email is not built. A notification is one row in `altiora_notifications`; sending an email later means one function
called where `notify` inserts the row, plus a per-member switch. Nothing else changes.

**Contact requests** (`contact-requests`, script `static/contact.js` on the team page). Defaults, in the module's
`policy` (change them there, no code change):

| Setting | Default | Meaning |
|---|---|---|
| `screening` | `editors-first` | An editor reads every request and passes it on or declines it. `flagged-only` sends clean requests straight to the member; flagged words still go to an editor. |
| `per_connection_hour` | 3 | Requests one connection can send in an hour (all attempts count). |
| `per_member_day` | 10 | Requests one member can receive in 24 hours. |
| `retention_days` | 90 | Requests older than this are deleted; declined ones after a day; a member's Delete removes the row at once. |
| `min_seconds` | 8 | Forms sent faster than this, or with the hidden box filled, get the usual thank-you and nothing is kept. |

A member's card shows "Ask to contact" only when the member switched it on, their account is active, they ticked
"I consent" (at any age; turning requests off clears it), and no editor hid `contact` on their profile. The visitor gives a name, a reply address and
a message of 10 to 1000 characters; phone numbers, email addresses and links in the name or message are refused. The
member sees the name and message in their inbox, and the reply address only when they press "Show their reply
address"; the member's own address is never shown to the visitor. A member can report a request (it goes to the
editors' queue) or delete it. The build only ever sees `contact_open: true`, never an address. Tests:
`tests/test_inbox.py` and, in a browser with axe in English and Arabic, `tests/test_inbox_browser.py`.

## The admin area, listing drafts and the Input button

Built on 20 December 2026 for the project lead's brief and switched on the same day (`content/modules.json`): `admin-area`,
`listing-drafts` and `input` (which needs the admin area). The build writes `admin_area`, `listing_drafts` and `input`
into `.altiora-build.json`; with a module off its addresses answer 404 (tested). Code: `altiora/manage.py` (the API and
its role table), `altiora/pg_manage.py` (the tables of the admin area), `altiora/tables.py` (reading files, the Google fetch),
`altiora/importer.py` (columns to fields, plain-word problems), `static/account-admin.js`, `static/account-listings.js`.

**One admin area** (`/account/admin/`). Editors and admins do all their work signed in. Every
address names the lowest role that may use it in `manage.ROUTES`; a test calls each one as nobody, a member, an editor
and an admin. Editors: waiting answers (with the picture
editor), decided answers, all listings, the roster, programmes, site statistics, the Input button with a file. Admins also: arrange the
team page and set its founder, Executives and Heads, add a member, make accounts and setup links, roles, suspend and restore, sign-in locks, signing
everyone out, rebuilding the site, the audit log, members waiting from an import, a Google link on the Input button, and bringing the listing files in. An admin cannot suspend
themselves or change their own role. The editors' queue (`/account/editor/`) stays
where it is and links to the admin area.

**Switching the admin area on retires** the review page (`/admin/` sends visitors to `/account/admin/`), its password
(every `/api/admin/` address answers 410) and the shared profile link: no new link can be made (`tools/forms.py
invite` refuses too) and existing ones answer "retired". Answers already waiting are decided in the admin area.
Published profiles are not touched. The first admin is made from the command line:
`tools/members.py create <id> --role admin` for someone who already has a card, or with `--name "Name"` for someone who
does not (a card that stays off the team page until they write a profile and tick the consent box); then open the setup
link and choose a password. `ADMIN_TOKEN` is no longer read once the admin area is on.

**Nobody can be locked out for good.** If there is no active admin with a password, the server
says so in its start-up log and `tools/members.py accounts` says so too; the existing commands (`create`, `role`,
`restore`, `link`) run against the database from the lead's own computer and get an admin back in with
no code change and no deploy (EDITING.md, "If nobody can get into the admin area"; tested in
`tests/test_switch_on.py`).

**Members.** Add a member: name and programmes in; a card, an account and a setup link out, in one transaction (all
three or nothing). The link is shown once and only its fingerprint is stored. The new card (`status: card` in
`altiora_members`) is not on the team page until the member writes their profile and ticks the consent box.
Programmes for any card are edited in the browser and kept in the card's record in the database (`focus`). The
roster shows every card with its profile, picture, account and setup link, and its next step.

**Accounts** (`altiora/account_desk.py`, `static/admin-accounts.js`; admins only):

- `POST /api/manage/members` takes `username`; `POST /api/manage/members/username` with a name answers a suggestion (Latin
  letters, or Arabic letters spelled one by one, or nothing). A username is 1 to 30 letters, numbers and hyphens, at most 4
  numbers, not one of the ids the Team page uses (`RESERVED`; a test compares it with the built page).
- `POST /api/manage/accounts/everyone` with `members` (the ids the admin saw without an account) makes every account and link
  in one transaction. `POST /api/manage/pending/approve` with `rows` (`id`, `name`, `username`) does the same for members
  waiting from an import. If anything changed meanwhile, nothing is made and the answer is 409.
- `POST /api/manage/accounts/<id>/setup-link` takes `seen`, the newest link the admin saw (`link.ref` in the roster). A second
  press answers 409 and the first link keeps working, so the page never shows a link that is already off.
- `.../suspend` needs a `reason`; `.../unlock` clears a sign-in lock; `.../role` and `restore` as before. A change that
  would leave no usable admin is undone and answers 409 (`_keeping_an_admin` in `pg_accounts.py` holds a lock while it looks,
  so two admins who act at the same moment cannot do it either). The command line keeps the same rule.
- `POST /api/manage/site/rebuild`, `POST /api/manage/sign-out-everyone` (every session but this one), and
  `POST /api/manage/log` with `kind`, `person`, `from`, `to`, `before`: the audit log as sentences, 50 at a time
  (`altiora/audit.py`).

Tests: `tests/test_accounts.py` (database, browser, and from Add member to the built Team page).

**Site settings** (`altiora/site_settings.py`): `GET /api/manage/settings`, for editors and admins, read only. On and off come
from the build the server is serving (`modules` in `.altiora-build.json`), not from the file, so a page that switched itself
off for want of a contact address shows as off. Tests: `tests/test_site_settings.py`.

**Team page** (`GET` and `POST /api/manage/team`, admins only). The list shows who is on the team page, in order, and who
is not and why; saving sends `{"shown": [ids], "left_out": [ids]}`, replaces the whole order in one transaction, writes
`team-arranged` to the audit log and rebuilds the site. Only published profiles that no editor hid can be on it. A
profile nobody has placed yet goes after the placed ones, except the founder's (the name under the letter in
`content/home.json`, or an id made from it, with or without a number such as `-2`), which goes first. Profiles with the same name count as one
person: a placed one wins, then the newest approved, then one with a picture. Both show only when an admin chose both.
Several cards can look like the founder's. The own card is, in this order: the one with the full name, the one whose id is
the founder's name without a number, with a number, then one with only the first name or an initial. A lower one never
takes its place (`founder_rank`).

Who leads is sent along: `"roles": {"founder": "<id>" or "", "executive": [ids], "head": [ids]}`. It is kept in `altiora_team_roles`
and in nothing else: no name, profile, imported row or account role ever sets it. A role answers 422 unless its person is on the list
that is sent (a founder who was already set may stay without being shown). Executives and Heads who are not on that list, because
their card is hidden for now, keep theirs. Each change is one line in the audit log (`team-role-given`, `team-role-taken`).
`GET` answers `seen`, a short mark of the places and roles as they are; when `POST` sends an older one, nothing is saved and the
answer is 409. A page that was opened before there were roles sends neither, and leaves the roles alone. While nobody has been made
the founder, `roles_of()` gives the place to the card that `founder_rank` puts first. `no_programme` marks everybody on the page
without a programme, on this list and in the roster.
Tests: `tests/test_team.py` and, in a browser, `tests/test_admin_browser.py` (the admin's list) and `tests/test_team_page.py` (the page).

**A member's card** (`altiora/profile_desk.py`, `static/member-desk.js`, on the Editors' queue and in the admin area alike):

- `GET /api/editor/profiles/<id>`: the words, where the card shows (`page`, `hidden`, `left-out`, `double` or `none`), the hidden
  parts, what waits, and `mark`, a fingerprint of the words. The email address is never sent, only whether it is shown.
- `POST /api/editor/profiles/<id>/edit` with `values`, `mark` and `waiting` (the ids of the waiting words the editor saw): the
  member's own checks (`safety.clean_words`). A flag answers 422 with `flags`; sending the same list back as `accept_flags`
  saves past it and records it. A different `mark`, or words that arrived meanwhile, answers 409. It changes the four words
  only and never the status, the consent, the email or the links.
- `POST /api/editor/profiles/<id>/remove-picture`, `hide`, `show`, `restore` (words only, checked again), and
  `GET .../history` and `.../picture`. Each writes to `altiora_member_history` and to the audit log under the editor's name.
- `POST /api/editor/submissions/<id>/approve` takes `images`, the crop made in the picture editor (`static/picture-desk.js`);
  `reject` takes `reason`, which the member sees.
- `GET /api/account/me` answers `card` (what the member sees under Your card, made from the history and the answers),
  `to_do` (waiting counts, editors only) and `listings` (the member's own that came off the site or were left out).
  `POST /api/account/profile` takes `mark`, so a page opened before an editor's correction cannot undo it.
- `GET /api/profile/<id>/email` answers only for a card that is on the Team page.

Tests: `tests/test_member_cards.py` (database and browser), `tests/test_team.py`.

**The listing page.** `altiora/pages.py` draws a listing with `listing_head` and `listing_body`, for the public page and for
the editing page alike, so the two cannot drift. Each value goes through one function, `show(part, html, missing)`: the
public page passes it through unchanged, and `altiora/listing_desk.py` wraps it in a marker that names its part and says
when it is missing. `altiora/listing_fields.py` lists which fields each part edits and which are not shown on the site; a
test compares that list with every field in the listing files. The addresses:

- `GET /api/listings/<id>/page`: the marked page, the record, the parts, the problems (each at its part) and the flags. The
  parts are sent only to someone who may edit the listing.
- `GET /api/listings/<id>/view`: the same page without markers, for reading before a verify.
- `POST /api/listings/preview` with a record: draws it and checks it, and saves nothing.
- `GET /api/manage/listings` (editors): every listing that is not archived, with its state, next check, missing values,
  problems and whether the build left it out.

The browser (`static/listing-editor.js`) keeps the record it was given and changes only the fields somebody edits, so
opening and saving leaves everything else as it was. Editor notes are taken out of what the server sends to anyone but an
editor and the listing's author. `static/desk.js` holds what every listing page shares: plain messages when the connection
fails or the answer is not JSON, buttons switched off while they run, the confirmation box, and a sign-in box when the
session ends that sends the waiting change again, so nothing typed is lost. `static/listing-tools.js` holds the reading
box, Hide, Archive, Release and Earlier versions. Tests: `tests/test_listing_rules.py`, `tests/test_listing_editor_browser.py`.

**Listing drafts.** Anyone signed in starts a listing by pasting the provider's page address: the draft starts with it
as the page checked and the place to apply. Nothing is fetched from it. The form has five sections (what it is, who can
apply, dates, costs, evidence), done in any order; every change is saved to the draft, and the draft can be resumed
later. Each section says what is still missing, from `records.validate_opportunity` itself. Sending it uses the same
code as before: with "I opened the provider's page today" ticked it goes live, without it it waits for any member. The
tick appears under the listing as it will appear, and goes away again when something is changed.
Needs you: your drafts, listings waiting to be verified (closing soonest first), 90-day checks due and deadlines in
the next 14 days (to the exact instant, as the site counts Closing soon).

**The Input button.** Editors and admins upload a .xlsx, .csv, .ods or .docx file (at most 2 MB, 200 rows, 60
columns) of opportunities or members; admins may instead paste a Google Sheets or Docs link shared as "anyone with
the link". The preview shows every row, the field each column fills (changeable by hand) and each row's problems in
plain words; nothing is saved until Import, and only rows without problems can be imported. Opportunities go through
the same checks as the AI import (`api.plan_import`): saved as waiting, never published, any human check removed,
possible copies of a listing already there (or earlier in the file) marked. A row without an id gets one made from its
title, always unique; a row with the same title and addresses as a listing already there is refused, so importing twice
adds nothing. A row whose id matches a listing corrects it (admins only, `importer.corrected`): only the filled cells
change, the preview answers `changes` with old and new for each, and the import sends back the version the admin saw
(`seen`), so a listing changed meanwhile stops the whole import with 409. A corrected listing waits for a member to verify
it, keeps an editor's hold, and is in the history and the audit log (`listing-updated`). All chosen rows are saved
together or none. Members become waiting cards, and a name already in from the same file is not added again; an admin approves each one, which makes the card, the account and the link, as
Add a member does. Templates: `/account/admin/opportunities-template.csv` and `members-template.csv`.

Only typed cell values are read: a formula cell is reported and its saved result is never used, CSV cells that start
with `=` are refused, and macros, pictures, embedded objects, comments and links to other files are never opened.
Files with XML entity declarations, or that unpack to more than 30 MB, are refused. The uploaded file lives only in
memory during the preview request; the preview, re-checks and the import send the cell values back, and the server
checks them again.

**The Google import** is the only outside request the site makes (AGENTS.md). The address must be a
`https://docs.google.com/spreadsheets/d/<id>` or `/document/d/<id>` link; the server builds Google's export address
for it (CSV for a sheet, .docx for a document), follows redirects only within `docs.google.com` and
`*.googleusercontent.com`, gives up after 15 seconds or 2 MB, and says plainly when the file is private. The fetch is
tested against a stand-in for Google, not against Google itself (the test machine cannot reach Google).

## The attacks people try first (24 December 2026)

`tests/test_attacks.py` tries each of these on a throwaway copy. The site sells nothing and runs no AI, so prices,
payments, orders and prompts have nothing to attack; a draft an AI made can only be saved as waiting.

- **Drafts and the public build.** The build that makes the public site never receives a listing that is not published,
  or an editor's note (`PgStore.materialize`, `drafts=False`). So it cannot show one by mistake, and nothing a member
  types in a draft can make the build fail. Before this, a draft with the id `team` would have stopped the site from
  starting again after a restart.
- **Known and accepted:** anyone who knows a username can lock it for 15 minutes by typing five wrong passwords. The
  other way round, no limit, would be worse. An admin clears the lock in the Roster ("Clear the sign-in lock"). Only the
  last admin has to wait it out.
