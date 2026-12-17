# Apps

There is no separate apps page. An app is listed on the programme page it belongs to, and on the
Start here page under its pillar. Nothing here shows until both of these are true:

1. `content/modules.json`: the `apps` module has `"enabled": true` and `"status": "published"`.
2. The app's own record has `"status": "published"`.

## Adding an app

1. Copy `_template.json` to `<id>.json` (lower-case letters, digits and hyphens).
2. Fill in every field. `programme` is the pillar and the programme page, for example
   `health/health-medical`. The app then appears on that page under "Apps from this programme".
3. `url` must start with `https://`; anything else is shown as plain text, not a link.
4. Say plainly what it costs (`cost`) and what it keeps about the person (`data_it_collects`).
5. Run `python3 build.py --preview` and check the programme page before you publish.

## The medicine app (planned, not built)

Recommended placement: Health, on the "Medical" programme page (`health/health-medical`), because
that page already explains what the Health scholars are working on, and a visitor who opens it is
the person the app is for. A link from the Health section of the home page can be added later
through `home_links` in `modules.json` without touching the home page code.

Before a medicine app is published, `medical_review` in its record must name a qualified reviewer and
a date. An app that gives medicine information to young people needs, at the least: a named
clinician who checked it, a line saying it does not replace a doctor or pharmacist, country-specific
emergency numbers, and no dosing advice for children that is not taken from the product label.
These are decisions for the project lead and the Health programme.
