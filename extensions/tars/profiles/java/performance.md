# Java performance

Costs in the language and standard library.

## string-concat-in-loop: Strings are not built by repeated concatenation in a loop

- **Severity:** minor
- **Look for:** `+` or `+=` on a `String` inside a loop over many items, where `StringBuilder` or
  `String.join` fits.

## regex-in-hot-path: Regular expressions are compiled once

- **Severity:** minor
- **Look for:** `Pattern.compile`, `String.matches`, `replaceAll` or `split` with a regular
  expression inside a loop or a method called per request.
- **Not a finding:** `split` on a single literal character.

## log-argument-cost: Log messages use placeholders

- **Severity:** nit
- **Look for:** log calls that concatenate strings or call expensive methods in their arguments
  for a level that is usually off.
