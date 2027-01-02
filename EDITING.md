# Editing Altiora

This guide is for anyone who keeps the site up to date. You need Python 3 (nothing to install) and a
copy of this repository. Every change follows the same three steps:

1. Edit a file in `content/` (or `src/` for the home page and the programmes).
2. Run `python3 build.py`. It stops and lists every problem if a record is incomplete.
3. Open the pages in a browser and check them, then commit. Deploying is a separate decision.

To see your work before it is public, run `python3 build.py --preview --out /tmp/altiora` and open
`/tmp/altiora/index.html` through a local server (`python3 -m http.server -d /tmp/altiora 8000`, then
http://localhost:8000). A preview build also shows records waiting for review, with a yellow
"Waiting for review" bar. Never deploy a preview build.

## What lives where

| Path | What it is |
|---|---|
| `content/home.json` | The words on the home page, scene by scene, and the founder's letter. `*Asterisks*` mark italics. The letter lies on two sheets of paper (`sheets`) and also appears on About. Each pillar's question and text also appear on What we do. |
| `content/team.json` | The Team page's headline and introduction. The people are in no file: they come from the approved profiles in the database, and an admin sets the order and the groups ("The team page", below). |
| `src/home.html`, `src/journey/`, `src/media/home/film/` | The home page and its scroll-led film through the hero, Health, Knowledge and Opportunity. `docs/JOURNEY.md` explains how it is directed. What we do, Team and Start here are their own pages. Keep the design as it is. |
| `src/data/programmes.json` | The four programmes: What we do (`/programmes/`) and one page each (`/programmes/financial-digital-literacy/` and so on). The words of three of them are the founder's (December 2026). Youth Innovation & Entrepreneurship keeps its earlier words until it has new ones. A list of plans has a heading of its own (`list_title`: What we’re developing, or Potential areas of education), so that nobody takes a plan for something finished; take it away only once the thing exists. Change the words here, add no facts, numbers or partners, and bring `tests/new_copy.txt` along: the tests compare the pages with it. Old addresses (`/programmes/#health/health-medical`) still lead to the right page through `content/legacy-routes.json`. |
| `content/site.json` | Organisation details: contact email, social accounts, the review switch. Empty means hidden. With no contact email and no public form on, the Contact and Corrections pages and every link to them stay off the site. |
| `content/modules.json` | Every page and tool, and whether it is switched on. |
| `content/legal.json` | The words of the Privacy, Terms and Cookies pages ("The legal pages", below). |
| `content/i18n/` | The site's words in ten more languages, one file each ("Languages", below). |
| `content/opportunities/` | The opportunity listings as files. Once they are brought into the database (the admin area, Listing files), the database copy is the one the site shows and these files are only the starting copy. |
| `content/help/` | One file per local help service or official directory. `_gaps.json` lists what is still missing. |
| `content/members/` | On a laptop without a database only: approved member profiles and pictures, written by the server. On Railway they live in the database. Do not edit by hand. |
| `content/forms/` | Form definitions (the member profile form and two switched-off examples). |
| `content/learn/`, `content/planner/`, `content/apps/` | Switched-off modules. Each has a `_README.md` with the steps to publish. |
| `content/legacy-routes.json` | Old addresses and the page that now covers each. |
| `altiora/` | The page generator and the forms server. Code, not content. |
| `tools/` | Editor tools: `members.py` (accounts and database listings from the command line, and the way back in if nobody can open the admin area), `check.py`, `approve.py` (help records), `forms.py`. |
| `static/` | The scripts and styles the inner pages use. The picture editor (`avatar.js`, `avatar.css`) is also the one in the admin area. |
| `tests/` | Automated tests: `python3 -m unittest discover -s tests`. |

## Listings: opportunities and local help

Every listing starts waiting for a check and is not on the public site until a person checks it.

**Opportunities live in the database.** Since the admin area was switched on (December 2026), the opportunity
listings are kept in the site's database, not in the files. An admin brings the files in once: the admin area
(`/account/admin/`), section Listing files, **Bring the listing files in** (or `python3 tools/members.py import-files`
from your own computer; "Running it on Railway", step 7). Every file is checked first: if one has a
problem, nothing is brought in and each problem is named. Pressing it again changes nothing. From then on the
database copy is the one that counts: the site shows it, and a change to a file in `content/opportunities/` with
the same id no longer reaches the site. A listing whose database copy is broken is left off the site rather than
falling back to the file.

**To publish an opportunity**

1. Sign in on Your account and open **Listings** (`/account/listings/`). **Needs you** lists the listings waiting to
   be verified, closing soonest first, with a Closing soon or Closed mark beside each deadline. Editors and admins see
   the same list in the Editors' queue (`/account/editor/`), Listings waiting.
2. Press **Read it, then verify**. The listing opens as it will appear on the site, with every quote and link it rests on.
3. Open the provider's page yourself. Check that it still says what the listing says: who can apply, the deadline and
   its time zone, and every cost. If anything changed, press **Edit** and put it right.
4. Tick "I opened this page today and it says what the listing says" and press **Verify and publish**. Today's date
   and your account are recorded (never shown on the site) and the next check is set to 90 days ahead, or to the deadline
   if that is sooner. The site is rebuilt at once.

A listing on the site whose 90-day check is coming up is under **90-day checks due** on the same page, with **Read it,
then verify again**. A closed listing has no Verify: put in the new deadline when the provider announces it, or archive it.

**To correct a listing.** Editors and admins open **All listings** in the admin area (`/account/admin/`), find it by title
and press **Open**. Members press **Edit** beside their own listings. The page shows the listing as visitors see it, with
**Edit** beside each value:

- values visitors see as "Not stated" or a dash are outlined, marked **Missing** and counted at the top. Fill one in only
  if the provider's page says it;
- a mistake that stops the listing from being saved is named beside the value and at the top;
- interests, the end date, the date and method of the research check and the editor notes are under **Not shown on the
  site**. Editor notes are seen only by editors and the member who added the listing;
- nothing is saved until you press the button at the bottom, and the line above it says what will happen. **A live listing
  saved without the tick comes off the site** until someone verifies it;
- if somebody else changed the listing while you had it open, nothing is saved and the page offers to reload it;
- if the word and link checks flagged something, an editor can read what was flagged, tick that it can be published, and
  publish it. The log keeps the words and the editor's name.

**All listings** also shows each listing's state, its next check and how many values are missing, and has:

- **Hide**: takes a listing off the site until an editor presses **Release**. Nobody can verify it before that, the member
  who added it included. The reason you give is shown to that member;
- **Archive**, and one button that archives every closed listing after showing you which;
- **Earlier versions**: who wrote each version and when, and what it differs in.

**Archiving and bringing a listing back.** **Archive**, in the Editors' queue and in All listings, takes a listing off
the lists and the site; it asks first and names the listing, and nothing changes until you press the button with its name.
**Archived listings**, further down the Editors' queue, shows every archived listing with **Bring back to waiting**, and
**Earlier versions** shows every version kept, each with **Bring back version** and the number. Whatever you bring back
waits: a member opens the provider's page and verifies it before it goes live again. Only editors and admins with
two-step sign-in see archived listings and earlier versions.

To add one, paste the provider's page address into **Start a listing** on the Listings page and fill the five sections.
**See it as it will appear** shows the finished listing, and the tick that publishes it is under it. Or import a table
with the Input button in the admin area. The server makes each listing's id from its title and keeps it unique, checks
every listing by the same rules as the files (`altiora/records.py`) and hides a published one when its deadline passes or its 90-day check is overdue.

**To correct many listings from a sheet** (admins only), write each listing's id in the Id column (open a listing to see
its id) and fill only the cells to change; an empty cell leaves what the listing says now. The preview shows old beside
new for every change. Tick the rows you have read and press Import: all of them are saved, or none. A corrected listing
that was on the site comes off it until a member verifies it.

**Local help** is still published from the files:

1. Open the record's `source_url` yourself. Check that the provider's page still says what the record says.
2. Fix the record if anything changed.
3. Run `python3 tools/approve.py help/<id> --by "Your name"`. It shows the record, refuses if anything is missing,
   and asks you to type yes. It writes today's date and your name into `checks` (your name is never shown on the
   site) and sets the next check for 90 days later if none is set.
4. Run `python3 build.py` and look at the page.

`python3 tools/approve.py --waiting` lists every file that waits for review. `--all help` goes through a whole
collection one record at a time. `--unpublish` puts a record back to review and `--archive` takes it off the site for
good while keeping the file.

**Help records marked `"sensitive": true`** (emergency numbers, crisis lines, protection hotlines): call
or open the route yourself before you publish. A wrong number can hurt someone.

**When someone searches for help in a crisis.** On Start here, words such as suicide, self harm, abuse or انتحار, and any
search with no result, show a fixed "Need help now?" line that leads to Find local help. A crisis word never shows
listings, and the listings page shows the same line for one. The line names a service only when the visitor also types
a country with a published emergency or wellbeing record; until then it says to contact local emergency services or an
adult you trust. The words are in `static/search.js` (`URGENT`), with a table of examples in
`tests/test_need_help_now.py`. Find local help shows only the parts that have something published in them.

**Rules for every record**

- Only facts the provider's own page states. Put the exact words in `evidence`. Every item needs three things: what the quote
  shows (`fact`), the exact words (`quote`) and the full `https://` address of the page (`url`).
- Unknown is an answer. If a cost or date is not stated, set its status to `unknown`; the site says
  "not stated" rather than guessing. Never write "free" unless the page says so. When the site itself uses the word is under
  **What "free" means** below.
- Deadlines need the provider's time zone (`tz`, for example `Europe/London`). Without it the site shows
  "Dates not announced", never a countdown.
- `editor_notes` is for editors only and is never copied to the site.
- Where someone lives is not their nationality. Keep `residence` and `nationality` separate.

**Adding a help record:** copy an existing file in the same folder, rename it to the new id (lower-case words joined
by hyphens), change every field, set `"status": "review"`, and run `python3 build.py`.

**Ways to reach a service** (`contact_routes`). Each has a `type`, a `value` and a short `note`. The type decides the word
in front of it on the site:

| `type` | The site says | `value` |
|---|---|---|
| `phone` | Call | A number. |
| `text` | Text | A number that takes text messages. |
| `chat` | Chat | The chat's full `https://` address, or the number to write to in an app. Name the app in the note, for example WhatsApp. |
| `video` | Video call | A full `https://` address or a number. Name the app in the note. |
| `sign_language` | Sign language | A number or address for people who sign, when the page does not say what kind of call it is. |
| `email`, `web`, `in_person` | Email, Website, In person | An address. |

Enter a route only from the service's own page, and only in the way that page gives it: a phone number is not a text or
WhatsApp number unless the page says so. Every number, email address and chat or video address must also stand in `evidence`,
or the record is refused. A number under Chat, Video call or Sign language is shown but is not a link, because a link would
start a voice call.

## The weekly check

`python3 tools/check.py` changes nothing. It reads the files only, so for opportunities it covers the files, not the
database copies; Needs you and the server's daily check cover those. It lists:

- **Must fix before the next deploy:** broken records, published listings whose deadline has passed,
  published records whose check is overdue. It exits with an error when this list is not empty.
- **To look at soon:** deadlines and checks due in the next 14 days (`--soon 21` for three weeks).
- **Waiting for an editor.**
- **Sentences over 25 words**, with the page and the first words of each.
- **Text above the reading level**, once a level is set (below).
- **Setup list:** empty slots such as the contact email, social accounts, the reading level and the team video.

`python3 tools/check.py --links` also opens every address in the records once and lists any that fail
or now go somewhere else. Some official sites refuse automated readers; open those by hand.

### Long sentences and hard text

This part of the check is for whoever decides the words. It changes no text, never makes the check fail and never stops a
build. It reads the pages that are built, so run `python3 build.py` first. The admin area's Site settings says which file
holds which words. To read pages that are switched off, build them into a folder
(`ALTIORA_ENABLE=learn,planner python3 build.py --preview --out /tmp/altiora`) and run `python3 tools/check.py --site /tmp/altiora`.

**The level is the project lead's decision and is not set.** To set it, write a whole number in `reading_level` in
`content/site.json`; the check then names every text above it. The number is about the years at school a reader needs. It
comes from a formula for English (the Automated Readability Index: longer words and longer sentences make it higher), so it is a
hint, not a judgement: it cannot tell whether a text is clear. For comparison, the W3C's strictest rule (WCAG 3.1.5, level
AAA) asks for a simpler version of any text that needs more than lower secondary education, seven to nine years at school.

What it reads: all the text between two headings, when it has 40 words or more; shorter text gives no useful number.
Capitalised names inside a sentence do not count towards the level. It leaves out long quotations such as a listing's evidence, text in
other languages, and words a script writes after the page has opened.

### What GitHub checks by itself

`.github/workflows/content-check.yml` runs on every pull request, on everything that reaches `main` (a direct push
too) and every Monday. It never deploys or changes anything. It fails when:

- a committed page is not exactly what its source builds, for example because a built page was edited by hand. To see
  which one, run `python3 tools/same_as_build.py`; to fix it, make the change in the source, run `python3 build.py`
  and commit what it writes;
- `python3 tools/check.py` finds something that must be fixed;
- a test fails, or a test is skipped. It runs all of them with PostgreSQL and a browser, on the site's Python version, in
  eight parts side by side.

A failed check after a direct push to `main` can only report: the change is already there. To stop it from getting
there, switch on a branch rule in GitHub: **Settings, Rules, Rulesets, New branch ruleset**, for `main`, with
**Require a pull request before merging** and **Require status checks to pass**. Choose two checks: "The site is what its
source builds" and "Every test, with PostgreSQL and a browser". The second one passes when all eight parts have passed.

## Switching pages and tools on and off

`content/modules.json` lists every page and tool. A module is visible when **both**
`"enabled": true` and `"status": "published"`. Each entry also says whether it appears in the top
navigation (`nav`) and the footer (`footer`), and `home_links` adds a button to a foundation on What we
do (for example `"sector:health"` puts Find local help beside Health). For a course, `"programme:youth-innovation-entrepreneurship"`
puts it at the top of that programme's page. No code change is needed.

Switched off on 17 December 2026, at the project lead's request:

| Module | Why it is off | To switch on |
|---|---|---|
| Learn for free | The four guides need a check by the Knowledge programme. | `content/learn/_README.md` |
| Start a local project | The templates need a check, and an adult must review the permission questions. | `content/planner/_README.md` |
| Apps | No apps exist yet. Apps appear on their own programme page, not a separate apps page. | `content/apps/_README.md` |
| Site statistics (`analytics`) | Built on 19 December 2026; the privacy page wording waits for the project lead. | `docs/ANALYTICS.md` |
| Inbox (`inbox`) | Built on 19 December 2026; needs member accounts. Email delivery is not built. | `docs/BACKEND.md`, Inbox and contact requests |
| Ask to contact a member (`contact-requests`) | Built on 19 December 2026. A member of any age switches it on by ticking I consent; an editor reads every request first. Needs the inbox. | `docs/BACKEND.md`, Inbox and contact requests |
| Essentials of Entrepreneurship (`essentials`) | Prototype of 2 January 2027. The lessons need a reader with business experience. Once it is on, it also stands at the top of the Youth Innovation & Entrepreneurship page. | `docs/ESSENTIALS.md` |
| Deadline countdowns (`deadlines`) | Built on 20 December 2026; waits for the project lead. | "Deadlines" below |

Built on 23 December 2026 and off until the project lead switches them on:

| Module | What it adds | Before switching it on |
|---|---|---|
| Search in Arabic and French (`search-languages`) | Start here, Find opportunities and Volunteer understand Arabic and French words. | Someone who reads the language checks its words: "Search in Arabic and French" below. |
| Filter by language (`language-filter`) | Find opportunities and Volunteer can show only the listings that run in a chosen language, and say how many others fit but do not state one. | Fill in Languages on each listing from the provider's page (All listings, Open). On 24 December 2026, 34 of the 39 listing files did not state one. The chosen language goes into the page's address, so add it to what `content/legal.json` says about the filters, in the same commit. |
| Costs that stop students (`student-costs`) | Every listing page also shows visa or passport costs, required tests, documents, device and data needs, and how payment is taken. | Fill them in on each listing first: "Costs that stop students" below. Until then each one says "Not stated" and no listing says "No costs". |
| Help without a voice call (`help-without-call`) | Find local help gets a box, "Show only services I can reach without a voice call". It keeps the services with at least one route other than a call. The choice is never saved or sent. | Publish help services first: the box appears only while a listed service has such a route. |

Switched on by the pull request "Switch on The Climb": a youth mental health course at `/climb/` (`climb`). `docs/CLIMB.md` says what is still to do
for it and how to switch it off again.

Switched on on 20 December 2026, at the project lead's request (live from the first deploy after that):

| Module | What it is | Where it is described |
|---|---|---|
| Admin area (`admin-area`) | One signed-in area for editors and admins at `/account/admin/`. It retired the old review page, its password and the shared profile link. | "Members, accounts and the admin area" below; `docs/BACKEND.md`, The admin area |
| Listing drafts (`listing-drafts`) | Start a listing from the provider's address, five sections saved as you go, and Needs you. | "Listings" above |
| Input button (`input`) | Import opportunities or members from a table, with a preview, in the admin area. | `docs/BACKEND.md`, The admin area |

**Deadlines.** Whether a listing is open, closed or opens later is worked out from the exact deadline instant in the
provider's time zone (`altiora/records.py`, `status_at`), and the browser repeats the same rule (`static/deadlines.js`),
so a page built yesterday still says Closed once the deadline has passed. A listing without a confirmed date and time
zone says "Dates not announced" and gets no countdown. With the `deadlines` switch on, visitors also see:

- a countdown on each open listing: Closes today, Closes tomorrow or Closes in 9 days, counted in the visitor's own
  calendar days up to the exact deadline;
- a red **Closing soon** badge in the last 14 days (14 × 24 hours) before the deadline;
- the opening date on listings that open later ("Opens" and the date);
- open listings closing soonest first in the default order;
- when the listing was last checked, and whether by a team member or by the research check;
- on the saved list, how many saved listings close within 14 days, and one button for a calendar file with every
  saved deadline.

Every calendar file reminds a week and three days before. Without JavaScript the page shows the fixed date only.
Nothing is fetched or sent. To switch it on, set `"enabled": true` and `"status": "published"` on `deadlines` in
`content/modules.json`, run `python3 build.py` and commit the result.

For the team, whatever the switch: the Input preview refuses a row whose deadline has passed, says why in plain words,
and marks a deadline within 14 days as Closing soon.

**Search in Arabic and French.** Whatever this switch says, the search knows the most usual word for each kind of listing,
for "free" and for every country in all ten languages (`static/search.js`). With the `search-languages` switch on, whole
searches are understood too: "منح مجانية في مصر" and "bourses gratuites en Égypte" find what "free scholarships in Egypt"
finds. The words are in `content/search-words.json`: the kinds of listing,
the cost filters and every country's name. Spelling variants (ة and ه, ى and ي, stretched letters, the prefixes ال, ب, ل
and و, French accents) are worked out, so each word is written once. The list was drafted together with the code and
nobody has checked it yet, so each language stays unused until a person has read it:

1. Someone who reads the language well reads its part of the file and corrects it, the countries included.
2. They write their name in `checked_by` and the date in `checked_on` for that language.
3. Set `"enabled": true` and `"status": "published"` on `search-languages` in `content/modules.json`, run
   `python3 build.py` and commit the result.

A language nobody has signed for is left out, and with neither signed for the switch does nothing. To try both first:
`ALTIORA_ENABLE=search-languages python3 build.py --preview --out /tmp/altiora`. The listings themselves stay in English.

**Costs that stop students.** A listing can hold five more things a student needs to know before applying: visa or
passport costs, required tests, documents, device and data needs, and how payment is taken. Each says "Not stated" until
someone fills it in from the provider's page. Choose **Needed** for anything a student must have, even something that costs
nothing such as a letter from school, and say what it is in the notes: a listing that asks for it is never called free.

While the `student-costs` switch is off, visitors see none of this. Editors, and members on their own listings, can already
fill the five in: open the listing, then **Not shown on the site**, **More costs**. The Input sheet takes a column for each.
Once the switch is on they stand under "What it costs" on the listing's page, are edited there, and members see them when
they add a listing.

**What "free" means**, whatever the switch. A listing says "No costs", and answers a search for "free" or "مجاني", only
when every cost is stated and none has to be paid. A cost the provider covers counts as free only when it is paid directly
or before the student needs it. If one of the five says something is needed, "No costs" goes even while the switch is off;
while it is on, one that is not stated has the same effect. How payment is taken is information, not a cost, so it changes
nothing. "Free to apply" is about the application fee alone. The cost line on a card names the application fee and its
waiver, then every amount, then whatever else a student pays for.

To try a switched-off module without changing the file:
`ALTIORA_ENABLE=learn,planner python3 build.py --preview --out /tmp/altiora`.

## Organisation details

`content/site.json` holds the contact email, social accounts and similar details. Leave a value empty
until it is real and checked. Empty values are not shown to visitors, and `tools/check.py` lists them.
Never fill a slot with a guess, a placeholder address or an account you have not opened yourself.

**Site settings** in the admin area shows editors and admins, without opening the repository, which pages and tools are on or
off and why, the organisation details, and for each piece of the site's wording which file holds it and who decides it. It
changes nothing. The list of wordings is `content/wording.json`: add a line there when a new page or text is added.

## Languages

The site is written in English and shown in ten more languages: Chinese, Hindi, Spanish, Arabic, French, Bengali,
Portuguese, Indonesian, Urdu and Russian. Each has its own addresses (`/es/`, `/ar/team/` and so on), a place in the
language list in the menu, and one file, `content/i18n/<code>.json`. The build makes the pages; nothing is translated in
the visitor's browser and no other company's service is used.

- **A file** pairs each English sentence with its translation, under `strings`. `{}` is a blank the site fills in (a
  date, a country, a number); write `{1}` and `{2}` when the order has to change. `<0>` and `</0>` mark where a link or
  italics begins and ends: keep every one of them.
- **When you change English words,** their translation no longer matches and that sentence shows in English on the other
  languages' pages. `python3 tools/translations.py es` lists what has no Spanish yet; add those lines to the file and
  build again. `tests/test_languages.py` fails while a public page has words without a translation. Both also look at words
  that do not show today: with every kind of listing and help service, with a contact address, and with the switches for
  deadlines, costs, calls and languages on.
- **Costs, lists and prices are put together from their parts,** so "you pay for {}", "travel" and "; " each have a line of
  their own in the file.
- **Checked by a person.** The translations of December 2026 were made with AI. Until somebody who speaks the language has
  read them, every page says so at the bottom. When they have, write their first name and the date in `reviewed_by` in that
  language's file and build: the note goes away. Start with the pages about health and help.
- **What stays in English:** the words of the privacy, terms and cookies pages (a note at the top says why), listings and
  services in their provider's words, members' profiles, the signed-in pages, and the messages to copy on the Contact page,
  because the team reads them. The project's name is never translated.
- **To add a language,** copy a file, change `code`, `name` and `dir` (`rtl` for languages written from right to left),
  translate it, and add the code and name to `languages` in `content/site.json`. To switch one off, take it out of that list and
  move its file away.
- The addresses given to search engines need `base_url` in `content/site.json`.

## The legal pages

`content/legal.json` holds the words of the privacy policy (`/privacy/`), the terms (`/terms/`) and the cookies page
(`/cookies/`). They describe what the code really does, so a change that makes the site keep something new, or stop
keeping something, changes these words in the same commit. Set `updated` to the day of the change.

- **Cloudflare Web Analytics** is a switch in the Cloudflare dashboard, not in this repository. While it is on,
  Cloudflare adds its measuring script (`static.cloudflareinsights.com`) to every page, and the privacy and cookies
  pages say so. After switching it off there, set `cloudflare_measurement` to `false`, build and commit.
- **No cookie banner.** The only cookie is the members' sign-in cookie, and saved listings are stored only when a visitor
  presses Save. Anything that is not strictly needed (advertising, embeds, other statistics) needs consent before it
  loads, and that has to be built first.
- **The contact address** (`contact.email` in `content/site.json`) is what people use to ask about their information. While
  it is empty the site has no Contact page, so the sentences that send people there are left out, and the privacy policy says
  that no address has been published yet. They come back when an address is set. A paragraph, bullet or section follows
  this through `"only": "contact"` or `"no-contact"`, the same way as `"cloudflare"` and `"no-cloudflare"`.
- **Cloudflare hides email addresses** in the pages it delivers ("Email Address Obfuscation" in its dashboard, on unless
  someone switched it off). A visitor without JavaScript then reads "[email protected]" instead of the address. The build puts
  `<!--email_off-->` and `<!--/email_off-->` around every email link (`leave_addresses()` in `altiora/site.py`), which tells
  Cloudflare to leave it as it is. An address typed as plain text, for example in a member's introduction, is still hidden.

## Members, accounts and the admin area

Editors and admins do their work in the admin area: sign in on Your account (`/account/`) with two-step sign-in on,
then press **Admin area** (`/account/admin/`). Every action needs an editor or admin account. Editors look after what the
site says; admins also decide who can sign in and who appears:

| Who | Can | Why |
|---|---|---|
| Members | Their own card, and listings: start one, edit their own, verify any that waits | Their own words, and a second pair of eyes on every listing |
| Editors, with two-step sign-in | Everything about the words and pictures: any listing (edit, publish, hold, archive, bring back), any member's card (correct, hide, crop or remove a picture, bring words back), programmes, waiting answers, importing new rows, reading the Roster and Site settings | Correcting a page needs no power over people's accounts |
| Admins, with two-step sign-in | All of that, and: add members, accounts, setup links, roles, suspend and restore, sign-in locks and two-step sign-in; who is on the Team page, in which order, and who is the founder, an Executive or a Head; approving members from an import; correcting listings from a sheet; bringing the listing files in; a Google link; Rebuild, Sign everyone out and the Audit log | These decide who gets in and who appears, change many records at once, or show who did what |

**Adding a member.** In the admin area, Members, **Add a member**: their name to show, a username and, if you know them,
their programmes. The page suggests a username from the name; you can change it, and it cannot be changed later. They sign
in with it, and it shows in the address of their card, so keep anything private out of it. For a name in Arabic letters
the suggestion is spelled letter by letter: change it to the way they write their name in English. For other scripts you
write it yourself. A name to show can be in any script and up to 200 characters long. The button makes their card, their account and a setup link in one step, or nothing at all. The link is shown once and never stored:
send it to them privately (never in the group chat). It works once, for 7 days. With it they choose their own
password, sign in, and write their profile themselves: name, statement, introduction and picture. Their card stays off
the team page until they write their profile and tick the consent box. A picture always waits for an editor: it
appears in the Editors' queue (`/account/editor/`) and in the admin area under Waiting answers, both with **Edit
picture** to fix the crop before approving: press the arrows, plus and minus, drag the picture, or use the arrow keys.

**Correcting a member's card.** Editors and admins open a card in two places: the Editors' queue, **A member's card**, or
the admin area, Members, Roster, **Edit the card**. There you can:

- correct their name, statement, introduction and activities. The same checks run as for the member's own edit. If the
  safety check stops on something, you see what, and you can go back or save it anyway; your name is kept with it in the log.
- remove their picture. It is deleted; the member can send a new one.
- hide any part, or the whole card, and show it again. A hidden part stays hidden when the member edits it.
- bring earlier words back. Only the words come back: today's programmes, email, links and hidden parts stay.

Nobody but the member can change their email or links. A card whose member has not agreed to appear stays off the site
whatever you save on it. If the member sent new words that still wait for a check, the card says so: decide those first,
because saving replaces them. If someone else changed the card while you had it open, nothing is saved and you are asked
to open it again.

**What a member sees** on Your account, under **Your card**: whether the card is on the Team page (with a link to it),
what waits for an editor, their picture now and the one waiting, the last decision with the reason if the editor wrote
one (**Do not publish** asks for it, and it is optional), which parts an editor hid, and what the team changed, by whom
and when. "Your profile is updated on the site" is said only when it is true for everything they changed.

**The team page.** In the admin area, **Team page** sets who appears on the Team page and in the team scroll on the home
page, in which order, and who leads. Give each person a number (1 comes first) or press **Leave out**, choose the
**Founder**, tick **Executive** or **Head** beside a name (or both), then **Save the team page**. The site updates at once,
and the Audit log names each change and who made it. If somebody else saved the list after you opened it, nothing is
saved and the page asks you to reload.

The Team page stands in groups: Founder, Executives, Heads, then the four programmes, then Team members. A group with
nobody in it does not show.

- Your numbers set the order inside each group. The home page shows each person once, in the order of the numbers.
- Someone with two programmes stands under both, and someone who is an Executive and a Head stands in both groups.
- The founder, Executives and Heads do not repeat under their programmes. Their cards name the programmes instead.
- People without a programme stand under Team members, and nothing on the site says that one is missing. The admin area
  does: this list and the Roster mark them with **No programme yet**. Set one with **Programmes** (below).
- Founder, Executive and Head only say where somebody stands on the Team page. They are not the roles of accounts
  (member, editor, admin) and give nobody any rights. Nothing but this list sets them. Until you choose the founder, the
  card with the name under the letter in `content/home.json` stands there.
- Somebody who is left out, or whose card an editor hides, stays an Executive or a Head for when the card is back.

A new profile joins at the end. Until an order is saved, the founder comes first and the others follow by their id. Two
profiles with the same name count as one person, so only the newest approved one is shown and the other waits under Not
shown. If they are two people, press **Show** on the other one and save. A card named with only the founder's first name or
an initial never takes the place of the founder's own card. A card that is not on the Team page (left out, hidden, or a
second card with the same name) is not public at all: nobody can ask for its email.

Every member card lives in the database; there is no hardcoded team list (the file `src/data/scholars.json` was removed
on 21 December 2026, the names in `content/team.json` on 22 December 2026). For someone with a card but no account yet, use the Roster:
**Make account** does one, **Make all … missing accounts** does every one at once (all of them, or none), and you send
each person their setup link. An account whose card is missing still shows in the Roster under its id, and its member can sign in
and write their profile. **Members waiting from an import** (the Input button) are approved one by one or
all together, which makes each card, account and link as Add a member does. You see every username first, and someone whose
name is already on a card is not ticked until you tick them. **Edit** corrects a row's name or programmes first. Importing the same file again never adds anyone twice.

**Programmes** for any card are edited in the browser (Members, Roster, Programmes) and kept on the card. A profile
appears on a programme page, and in that programme's group on the Team page, only when its card lists that programme.
What you write as an interest goes through the same safety checks as a member's words.

**The Roster** shows each person's setup link (no link, waiting until a date, expired, or used) and what comes next,
words and pictures that wait for an editor and a missing programme included. **Account** opens everything about one account. Each change asks you
first and says what it does:

- **New setup link**, for a first sign-in or a forgotten password. Any earlier link stops working. The links you made stay
  on the page until you leave it; a link that no longer works is taken away.
- **Change role**, **Suspend** (asks for a reason, which only admins see, and signs them out everywhere; their card stays, so
  hide it too if it should come off the site), **Restore**.
- **Turn off two-step**, for a lost phone. Be sure that it is them who asks.
- **Clear the sign-in lock**, shown when five wrong passwords locked the account for 15 minutes.

An admin cannot suspend themselves, change their own role or turn off their own two-step sign-in, so another admin does it,
or you use the command line below. No change, there or here, may leave the site without an admin who can get in; the one
exception is `two-step-off` on the command line, which is the way back in after a lost phone.

**Site and Audit log** (admins). **Rebuild site now** makes every page again from the newest records. **Sign everyone out**
ends every session except the one in your own browser. **Audit log** says who changed what and when: choose what to show, a
person and the dates. It never shows a password, a setup link or an email address, and a username that does not exist is
not repeated, in case someone typed their password there.

**Young members:** the profile collects no phone, school or social handles unless the member switches a contact item
on, and the consent line asks members under 18 to check with a parent or guardian first. The wording is a decision for
the project lead.

**Taking a profile down.** Open the card (above) and hide the whole card, or one part of it (statement, introduction,
activities, links, email, picture), at once. When a member asks for their profile to be removed for good:
`DATABASE_URL='<the public address>' python3 tools/forms.py withdraw --member <id>`, then restart the site service on
Railway (the site is rebuilt on every start). `python3 tools/forms.py purge` deletes stored answers older than each
form's `retention_days`; the server also does this once a day by itself.

### If the admin area says the site has stopped updating

Visitors still see the site as it was at the last good build, and everything saved since is kept. The notice lists what
is wrong, in the same words as the server's log on Railway. Once it is fixed, the next change rebuilds the site; the
daily check also tries again by itself.

"Some records are missing from the site, or shown without a part" means the rest of the site is up to date, but the
records named there hold something the pages cannot show. Fix the field it names and save the record again. If the note
says "the pages cannot be built with it", no field is known: undo what was last changed in that record, and pass the
line on to whoever looks after the code. **Rebuild site now** tries such a record again.

### If nobody can get into the admin area

If there is no active admin with a password and two-step sign-in (everyone lost their phone, the only admin was
suspended, or no admin was ever made), the server's start-up log on Railway says "Nobody can use the admin area".
Getting back in needs no code change and no deploy. From your own computer, with the database's public address
(`DATABASE_PUBLIC_URL`, "Running it on Railway", step 7; treat it like a password):

```
DATABASE_URL='<the public address>' python3 tools/members.py accounts
```

shows every account and ends with "Admins who can use the admin area now". Then, whichever fits:

| What happened | Command | Then |
|---|---|---|
| No admin at all, or you have no card yet | `python3 tools/members.py create <id> --role admin --name "Your name"` | Open the setup link it prints, choose a password, sign in, turn on two-step sign-in. The card it makes stays off the team page until you write a profile and tick the consent box. |
| An admin lost their phone | `python3 tools/members.py two-step-off <id>` | They sign in with their password and turn two-step sign-in on again. |
| An admin forgot their password | `python3 tools/members.py link <id>` | They open the new setup link and choose a new password. |
| The admin was suspended | `python3 tools/members.py restore <id>` | They sign in as before. (The last admin who can get in cannot be suspended or lose the role: make another one first.) |
| An account should be an admin | `python3 tools/members.py role <id> admin` | They sign in; two-step sign-in must be on. |

Each command needs `DATABASE_URL='<the public address>'` in front, as above. Run `accounts` again to check.

### Answers from the old shared link (history)

Until 20 December 2026, members filled in one form opened from a shared link posted in the group chat, and an
editor approved each answer on the review page (`/admin/`) with a password (`ADMIN_TOKEN`). The admin area retired
all three: `/admin/` now leads to the admin area, the review page's addresses answer that they are retired, the shared
link answers "retired", and `tools/forms.py invite` refuses to make a new one. Answers that were already waiting are
decided in the admin area, Waiting answers: choose the card each one updates, or **Add as a new member**, check the
picture (**Edit picture** opens the same editor), then approve. Published profiles were not touched.

## Other forms: opinions, feedback, public suggestions

The same system runs any form described by a file in `content/forms/`. Besides the profile form, two
examples are included and switched off:

- `feedback.json`, mode **link**: one shared link for a group, such as a class or a workshop. Answers go
  to the team and are never published.
- `suggest-listing.json`, mode **public**: anyone can send a suggestion. Public forms automatically get
  stricter limits: at most 20 answers an hour from one connection (this one uses 5), a hidden trap box
  for automated senders, a minimum time to fill, no picture uploads, and a required retention period.

The three modes:

| Mode | Who can open it | Use it for |
|---|---|---|
| `invite` | One named member per link | No form uses it now |
| `link` | Anyone with one shared link, until it expires or is switched off | A class, a workshop, an event (member profiles used it until 20 December 2026) |
| `public` | Anyone | Suggestions, open questions. Expect spam. |

Field types: `text`, `textarea`, `select`, `radio`, `checkbox`, `email`, `url`, `image` (invite and link
forms only). Give each field a `label`, set `required` and `max` where useful, and keep the form short.
Ask only for what you will use. A new form is checked when the server starts and refuses to open if a
rule is broken (for example, a public form with a picture field, or a member form asking for an email).

To open a form: set `"enabled": true` and `"status": "published"`, start the server, and for link
forms create the shared link with `python3 tools/forms.py invite --form <id> --days 7`.

## The forms server

The site is served by a small Python server, `altiora/server.py`. It builds the site, serves only the
built files (never `src/`, `content/`, the Python files or anything else in the repository), and runs
the forms, member accounts and the admin area.

On a laptop, for testing, it keeps everything in a PostgreSQL database:

```
python3 -m pip install -r requirements.txt
python3 -m altiora.server --site . --database-url 'postgresql://localhost/altiora_test'
```

Member accounts and the admin area need the database. Without `--database-url` (or `DATABASE_URL`) the server keeps
form answers in a folder (`--data`, outside the site folder, never committed) and member accounts are off; that
folder mode still has the retired review page, opened with an `ADMIN_TOKEN` password, for testing only. `--preview`
opens forms whose status is `review`, for testing.

## Running it on Railway

`Dockerfile` and `railway.json` tell Railway how to run the site: it installs the one package, starts
`python3 -m altiora.server --railway`, builds the site with the approved profiles and listings from the
database, and serves it. `--railway` listens on Railway's `PORT`, reads `DATABASE_URL` from the service's
variables, keeps nothing on the service's own disk (Railway wipes it on every deploy), and reads the
visitor's address only from Railway's proxy. Railway checks `/healthz` before it switches visitors to a new
deploy, so a deploy that fails to start leaves the old one running. Up to 1,024 requests that arrive at the same
moment wait their turn; Python's own limit is 5, and the rest would be dropped and try again a second or more
later (`tests/test_many_at_once.py`).

Nothing secret is ever committed: the database address lives only in Railway's variables.

What to set up, once, in the Railway project that runs the site:

1. **Add the database.** In the project, press **+ Create** (or **New**), choose **Database**, then
   **PostgreSQL**. Railway adds a service, usually called `Postgres`. It is billed by usage on your
   Railway plan; the project's usage page shows what it costs.
2. **Link it to the site.** Open the site's service, then **Variables**, and add a variable named
   `DATABASE_URL` whose value is `${{Postgres.DATABASE_URL}}`. If the database service has another
   name, use that name in place of `Postgres`. This is Railway's private address for the database,
   which only services in the project can reach.
3. **Set the port.** Add `PORT` with the value `8080`. Then, under **Settings**, **Networking**, make sure
   the public domain points at port `8080`.
4. **Deploy.** When a branch is merged into `main`, Railway builds from `Dockerfile` (it reads
   `railway.json`). Under **Deployments**, the log should end with
   `Serving /tmp/altiora-site on http://0.0.0.0:8080, answers kept in the database (admin area at /account/admin/)`.
   If it says `no database, so forms are closed`, step 2 is missing: the site still works, the forms and
   accounts stay closed. If the next line says `Nobody can use the admin area`, see "If nobody can get into the
   admin area".
5. **Check it.** Open the site, then `/healthz` (it should say `ok`), then `/account/`, sign in and open the
   admin area. Addresses such as `/content/site.json` and `/src/home.html` should show the "page not found" page.
6. **The first admin.** Make it from your own computer (step 7) before anyone needs the admin area:
   `DATABASE_URL='<the public address>' python3 tools/members.py create <id> --role admin --name "Your name"`,
   open the setup link it prints, choose a password, sign in and turn on two-step sign-in. Everyone else is added
   in the admin area.
7. **From your own computer.** `tools/members.py` and `tools/forms.py` work on the same database. In the
   database service's **Variables**, copy `DATABASE_PUBLIC_URL` (this one reaches the database over
   the internet: treat it like a password), install the package once with
   `python3 -m pip install -r requirements.txt`, then for example:
   `DATABASE_URL='<the public address>' python3 tools/members.py accounts`. Run them from a copy of the
   repository at the same commit as the live site: a newer copy brings the database up to its own version.
8. **Backups.** Open the database service's **Backups** tab and check that the daily, weekly and monthly
   schedules are on (Railway turns them on by itself only for some plans). Backups are also restored from that
   tab. As well as them, or without them, make a copy by hand (see "Copying the database by hand" below), at
   least before every deploy that changes the database and once a month.

`ADMIN_TOKEN` is no longer used now that the admin area is on; if it is still in the site's variables, remove it.

### Copying the database by hand

The copy holds member accounts and profiles, some of them of people under 18. Keep it encrypted, never put it
in this repository or a chat, keep only the last few, and delete older ones.

1. Install the PostgreSQL client tools, the same major version as the Railway database or newer
   (`pg_dump --version`; the database's version is on its Railway page).
2. Copy `DATABASE_PUBLIC_URL` from the database service's **Variables** (step 7).
3. Make the copy:
   `pg_dump --format=custom --no-owner --file altiora-$(date +%F).dump '<the public address>'`
4. Check it: `pg_restore --list altiora-YYYY-MM-DD.dump` lists every `altiora_` table.
5. To restore, make a new, empty database (a new Railway PostgreSQL service), then
   `pg_restore --no-owner --dbname '<the new database's public address>' altiora-YYYY-MM-DD.dump`,
   and point the site's `DATABASE_URL` at the new database. Restoring into a new database leaves the
   old one untouched until you are sure. Try a restore once, before you need it.

**Last tested restore:** none recorded yet. After each test, replace this line with the date, the date of the copy
or backup you restored, and what you checked (for example: 5 January 2027, the copy of 4 January, sign-in and the
Team page worked). No names and no database addresses: this file is public.

To stop the forms at any time, remove `DATABASE_URL` from the site's variables, or set a form's
`"enabled"` to `false`. The site keeps working either way, but member accounts and the admin area need the
database, so they stop too.

## Writing for the site

- Plain words. Short sentences. Say what something costs and who can apply.
- No statistics, partnerships, quotes or team statements unless they are real and sourced.
- No photos or video of a person without their recorded consent.
- When you are not sure, leave it out and add it to `content/help/_gaps.json` or a record's
  `editor_notes`.

## Member accounts and member listings

How member accounts, member listings, the admin area and their safeguards work, and the command-line tool
(`tools/members.py`), are in `docs/BACKEND.md`.
