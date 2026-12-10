---
name: tars-status
description: Reports what TARS knows about this project. Use for /tars. For now it reports the installed TARS version.
---

Run `node ../../scripts/version.mjs` (the path is relative to this skill's folder). It prints
JSON with `name` and `version`.

Reply with exactly one line: `TARS <version>`.

If the script fails, reply `TARS: version script failed: <first line of its error>`.
