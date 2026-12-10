# Maintainability

What makes the next change harder than it has to be.

## duplicated-logic: One rule lives in one place

- **Severity:** minor
- **Look for:** copied blocks or the same rule written twice, so that a fix must be made in both.
- **Not a finding:** similar code that changes for different reasons.

## too-many-responsibilities: A unit has one reason to change

- **Severity:** minor
- **Look for:** a function, class or module that mixes input handling, business rules and
  storage, or that the change makes noticeably longer and harder to follow.

## layer-bypass: Code goes through the layer that owns the concern

- **Severity:** minor
- **Look for:** presentation code reaching storage, business rules in a transport layer, or a
  module using the internals of another instead of its interface.

## misleading-comment: Comments agree with the code

- **Severity:** minor
- **Look for:** a comment or documentation that the change makes wrong, or that says what the code
  does line by line instead of why.

## magic-value: Unexplained literals get a name

- **Severity:** nit
- **Look for:** numbers and strings with a meaning that is not obvious, repeated or tied to
  another system.
- **Not a finding:** 0, 1, empty strings and values that are clear where they stand.
