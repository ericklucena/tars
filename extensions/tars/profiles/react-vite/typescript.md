# TypeScript

Rules for `.ts` and `.tsx` files. They do not apply to JavaScript files or projects.

## unchecked-cast: Data from outside the app is validated, not cast

- **Severity:** major
- **Look for:** an `as` cast, or a generic argument, that gives a type to an API response,
  `JSON.parse` result, stored value, message or URL parameter that nothing checked. Refines
  `baseline/security#unvalidated-input`.
- **Not a finding:** a cast after a validation or a type guard, or a cast in a test.

## strictness-lowered: A change keeps the compiler checks on

- **Severity:** major
- **Look for:** `strict` or a related option turned off or relaxed in `tsconfig.json`, or files
  added to `exclude` so that they are not checked, with no reason in the change.

## no-any: New code does not use `any`

- **Severity:** minor
- **Look for:** an explicit `any`, or an implied one, such as an untyped parameter or a callback
  from an untyped library, in code the change adds. `unknown` with narrowing is the alternative.
- **Not a finding:** `any` in a type definition for an untyped library, with a comment.

## non-null-assertion: The `!` operator is used only where the value is proved to exist

- **Severity:** minor
- **Look for:** `value!` on a result that can be empty, such as `find`, `querySelector` or a map
  lookup, with no check just before it. Refines `baseline/correctness#missing-empty-case`.
- **Not a finding:** an assertion right after the code checked the value, or one in a test.

## suppressed-type-error: A suppressed type error says why

- **Severity:** minor
- **Look for:** `@ts-ignore`, or `@ts-expect-error` with no reason on the same line.
