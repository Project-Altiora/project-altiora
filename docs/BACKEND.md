# Member accounts, member listings and richer profiles (backend)

Built on 18-19 December 2026 for the project lead's plan. Merging this changes nothing a visitor sees: the
database gains new tables, the new addresses answer only to signed-in members, editors or the review password, and
the account pages stay switched off until the project lead switches them on (see "Pages").

Everything here needs the database (`DATABASE_URL`). Without it, these addresses answer "needs the database" and
the rest of the site works as before. The server still runs on Python's standard library alone; only the database
store uses `psycopg`.

## What it does

**Accounts.** Each account belongs to one card on the team list (`src/data/scholars.json`, or a card added at
review). The username is the card id, for example `ney`. Roles: member, editor, admin.

- **First sign-in:** a one-time setup link per member, made with `tools/members.py create <id>` (or
  `POST /api/admin/accounts`). The member opens it and chooses their own password. The link works once, for 7
  days; a newer link switches off the older one; only a fingerprint of it is stored. Send it privately, never in
  the group chat. A forgotten password: make a new link (`tools/members.py link <id>`). The server sends no email.
- **Passwords:** stored only as scrypt hashes with a salt of their own. At least 12 characters; the most guessed
  passwords and passwords containing the username are refused.
- **Guessing:** 5 wrong passwords for one account in 15 minutes lock it for 15 minutes; one connection gets 20
  tries an hour. Counts are kept in the database, so a restart does not reset them. Wrong username and wrong
  password get the same answer.
- **Sessions:** a random token in a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict), stored only as a
  fingerprint, for 30 days. Changing the password signs out every other session; suspending signs out all.
- **Forged requests:** every change must carry an Origin header from the site itself.
- **Two-step sign-in:** six-digit codes from an authenticator app. Optional for members, required for editors and
  admins (their tools refuse them until it is on, and they cannot switch it off). Each code works once.
- **Suspend:** `tools/members.py suspend <id>`. Takes effect at once.
- **Audit log:** every account event, sign-in, change, publish, hide and restore is in `altiora_events`, with who
  and when, never passwords, links or profile text.

**Profiles.** A signed-in member edits their own: name, statement, introduction, up to 8 activities, and contact.

- **Contact** is off until the member switches each item on: an email address (they must tick that it is their
  own), and up to 4 links to LinkedIn, GitHub, Instagram or a personal https website. Phone numbers, street
  addresses and short links are never allowed. The email is never written into any page: a visitor presses Show
  email and the server returns it, 30 an hour per connection.
- **Text** goes live at once unless a check flags it; a flagged edit waits for an editor and the live profile
  stays as it was. Refused outright: phone numbers or email addresses typed into the text. Flagged: what looks like
  a street address, a list of words (`altiora/safety.py`, `FLAG_WORDS`), and any personal website link.
- **Pictures** always wait for one editor tap, because no automatic check can judge a picture.
- **Consent:** the first time, the member must tick the same consent line as the profile form.
- **History:** every replaced profile is kept; an editor can restore any earlier version's words.

**Listings.** Opportunity listings live in the database (`altiora_listings`), in the same format and checked by the
same rules as the files (`records.validate_opportunity`): https source page, at least one exact quote, deadline time
zone, unknown costs shown as "not stated".

- A member who adds a listing can verify it themselves by ticking "I opened the provider's page today and it says
  this". That records today's date and their account, sets the next check at most 90 days ahead, and publishes it.
  No one else has to approve. A listing whose title or summary is flagged, or whose links are short links, waits
  for an editor instead.
- Without the tick it waits, and any member can open it and verify it.
- Only the member who added it, or an editor, can change it. Two edits at once cannot overwrite each other: the
  second is refused and asked to reload.
- **Daily check:** at start-up and once a day, published listings whose deadline passed or whose 90-day check is
  overdue go back to waiting, with a note saying why. Any member can verify them again.
- **Every version is kept;** an editor can hide, archive or restore any earlier version.
- A database listing that would break the build is left out of the build (and logged), so one bad record never
  takes the site down.

**AI import from the shared doc.** An AI session turns the doc into records, which are loaded with
`tools/members.py import-ai drafts.json` (or `POST /api/admin/listings/import-ai`). Each must say how it was read
(`checks.research_method`) and pass the same rules; it is saved as waiting, never published, with any human check
removed. A draft whose apply or source page matches an existing listing is marked as a possible copy. A member must
open the source page and verify it. The server needs no AI key.

**Existing listing files.** `tools/members.py import-files` copies `content/opportunities/` into the database once,
every field unchanged (a test compares each). After that, the database version is the one the site shows: edit
listings through the account pages, not the files.

**Reports.** Anyone can report a published profile or listing (10 an hour per connection). Reports go to the
editors' queue. Nothing is hidden automatically, so reports cannot be used to take someone's profile down.

**Editors** (signed in, two-step on) see the queue of reports, waiting profile edits and pictures, and waiting
listings; approve or reject waiting profile edits; hide a profile or one field (statement, bio, activities, links,
email, photo); hide, archive or restore listings.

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

Change 4 adds `altiora_notifications` and `altiora_contact_requests`, a date column `adult_confirmed_on` on
`altiora_accounts`, and lets a report be about a contact request. They stay empty while the inbox and contact requests
are off.

Before the first deploy with this change, take a backup of the Railway database (or check the latest scheduled one).

## Fixes from the 18 December audit

1. An answer already decided can no longer be approved again (a second open tab could put an old profile back).
2. Two new members with the same name approved at the same moment get two cards.
3. A link's use limit is checked and counted in one statement.
4. Approving a profile and marking its answer approved happen in one transaction.
5. The rebuild reads profiles and pictures from one snapshot.
6. Schema versions (above).

Tests: `tests/test_integrity.py` (14 of its 17 fail on the code before the fixes), `tests/test_members.py`,
`tests/test_safety.py`. Run with a throwaway database: `ALTIORA_TEST_DATABASE_URL=... python3 -m unittest
discover -s tests`.

## Pages

Built (behind the `accounts` module, switched off in `content/modules.json` until the project lead switches it on):

- **Choose your password** (`/account/setup/`, the address the setup link opens). The link's key is removed from
  the address bar as soon as the page reads it.
- **Your account** (`/account/`): sign in (with the code step when two-step sign-in is on), edit your profile
  (name, statement, introduction, activities, email with the "my own address" and "show" boxes, up to 4 links,
  the consent box the first time), send a new picture with the existing picture editor (an editor approves it),
  change your password, turn on two-step sign-in, sign out.
- **Listings** (`/account/listings/`): your listings, add or edit one (the same fields and rules as the files),
  publish it with the "I opened the provider's page today" box, and verify listings waiting for a member.
- **Editors' queue** (`/account/editor/`, editors with two-step sign-in only): open reports, waiting profile
  changes and pictures (approve or not), waiting listings (archive), and hiding a profile or one of its parts or
  restoring earlier words.
- **Team page:** activities and the links a member chose show on their card. With the module on, each card also
  gets Report and, where the member chose it, Show email (the address is fetched one at a time, never written into
  the page). Listing pages keep their existing "Report something out of date" link to the corrections page.
- **Review page** (`/admin/`): an Accounts section to make accounts with their setup link, make a new link,
  suspend or restore, change a role, and turn off two-step sign-in for someone who lost their phone.

To try them: `ALTIORA_ENABLE=accounts` when building or starting the server. To switch them on for everyone, set
the module's `enabled` to true and `status` to published.

Still to decide:

1. Wording the project lead decides: the team page and privacy page now say Altiora publishes no contact
   details for team members. That must change before contact details go live.

Drafts of that wording, and a plain list of what the first push changes in the live database, are in
PUSH-AND-WORDING.md beside the bundle.

## Inbox and contact requests

Two modules, both off (`content/modules.json`), both needing member accounts and the database. The build writes
`inbox` and `contact_requests` into `.altiora-build.json`; the server reads those flags, so with a module off its
addresses answer 404 and nothing is stored (tested).

**Inbox** (`inbox`, page `/account/inbox/`, script `static/account-more.js`). A member gets a note when an editor
publishes or declines their profile change or picture, when the daily check takes a listing of theirs off the site,
when someone reports their profile or listing (never who or why), and when a contact request is passed on. Editors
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
| `adults_only` | `true` | A member can switch requests on only after ticking "I am 18 or older". Turning requests off clears it. |
| `per_connection_hour` | 3 | Requests one connection can send in an hour (all attempts count). |
| `per_member_day` | 10 | Requests one member can receive in 24 hours. |
| `retention_days` | 90 | Requests older than this are deleted; declined ones after a day; a member's Delete removes the row at once. |
| `min_seconds` | 8 | Forms sent faster than this, or with the hidden box filled, get the usual thank-you and nothing is kept. |

A member's card shows "Ask to contact" only when the member switched it on, their account is active, they confirmed
their age (when required), and no editor hid `contact` on their profile. The visitor gives a name, a reply address and
a message of 10 to 1000 characters; phone numbers, email addresses and links in the name or message are refused. The
member sees the name and message in their inbox, and the reply address only when they press "Show their reply
address"; the member's own address is never shown to the visitor. A member can report a request (it goes to the
editors' queue) or delete it. The build only ever sees `contact_open: true`, never an address. Tests:
`tests/test_inbox.py` and, in a browser with axe in English and Arabic, `tests/test_inbox_browser.py`.
