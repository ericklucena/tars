# Tests

How React components are tested, assuming Testing Library.

## query-by-role: Tests find elements the way users do

- **Severity:** minor
- **Look for:** queries by class name, tag or test id where a role, label or visible text would
  find the element.
- **Not a finding:** a test id for an element that has no role, label or text.

## implementation-details: Tests check what the user sees and does

- **Severity:** minor
- **Look for:** assertions on component state, hook return values, props of children or internal
  function calls, instead of the rendered result. Refines `baseline/tests#testing-the-mock`.
- **Not a finding:** a test of a custom hook on its own.

## act-warnings: Async updates are awaited and warnings are fixed

- **Severity:** minor
- **Look for:** `act` warnings in the test output, assertions right after an async update with no
  `findBy`, `waitFor` or awaited `userEvent`, and `act` wrapped around everything to hide the
  warning.

## no-snapshot-only: Snapshots do not replace assertions

- **Severity:** minor
- **Look for:** a large snapshot as the only check of a component, where a few assertions about
  its behavior would say what must hold.
- **Not a finding:** a small snapshot of a stable output, such as generated markup.
