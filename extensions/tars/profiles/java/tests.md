# Java tests

How Java tests are written, assuming JUnit and Mockito.

## copied-test-cases: Tests that differ only in data are parameterized

- **Severity:** minor
- **Look for:** several test methods with the same body and different inputs and expected
  values, where a parameterized test would show the cases in one place.

## loose-mock-matching: Mocks check what matters

- **Severity:** minor
- **Look for:** `any()` for every argument, stubs that the test never uses, and `verify` calls
  with no arguments or no count where the call is the point. Refines
  `baseline/tests#testing-the-mock`.
