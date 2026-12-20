# Notes for coding agents

Read `README.md` and `EDITING.md` first. These rules hold for every change:

- Edit `src/`, `content/`, `altiora/`, `static/` or `tools/`, never the built files. Run `python3 build.py` and commit the output with the source change.
- The home page (`src/home.html` and the journey in `src/journey/`, the V6 design from 19 December 2026) keeps its design and structure unless the project lead asks. Every other page uses the same design through `static/site.css` and `altiora/site.py` (`layout`); keep them in step with the home page, and build anything new from the tokens at the top of `static/site.css`.
- The programme pages come from `src/data/programmes.json`, which holds the official pillar proposals' own words. Do not add facts, numbers, partners or names to it.
- The repository is public, so nothing secret goes in it: no tokens, no database addresses, no answers from forms, no `.env`. Secrets live only in the host's variables.
- Never invent listings, statistics, quotes, partnerships, social handles or team statements. Synthetic data belongs only in `tests/`.
- New records start as `"status": "review"`. Only a person publishes, with `tools/approve.py`.
- The build and the forms server stay standard-library Python; only the database store uses `psycopg` (`requirements.txt`). The site needs no build step other than `build.py` and no external requests at run time.
  - The one exception (20 December 2026, the project lead's brief): the admin's Google import on the Input button (`altiora/tables.py`, `fetch_google`). Only an admin, only while the `input` module is on, and only Google's own export address for one Google Sheets or Docs file (`https://docs.google.com/.../export`). The server follows no redirect off Google (`docs.google.com` and `*.googleusercontent.com` only, https only), stops at 2 MB and 15 seconds, and keeps nothing. A private file gets a message to download it and upload it instead. No other outside request is allowed.
- Run `python3 -m unittest discover -s tests` and `python3 tools/check.py` before you hand work over, and say which checks you could not run. Set `ALTIORA_TEST_DATABASE_URL` to a throwaway PostgreSQL database to run the server tests against the database store too.
