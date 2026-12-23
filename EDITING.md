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
| `content/home.json` | The words on the home page, scene by scene, and the founder's letter. `*Asterisks*` mark italics. The letter also appears on About, and each pillar's question and text on What we do. |
| `content/team.json` | The Team page's headline and introduction. The people are in no file: they come from the approved profiles in the database, and an admin sets the order ("The team page", below). |
| `src/home.html`, `src/journey/`, `src/media/home/film/` | The home page and its scroll-led film through the hero, Health, Knowledge and Opportunity. `docs/JOURNEY.md` explains how it is directed. What we do, Team and Start here are their own pages. Keep the design as it is. |
| `src/data/programmes.json` | The four programmes: What we do (`/programmes/`) and one page each (`/programmes/financial-digital-literacy/` and so on). The mission, description and intended impact, and the core initiatives of Youth Innovation & Entrepreneurship, are the project's own text of 22 December 2026; the rest comes from the official pillar proposals. Change the words here and add no facts, numbers or partners. Old addresses (`/programmes/#health/health-medical`) still lead to the right page through `content/legacy-routes.json`. |
| `content/site.json` | Organisation details: contact email, social accounts, the review switch. Empty means hidden. |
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
from your own computer; "Running it on Railway", step 7). Pressing it again changes nothing. From then on the
database copy is the one that counts: the site shows it, and a change to a file in `content/opportunities/` with
the same id no longer reaches the site. A listing whose database copy is broken is left off the site rather than
falling back to the file.

**To publish an opportunity**

1. Sign in on Your account and open **Listings** (`/account/listings/`). **Needs you** lists the listings waiting to
   be verified, closing soonest first, with a Closing soon or Closed mark beside each deadline. Editors and admins see
   the same list, with the same tick, in the Editors' queue (`/account/editor/`), Listings waiting.
2. Open the provider's page yourself. Check that it still says what the listing says: who can apply, the deadline and
   its time zone, and every cost. Fix the listing if anything changed.
3. Tick "I opened this page today and it says what the listing says" and press **Verify and publish**. Today's date
   and your account are recorded (never shown on the site) and the next check is set at most 90 days ahead. The site
   is rebuilt at once.

**Archiving and bringing a listing back.** In the Editors' queue, **Archive** takes a waiting listing off the list and
the site; it asks first and names the listing, and nothing changes until you press the button with its name.
**Archived listings**, further down the queue, shows every archived listing with **Bring back to waiting**, and
**Earlier versions** shows every version kept, each with **Bring back version** and the number. Whatever you bring back
waits: a member opens the provider's page and verifies it before it goes live again. Only editors and admins with
two-step sign-in see archived listings and earlier versions.

To add one, paste the provider's page address into **Start a listing** on the same page and fill the five sections,
or import a table with the Input button in the admin area. The server checks every listing by the same rules as the
files (`altiora/records.py`) and hides a published one when its deadline passes or its 90-day check is overdue.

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

**Rules for every record**

- Only facts the provider's own page states. Put the exact words in `evidence` with the address.
- Unknown is an answer. If a cost or date is not stated, set its status to `unknown`; the site says
  "not stated" rather than guessing. Never write "free" unless the page says so.
- Deadlines need the provider's time zone (`tz`, for example `Europe/London`). Without it the site shows
  "Dates not announced", never a countdown.
- `editor_notes` is for editors only and is never copied to the site.
- Where someone lives is not their nationality. Keep `residence` and `nationality` separate.

**Adding a help record:** copy an existing file in the same folder, rename it to the new id (lower-case words joined
by hyphens), change every field, set `"status": "review"`, and run `python3 build.py`.

## The weekly check

`python3 tools/check.py` changes nothing. It reads the files only, so for opportunities it covers the files, not the
database copies; Needs you and the server's daily check cover those. It lists:

- **Must fix before the next deploy:** broken records, published listings whose deadline has passed,
  published records whose check is overdue. It exits with an error when this list is not empty.
- **To look at soon:** deadlines and checks due in the next 14 days (`--soon 21` for three weeks).
- **Waiting for an editor.**
- **Setup list:** empty slots such as the contact email, social accounts and the team video.

`python3 tools/check.py --links` also opens every address in the records once and lists any that fail
or now go somewhere else. Some official sites refuse automated readers; open those by hand.

`.github/workflows/content-check.yml` runs the same check every Monday once the repository is on
GitHub. It never deploys or changes anything.

## Switching pages and tools on and off

`content/modules.json` lists every page and tool. A module is visible when **both**
`"enabled": true` and `"status": "published"`. Each entry also says whether it appears in the top
navigation (`nav`) and the footer (`footer`), and `home_links` adds a button to a foundation on What we
do (for example `"sector:health"` puts Find local help beside Health). No code change is needed.

Switched off on 17 December 2026, at the project lead's request:

| Module | Why it is off | To switch on |
|---|---|---|
| Learn for free | The four guides need a check by the Knowledge programme. | `content/learn/_README.md` |
| Start a local project | The templates need a check, and an adult must review the permission questions. | `content/planner/_README.md` |
| Apps | No apps exist yet. Apps appear on their own programme page, not a separate apps page. | `content/apps/_README.md` |
| Site statistics (`analytics`) | Built on 19 December 2026; the privacy page wording waits for the project lead. | `docs/ANALYTICS.md` |
| Inbox (`inbox`) | Built on 19 December 2026; needs member accounts. Email delivery is not built. | `docs/BACKEND.md`, Inbox and contact requests |
| Ask to contact a member (`contact-requests`) | Built on 19 December 2026. A member of any age switches it on by ticking I consent; an editor reads every request first. Needs the inbox. | `docs/BACKEND.md`, Inbox and contact requests |
| Deadline countdowns (`deadlines`) | Built on 20 December 2026; waits for the project lead. | "Deadlines" below |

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

To try a switched-off module without changing the file:
`ALTIORA_ENABLE=learn,planner python3 build.py --preview --out /tmp/altiora`.

## Organisation details

`content/site.json` holds the contact email, social accounts and similar details. Leave a value empty
until it is real and checked. Empty values are not shown to visitors, and `tools/check.py` lists them.
Never fill a slot with a guess, a placeholder address or an account you have not opened yourself.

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
  build again. `tests/test_languages.py` fails while a public page has words without a translation.
- **Checked by a person.** The translations of 23 December 2026 were made with AI. Until somebody who speaks the language has
  read them, every page says so at the bottom. When they have, write their first name and the date in `reviewed_by` in that
  language's file and build: the note goes away. Start with the pages about health and help.
- **What stays in English:** the words of the privacy, terms and cookies pages (a note at the top says why), listings and
  services in their provider's words, members' profiles, and the signed-in pages. The project's name is never translated.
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
- **The contact address** (`contact.email` in `content/site.json`) is what people use to ask about their information.

## Members, accounts and the admin area

Editors and admins do their work in the admin area: sign in on Your account (`/account/`) with two-step sign-in on,
then press **Admin area** (`/account/admin/`). Every action needs an editor or admin account; adding members, accounts
and roles needs an admin.

**Adding a member.** In the admin area, Members, **Add a member**: their name to show and, if you know them, their
programmes. It makes their card, their account and a setup link in one step. The link is shown once and never stored:
send it to them privately (never in the group chat). It works once, for 7 days. With it they choose their own
password, sign in, and write their profile themselves: name, statement, introduction and picture. Their card stays off
the team page until they write their profile and tick the consent box. A picture always waits for an editor: it
appears in the Editors' queue (`/account/editor/`), with the picture editor to fix the crop before approving.

**The team page.** In the admin area, **Team page** sets who appears on the Team page and in the team scroll on the home
page, and in which order. Give each person a number (1 comes first) or press **Leave out**, then **Save the team page**.
The site updates at once. A new profile joins at the end. Until an order is saved, the founder comes first (the name
under the letter in `content/home.json`) and the others follow by their id. Two profiles with the same name count as one
person, so only the newest approved one is shown and the other waits under Not shown. If they are two people, press
**Show** on the other one and save.

Every member card lives in the database; there is no hardcoded team list (the file `src/data/scholars.json` was removed
on 21 December 2026, the names in `content/team.json` on 22 December 2026). For someone with a card but no account yet, use the Roster: make their account and send them
the setup link. An account whose card is missing still shows in the Roster under its id, and its member can sign in
and write their profile. **Members waiting from an import** (the Input button) are approved one by one,
which makes the card, the account and the link as Add a member does.

**Programmes** for any card are edited in the browser (Members, Roster, Programmes) and kept on the card. A profile
appears on a programme page only when its card lists that programme.

**A forgotten password or a lost phone:** in the Roster, make a new setup link, or turn off two-step sign-in for that
member (they turn it on again). An admin cannot suspend themselves, change their own role or turn off their own
two-step sign-in, so another admin does it, or you use the command line below.

**Young members:** the profile collects no phone, school or social handles unless the member switches a contact item
on, and the consent line asks members under 18 to check with a parent or guardian first. The wording is a decision for
the project lead.

**Taking a profile down.** In the Editors' queue an editor can hide a whole profile or one part of it (statement,
introduction, activities, links, email, picture) at once. When a member asks for their profile to be removed for good:
`DATABASE_URL='<the public address>' python3 tools/forms.py withdraw --member <id>`, then restart the site service on
Railway (the site is rebuilt on every start). `python3 tools/forms.py purge` deletes stored answers older than each
form's `retention_days`; the server also does this once a day by itself.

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
| The admin was suspended | `python3 tools/members.py restore <id>` | They sign in as before. |
| An account should be an admin | `python3 tools/members.py role <id> admin` | They sign in; two-step sign-in must be on. |

Each command needs `DATABASE_URL='<the public address>'` in front, as above. Run `accounts` again to check.

### Answers from the old shared link (history)

Until 20 December 2026, scholars filled in one form opened from a shared link posted in the group chat, and an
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
deploy, so a deploy that fails to start leaves the old one running.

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
8. **Backups.** Look at the backup options Railway shows on the database service. Without them, or as
   well as them, make a copy by hand (see "Copying the database by hand" below), at least before every
   deploy that changes the database and once a month.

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
