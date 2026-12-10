# General

Rules that hold in any codebase. A finding that no rule in any layer backs cites `baseline/general`
and stands on the reviewer's judgement alone.

## debug-leftovers: Debug output and temporary switches do not reach the main branch

- **Severity:** minor
- **Look for:** print or log statements added to trace a bug, forced flags, hard-coded test
  values, focused or skipped tests left in.
- **Not a finding:** logging that follows the project's logging conventions.

## commented-out-code: Removed code is deleted, not commented out

- **Severity:** minor
- **Look for:** blocks of code turned into comments in the change.
- **Not a finding:** a comment that shows example usage or explains an alternative that was rejected.

## dead-code: The change leaves no code that nothing reaches

- **Severity:** minor
- **Look for:** functions, parameters, branches or files that the change makes unused, or that are
  added without a caller.
- **Not a finding:** public API of a library, or code reached only through reflection or
  configuration that the diff shows.

## unrelated-changes: A change does one thing

- **Severity:** minor
- **Look for:** reformatting, renames or refactors of code the change has no reason to touch,
  mixed with the real change so that the review is harder.
- **Not a finding:** mechanical changes that the real change requires, such as updated imports.

## todo-without-ticket: A TODO names a ticket or an owner

- **Severity:** nit
- **Look for:** new TODO or FIXME comments with no ticket key and no name.

## misleading-name: Names say what the thing is or does

- **Severity:** minor
- **Look for:** a name that says something the code does not do, a boolean named for the opposite
  of its value, a function named as a query that changes state.
- **Not a finding:** a short name with a small scope, such as a loop index.
