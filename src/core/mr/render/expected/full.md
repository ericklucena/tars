## Summary

Users could not sign in from the web client. This adds the login form and the lookup behind it, so a session starts from the first screen.

## Ticket

[ABC-123](https://jira.example.test/browse/ABC-123)

Also named: ABC-124, ABC-130

## Changes

**User lookup**
- `UserRepo` finds a user by name with a prepared statement.
- `UserService` returns a session for a valid password.

**Tests**
- `UserServiceTest` covers a valid login, a wrong password and an unknown user.

## Reviewer guide

Start with:
- `src/main/java/app/UserService.java`: the login flow, top to bottom
- `src/main/java/app/UserRepo.java`: the query

What matters:
- Password comparison is constant time.
- An unknown user and a wrong password give the same reply.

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
