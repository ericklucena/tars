# Testing

CI tests the deterministic parts on every commit. Model behaviour is tested separately by the
evaluation suite. CI runs on Linux only; there are no macOS runners.

## On every commit (GitLab CI, Linux, Node 24)

| Layer | What it checks | Where |
|---|---|---|
| Static | Type check, lint, ShellCheck, JSON schema and manifest validity, skill and command front matter, cross-references (every skill a command names exists, names are unique), docs links | `npm run check` |
| Unit | Config merge and validation (C3), stack detection on fixture folders (C1), guideline layer order (C2), ticket key extraction (T1), target resolution on temporary git repos (C6) | `node:test`, next to the code |
| Renderer snapshots | A fixed review JSON rendered to chat, Markdown, HTML and GitLab payloads must match the saved expected output (R6) | test vectors, see below |
| GitLab adapter | A fake `glab` first on `PATH` records calls and returns canned responses: confirmation (V3), payloads, no duplicate re-posting (R8) | no real GitLab |
| Bundle smoke | Each built script runs on Node 24 against the fixture projects | |
| macOS shell | Shell scripts run in the `bash:3.2` image | |

## Test vectors

Review JSON files used by the renderer and validator tests are test vectors. A vector is never
edited to make a test pass: if the vector is wrong, fix it in its own change and say why.

## Before each release (manual)

1. **macOS check** on the author's Mac: shell wrappers and the `git` and `glab` paths. Covers BSD
   `sed`, `date` and similar, which the `bash:3.2` image does not.
2. **Evaluation suite:** fixture repositories with seeded defects in every category, for Java and
   React. Records recall, false positives and stability across repeated runs against the N1
   targets. Kept out of per-commit CI because it costs model usage and varies between runs.
   Results are stored to compare versions.
3. **GitLab end-to-end:** post a review and a description to a sandbox project on the self-hosted
   GitLab, re-run, and confirm comments are updated, not duplicated.
