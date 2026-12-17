# Editing Altiora

This guide is for anyone who keeps the site up to date. You need Python 3 (nothing to install) and a
copy of this repository. Every change follows the same three steps:

1. Edit a file in `content/` (or `src/` for the home page).
2. Run `python3 build.py`. It stops and lists every problem if a record is incomplete.
3. Open the pages in a browser and check them, then commit. Deploying is a separate decision.

To see your work before it is public, run `python3 build.py --preview --out /tmp/altiora` and open
`/tmp/altiora/index.html` through a local server (`python3 -m http.server -d /tmp/altiora 8000`, then
http://localhost:8000). A preview build also shows records waiting for review, with a yellow
"Waiting for review" bar. Never deploy a preview build.

## What lives where

| Path | What it is |
|---|---|
| `src/shell.html`, `src/parts/`, `src/data/` | The home page, the three sector pages and the four programme pages. Change text here; keep the design as it is. |
| `src/data/scholars.json` | The scholars: name, interests and the programme each belongs to. |
| `content/site.json` | Organisation details: contact email, social accounts, the review switch. Empty means hidden. |
| `content/modules.json` | Every page and tool, and whether it is switched on. |
| `content/opportunities/` | One file per opportunity listing. |
| `content/help/` | One file per local help service or official directory. `_gaps.json` lists what is still missing. |
| `content/members/` | Approved member profiles and pictures, written by the review page. Do not edit by hand. |
| `content/forms/` | Form definitions (the member profile form and two switched-off examples). |
| `content/learn/`, `content/planner/`, `content/apps/` | Switched-off modules. Each has a `_README.md` with the steps to publish. |
| `content/legacy-routes.json` | Old addresses and the page that now covers each. |
| `altiora/` | The page generator and the forms server. Code, not content. |
| `tools/` | Editor tools: `approve.py`, `check.py`, `forms.py`. |
| `static/` | The scripts and styles the inner pages use. |
| `tests/` | Automated tests: `python3 -m unittest discover -s tests`. |

## Listings: opportunities and local help

Every listing starts as `"status": "review"` and is not on the public site until a person checks it.

**To publish a listing**

1. Open the record's `source_url` yourself. Check that the provider's page still says what the record
   says: who can apply, the deadline and its time zone, and every cost.
2. Fix the record if anything changed.
3. Run `python3 tools/approve.py opportunities/<id> --by "Your name"`. It shows the record, refuses if
   anything is missing, and asks you to type yes. It writes today's date and your name into
   `checks` (your name is never shown on the site) and sets the next check for 90 days later if none
   is set.
4. Run `python3 build.py` and look at the listing page.

`python3 tools/approve.py --waiting` lists everything that waits for review. `--all opportunities`
goes through a whole collection one record at a time. `--unpublish` puts a record back to review and
`--archive` takes it off the site for good while keeping the file.

**Help records marked `"sensitive": true`** (emergency numbers, crisis lines, protection hotlines): call
or open the route yourself before you publish. A wrong number can hurt someone.

**Rules for every record**

- Only facts the provider's own page states. Put the exact words in `evidence` with the address.
- Unknown is an answer. If a cost or date is not stated, set its status to `unknown`; the site says
  "not stated" rather than guessing. Never write "free" unless the page says so.
- Deadlines need the provider's time zone (`tz`, for example `Europe/London`). Without it the site shows
  the date as unconfirmed.
- `editor_notes` is for editors only and is never copied to the site.
- Where someone lives is not their nationality. Keep `residence` and `nationality` separate.

**Adding a listing:** copy an existing file in the same folder, rename it to the new id (lower-case words
joined by hyphens), change every field, set `"status": "review"`, and run `python3 build.py`.

## The weekly check

`python3 tools/check.py` changes nothing. It lists:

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
navigation (`nav`) and the footer (`footer`), and `home_links` adds a small link on the home page
(for example `"card:health"` under the Health card). No code change is needed.

Switched off on 17 December 2026, at the project lead's request:

| Module | Why it is off | To switch on |
|---|---|---|
| Learn for free | The four guides need a check by the Knowledge programme. | `content/learn/_README.md` |
| Start a local project | The templates need a check, and an adult must review the permission questions. | `content/planner/_README.md` |
| Apps | No apps exist yet. Apps appear on their own programme page, not a separate apps page. | `content/apps/_README.md` |

To try a switched-off module without changing the file:
`ALTIORA_ENABLE=learn,planner python3 build.py --preview --out /tmp/altiora`.

## Organisation details

`content/site.json` holds the contact email, social accounts and similar details. Leave a value empty
until it is real and checked. Empty values are not shown to visitors, and `tools/check.py` lists them.
Never fill a slot with a guess, a placeholder address or an account you have not opened yourself.

## Member profiles and the onboarding link

Each scholar can fill in their own name, statement, short bio and picture through a private link. The
picture editor lets them crop, zoom and move the picture and shows the round result. Pictures are
resized in their browser, then checked again on the server and stripped of camera data (location,
device) before anything is saved.

This needs the forms server (below). On Railway, everything the onboarding keeps (links, answers
waiting for review, decisions, approved profiles and their pictures) is in the Railway PostgreSQL
database, so a redeploy or a restart loses nothing.

1. Make a private link for a scholar: on the review page (`/admin/`, section Links), or with
   `python3 tools/forms.py invite --member <id>` (the id is in `src/data/scholars.json`). The link works
   for 14 days, for that one person, and a new link switches off the old one. It is shown once and
   never stored; only a fingerprint of it is kept.
2. Send the link privately. Never post it in a group.
3. When they send the form, it waits on the review page. Look at the picture and the text, then press
   Approve and publish. The site is rebuilt at once with the new profile; there is nothing to commit.
   If they send again before you review, the newer answers replace the waiting ones.

On a laptop without a database (`--data`), approved profiles are written to `content/members/`
instead; commit that folder and the rebuilt pages.

Other commands:

- `python3 tools/forms.py list` lists links (by a short reference, never the link itself).
- `python3 tools/forms.py revoke <ref>` or `revoke --member <id>` switches links off at once.
- `python3 tools/forms.py withdraw --member <id>` takes a profile and picture off the site, for
  example when a member asks. On Railway, restart the site service afterwards (the site is rebuilt on
  every start); on a laptop, rebuild.
- `python3 tools/forms.py purge` deletes stored answers older than each form's `retention_days`. The
  server also does this once a day by itself.

These commands work on the folder given with `--data`. To use them on the Railway database from your
own computer, see "Running it on Railway", step 9.

**Young members:** the profile form collects no email, phone, school or social handles, and the team
page shows no contact details for anyone. The consent line on the form asks members under 18 to check
with a parent or guardian first. The wording is a decision for the project lead.

**Review before publish** is on (`"review_before_publish": true` in `content/site.json` and in each
form). With it off, an answer would go straight to the site on the next build. Leave it on unless the
project lead decides otherwise.

## Other forms: opinions, feedback, public suggestions

The same system runs any form described by a file in `content/forms/`. Two examples are included and
switched off:

- `feedback.json`, mode **link**: one shared link for a group, such as a class or a workshop. Answers go
  to the team and are never published.
- `suggest-listing.json`, mode **public**: anyone can send a suggestion. Public forms automatically get
  stricter limits: at most 20 answers an hour from one connection (this one uses 5), a hidden trap box
  for automated senders, a minimum time to fill, no picture uploads, and a required retention period.

The three modes:

| Mode | Who can open it | Use it for |
|---|---|---|
| `invite` | One person, with their own private link | Member profiles |
| `link` | Anyone with one shared link, until it expires | A class, a workshop, an event |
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
the forms and the review page.

On a laptop, for testing, it keeps answers in a folder:

```
ADMIN_TOKEN='<at least 24 random characters>' python3 -m altiora.server --site . --data ~/altiora-data
```

- `--data` is where answers and pictures wait for review. It must be **outside** the site folder and is
  never committed.
- `ADMIN_TOKEN` is the review page password. Generate it (`python3 -c "import secrets;print(secrets.token_urlsafe(32))"`),
  keep it in a password manager, and never commit it.
- `--preview` opens forms whose status is `review`, for testing.
- With `--database-url` (or `DATABASE_URL` set) it uses a PostgreSQL database instead of the folder.
  That needs one package: `python3 -m pip install -r requirements.txt`.

## Running it on Railway

`Dockerfile` and `railway.json` tell Railway how to run the site: it installs the one package, starts
`python3 -m altiora.server --railway`, builds the site with the approved profiles from the database,
and serves it. `--railway` listens on Railway's `PORT`, reads `DATABASE_URL` and `ADMIN_TOKEN` from the
service's variables, keeps nothing on the service's own disk (Railway wipes it on every deploy), and
reads the visitor's address only from Railway's proxy. Railway checks `/healthz` before it switches
visitors to a new deploy, so a deploy that fails to start leaves the old one running.

Nothing secret is ever committed: the database address and the review password live only in
Railway's variables.

What to set up, once, in the Railway project that runs the site:

1. **Add the database.** In the project, press **+ Create** (or **New**), choose **Database**, then
   **PostgreSQL**. Railway adds a service, usually called `Postgres`. It is billed by usage on your
   Railway plan; the project's usage page shows what it costs.
2. **Link it to the site.** Open the site's service, then **Variables**, and add a variable named
   `DATABASE_URL` whose value is `${{Postgres.DATABASE_URL}}`. If the database service has another
   name, use that name in place of `Postgres`. This is Railway's private address for the database,
   which only services in the project can reach.
3. **Set the review password.** In the same **Variables**, add `ADMIN_TOKEN` with a value made by
   `python3 -c "import secrets;print(secrets.token_urlsafe(32))"`. Keep a copy in a password manager.
4. **Set the port.** Add `PORT` with the value `8080`. Then, under **Settings**, **Networking**, make sure
   the public domain points at port `8080`.
5. **Deploy.** When this branch is merged into `main`, Railway builds from `Dockerfile` (it reads
   `railway.json`). Under **Deployments**, the log should end with
   `Serving /tmp/altiora-site on http://0.0.0.0:8080, answers kept in the database (review on at /admin/)`.
   If it says `no database, so forms are closed`, step 2 is missing: the site still works, the forms
   stay closed.
6. **Check it.** Open the site, then `/healthz` (it should say `ok`), then `/admin/` and sign in with
   the review password. Addresses such as `/content/site.json` and `/src/shell.html` should now show the
   "page not found" page.
7. **Open the profile form** when you are ready: in `content/forms/member-profile.json`, set
   `"status": "published"`, commit, and let Railway deploy.
8. **Make the first link** on the review page, section Links, and send it privately.
9. **From your own computer (optional).** `tools/forms.py` can work on the same database. In the
   database service's **Variables**, copy `DATABASE_PUBLIC_URL` (this one reaches the database over
   the internet: treat it like a password), install the package once with
   `python3 -m pip install -r requirements.txt`, then for example:
   `DATABASE_URL='<the public address>' python3 tools/forms.py list`.
10. **Backups.** Look at the backup options Railway shows on the database service. Without them, a copy
    can be made with `pg_dump` and the public address from step 9.

To stop the forms at any time, remove `DATABASE_URL` from the site's variables, or set a form's
`"enabled"` to `false`. The site keeps working either way.

## Writing for the site

- Plain words. Short sentences. Say what something costs and who can apply.
- No statistics, partnerships, quotes or team statements unless they are real and sourced.
- No photos or video of a person without their recorded consent.
- When you are not sure, leave it out and add it to `content/help/_gaps.json` or a record's
  `editor_notes`.
