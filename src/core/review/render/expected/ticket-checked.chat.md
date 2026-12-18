**Do not merge.** A removed endpoint breaks callers, and one handler trusts its input.
deep review of range `v1.0..v1.1` · 6 files, +9428 -412 · blocker 1 · major 1 · nit 1

- **blocker** F1 `src/api/old.ts:1-30` (old) Deleted endpoint is still called
- **major** F2 `src/api/handlers.ts:12` Handler reads the id without checking it
- **nit** F3 `src/api/handlers.ts` File name does not match its content

Not reviewed: 4 files (ignored 1, binary 1, too-large 1, not-reached 1).
Verification dropped 3 findings.
Ticket ABC-123: 3 mismatches against 4 criteria, listed in the full review.
Warning: guidelines.extra: not found: docs/old.md
Full review: `.tars/reviews/2026-12-10T14-30-05-x.md`
