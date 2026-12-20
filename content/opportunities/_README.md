# Opportunity listing files

These files are the starting copy of the opportunity listings. Since the admin area was switched on (20 December
2026), an admin brings them into the site's database once (admin area, Listing files, or
`python3 tools/members.py import-files`). Bringing them in again changes nothing.

After that, the database copy of each listing is the one that counts: the site shows it, and a change to a file here
with the same id no longer reaches the site. Edit, verify and publish opportunities on Your account, Listings
(`/account/listings/`). See `EDITING.md`, "Listings: opportunities and local help".
