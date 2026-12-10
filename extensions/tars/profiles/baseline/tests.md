# Tests

Whether the change is protected against coming back broken.

## untested-change: New behavior and fixed bugs come with a test

- **Severity:** major
- **Look for:** a changed or added behavior, branch or error path with no test in the change, and a
  bug fix with no test that fails without the fix.
- **Not a finding:** changes that no test can reach, such as documentation, or a project that has
  no tests for that area and says so.

## test-removed: A removed or weakened test is explained

- **Severity:** major
- **Look for:** deleted tests, loosened assertions, widened tolerances or newly skipped tests with
  no reason in the change.

## flaky-test: Tests do not depend on time, order, chance or the network

- **Severity:** major
- **Look for:** sleeps, the real clock, random values with no seed, shared files or databases,
  a dependence on test order, calls to real external services.

## no-assertion: A test checks a result

- **Severity:** minor
- **Look for:** tests that only run code, assert something always true, or catch every error.

## testing-the-mock: A test checks the code, not its own mocks

- **Severity:** minor
- **Look for:** tests where the mocked parts return the expected answer and the code under test
  adds nothing, or that verify every internal call instead of an outcome.
