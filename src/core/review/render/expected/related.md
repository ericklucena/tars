# Review of `feature/ABC-123-login`

**Do not merge.** A removed method is still called from the client.

| | |
|---|---|
| Target | branch `feature/ABC-123-login` against `origin/main` (`1111111..3333333`) |
| Changes | 3 files, +72 -7 |
| Level | standard |
| Findings | blocker 1 |
| Verification | 0 findings dropped |
| Created | 2026-12-10T14:30:05+01:00 · TARS 0.3.0 · schema 1.1 |

## Findings

### F1 · blocker · Removed lookup is still called

`src/main/java/app/UserRepo.java:42-44` (old) · correctness · confidence high · rule `baseline/correctness#contract-change`

`UserRepo.findByName` is deleted here, but the client still calls it, so the page fails to load.

```java
public User findByName(String name) {
```

**Related:**

- `src/main/java/app/UserController.java:18`

  ```java
  userRepo.findByName(request.name())
  ```

- `src/main/java/app/UserController.java`

  ```java
  class UserController
  ```

## Sources

Stacks: java, java-spring

- project: `AGENTS.md`
- stack: `tars:profiles/java/security.md`
- baseline: `tars:profiles/baseline/general.md`
