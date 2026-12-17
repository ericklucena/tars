## Summary

**Ticket:** [ABC-123](https://jira.example.test/browse/ABC-123) (also ABC-124, ABC-130)

Users could not sign in from the web client. This adds the login form and the lookup behind it, so a session starts from the first screen.

## Approach

Before, the web client had no sign-in screen, so a session could only start from the mobile app. Now the login form posts to `UserService`, which looks the user up by name and compares the password hash.

An unknown user and a wrong password take the same path and the same time, so the reply does not reveal which accounts exist. A separate "user not found" message was set aside for that reason.

```mermaid
sequenceDiagram
  actor p1 as Login form
  participant p2 as UserService
  participant p3 as UserRepo
  p1->>p2: name and password
  p2->>p3: find by name
  p3-->>p2: user or nothing
  p2-->>p1: session or the same refusal
```

<details>
<summary>Changes (2 areas)</summary>

**User lookup**
- `UserRepo` finds a user by name with a prepared statement.
- `UserService` returns a session for a valid password.

**Tests**
- `UserServiceTest` covers a valid login, a wrong password and an unknown user.

</details>

## Reviewer guide

Read in this order:
1. `src/main/java/app/UserService.java`: the login flow, top to bottom
2. `src/main/java/app/UserRepo.java`: the query

Can be skipped:
- `src/test/java/app/UserServiceTest.java`: covered under How it was tested

What matters:
- Password comparison is constant time.
- An unknown user and a wrong password give the same reply.

Questions for the reviewer:
- Should a locked account get the same reply as a wrong password?

## Known issues

- Failed logins are not rate-limited yet; ABC-130 tracks it.

## How it was tested

- Test file `src/test/java/app/UserServiceTest.java`: valid login, wrong password, unknown user
- Commit `aaaaaaa` ABC-123 add login tests: added the tests above

Not run against a real database; the repository is mocked.

## Risk and rollback

**Risk: medium.** It touches the sign-in path every user takes.

**Rollback:** Revert the merge; no data changes.

## Migrations and deployment

Set `LOGIN_SESSION_TTL` before the first deploy; it has no default.

## Screenshots

- [ ] The login form, empty
- [ ] The login form after a wrong password
