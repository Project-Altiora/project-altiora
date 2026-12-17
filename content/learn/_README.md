# Learn for free (switched off)

Printable one-page guides. The module is off (`content/modules.json`, id `learn`, `enabled: false`).

To publish:
1. A Knowledge programme member reads each guide below and fixes anything wrong.
2. In the guide's file set `"status": "published"` and `"checked_on": "YYYY-MM-DD"`, `"checked_by": "<name>"`.
3. In `content/modules.json` set the `learn` module to `"enabled": true, "status": "published"`.
4. Run `python3 build.py` and check `learn/` in a browser, including Print preview.

Each guide holds only general advice written for Altiora. Add no statistics or claims without a source in `sources`.
