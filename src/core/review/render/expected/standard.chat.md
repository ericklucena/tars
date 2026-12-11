**Do not merge.** One SQL injection in the user lookup. The rest is minor.
standard review of branch `feature/ABC-123-login` against `origin/main` · 3 files, +72 -7 · blocker 1 · minor 2

- **blocker** F1 `src/main/java/app/UserRepo.java:42-44` User input concatenated into SQL
- **minor** F2 `src/main/java/app/UserService.java:31` Debug print left in
- **minor** F3 `src/main/java/app/UserService.java:50-58` Name says less than the method does

Verification dropped 1 finding.
Full review: `.tars/reviews/2026-12-10T14-30-05-x.md`
