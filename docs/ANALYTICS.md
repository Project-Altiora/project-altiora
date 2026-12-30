# Site statistics (the analytics module)

Built on 19 December 2026 and switched off. With it off, no page loads the statistics script, the server records
nothing, and the privacy page says that Altiora runs no statistics of its own. Everything is first-party: the script
(`static/stats.js`) sends counts only to this site's own server (`POST /api/stats`), which keeps them in the site's
own PostgreSQL database. No outside tool, script, pixel or request is involved.

## Switching it on

1. The project lead approves the privacy wording in `content/analytics-privacy.json` (it is a draft, `status`
   `review`). The file holds the privacy page section and the sentences elsewhere on the site that stop being true
   while statistics run (Find local help says choices are "not sent to us"); each is replaced while statistics are
   on. Set `status` to `published` and fill `approved_by` and `approved_on`.
2. In `content/modules.json`, set the `analytics` module's `enabled` to true and `status` to `published`.
3. Deploy. The site needs the database (`DATABASE_URL`); without it nothing is counted.

The build stops if the module is switched on before the wording is approved, and it refuses any build in which a
page loads the statistics script while the privacy page says Altiora runs no statistics of its own, or in which a replaced
sentence is still on a page (`altiora/site.py`, `statistics_honesty`). The server counts only when the build it
serves says statistics are on (`.altiora-build.json`, `analytics`).

To try it without switching it on: `ALTIORA_ENABLE=analytics` when building or starting the server. That build
shows the draft wording on the privacy page, so never deploy it.

## What is counted

| Kind | Details kept |
|---|---|
| Page views | the page's path, the referring site's name, phone / tablet / desktop (from the window width). A page reached without a load (`docs/PASSAGE.md`) counts once like any other, with no referrer |
| Home page views | which of the film's stages Health, Knowledge and Opportunity were reached (What we do, Team and Start here are pages of their own and count as page views) |
| Searches | page, how many results, whether nothing came back; in Find opportunities also which filters were used, the kinds and cost boxes ticked, the "where I live" country and online / near |
| Listings | opened from a list; apply links followed |
| Find local help | country and kind of help chosen from the lists; services opened (web or phone), by country |
| Start here | which path was picked (/start/) |
| Forms, step by step | opened, started, sent, refused and why, approved: the profile link form, setup link, sign-in, profile edits, pictures, listings added and verified, and suggest-a-listing and feedback when they are switched on |
| Members | profile cards seen (half the card on screen for a second), Show email presses, links followed, by member |
| Errors | browser script errors (message, with addresses, emails, numbers and quoted text removed, and file:line:column); server answers 400 and above by route |
| Speed | time to first byte, first paint, largest paint, load, slowest interaction, layout shift, by page and device, in steps; only for the page a visit began with, since the others are not loaded |

## What is never kept

- No cookies, browser storage or fingerprinting: the script reads and writes none, and the server sets no cookie.
- No IP address, no user agent, no account: the event table has only `day, hour, kind, page, device, ref, dims,
  value` (UTC, to the hour). The visitor's address is used only in memory for the rate limit; the user agent only
  to drop bots; a session cookie only to leave out a member's own visits and editors' visits (below).
- No query string or fragment: only paths that the build wrote are accepted, so a setup link's key cannot be kept.
- No free text: every detail is checked against a fixed list (`altiora/stats.py`, `CLIENT` and `SERVER`); anything
  else drops the event. Search words and form answers are never sent.
- On `/account/` pages and the review page, only a page count.
- Bots and automated browsers are not counted (`BOT_RE`; `navigator.webdriver`).
- A browser that sends Global Privacy Control sends nothing, and the server drops anything with `Sec-GPC: 1`.
- Health apps send nothing. There is no kind for any app; an "app opened" count would need the lead's approval
  and a new kind.

A member's own visits never count toward their numbers, and editors' and admins' visits are not counted at all.

## How long

Raw events are kept 14 days, then deleted; only daily totals stay. Every night (and at start-up) the server
rolls each finished day into `altiora_stats_daily` and deletes raw days older than 14 days that are rolled up.
Why 14 days: long enough to look into a spike or an error someone reports a week later and to re-run the roll-up
if it ever goes wrong; short enough that hour-level rows do not pile up. Why not daily totals only from the start:
the roll-up is the one place that has to be right, and two weeks of raw rows let it be checked.

## If the database or statistics are down

Counting runs on a background thread with a bounded queue. Pages, forms and the API never wait for it; a failed
save is dropped and logged once a minute. `/api/stats` always answers 204.

## Where to look

- Editors: the admin area (`/account/admin/`), section Site statistics, with a CSV of daily totals (it was on the retired review page until 20 December 2026).
- Members: their account page, section Your numbers.
- Tests: `tests/test_stats.py` (each rule above, and a real Chromium run).
