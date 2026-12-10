# Spring web layer

Controllers and what they accept and return.

## request-validation: Request bodies and parameters are validated

- **Severity:** major
- **Look for:** `@RequestBody`, `@RequestParam` or `@PathVariable` values used with no `@Valid`,
  `@Validated` or constraint annotations, where a wrong value reaches the service or database.
  Refines `baseline/security#unvalidated-input`.
- **Not a finding:** a value that the service layer validates in the code shown.

## entity-in-api: Controllers use request and response types, not JPA entities

- **Severity:** major
- **Look for:** an `@Entity` class accepted or returned by a controller, which exposes columns,
  lazy associations and fields the caller must not set.

## error-responses: Errors reach clients in one consistent, safe shape

- **Severity:** minor
- **Look for:** exceptions that reach the client with stack traces or internal messages, and
  error handling written per controller where one `@ControllerAdvice` with `ProblemDetail` fits.
