# Notes for coding agents

Read `README.md` and `EDITING.md` first. These rules hold for every change:

- Edit `src/`, `content/`, `altiora/`, `static/` or `tools/`, never the built files. Run `python3 build.py` and commit the output with the source change.
- The home page (`src/home.html`, the V4 design from 18 December 2026) and the programmes page (`src/shell.html`) keep their design and structure unless the project lead asks. Fixes and performance work only.
- The repository is public, so nothing secret goes in it: no tokens, no database addresses, no answers from forms, no `.env`. Secrets live only in the host's variables.
- Never invent listings, statistics, quotes, partnerships, social handles or team statements. Synthetic data belongs only in `tests/`.
- New records start as `"status": "review"`. Only a person publishes, with `tools/approve.py`.
- The build and the forms server stay standard-library Python; only the database store uses `psycopg` (`requirements.txt`). The site needs no build step other than `build.py` and no external requests at run time.
- Run `python3 -m unittest discover -s tests` and `python3 tools/check.py` before you hand work over, and say which checks you could not run. Set `ALTIORA_TEST_DATABASE_URL` to a throwaway PostgreSQL database to run the server tests against the database store too.
