# Correctness

Defects that make the code do the wrong thing for some input or state.

## missing-empty-case: Empty, missing and single-item inputs are handled

- **Severity:** major
- **Look for:** code that assumes a collection has an item, a value is present, a string is not
  blank or a number is positive, with no check and no guarantee from the caller.
- **Not a finding:** an input that an earlier check or the type already rules out.

## swallowed-error: Errors are handled, reported or passed on, never dropped

- **Severity:** major
- **Look for:** empty error handlers, errors logged and then ignored where the caller needs to
  know, results of fallible calls that are never checked.
- **Not a finding:** a deliberate, commented fallback where failing would be worse.

## off-by-one: Loop bounds, ranges and pagination include the right ends

- **Severity:** major
- **Look for:** `<` against `<=`, zero-based against one-based counts, an exclusive end used as
  inclusive, a last page that is dropped or repeated.

## shared-state-race: Shared mutable state is guarded

- **Severity:** major
- **Look for:** state read and written from several threads, requests or tasks without a lock,
  atomic operation or immutable copy; check-then-act sequences on shared data.
- **Not a finding:** state that is confined to one thread or request.

## resource-leak: What is opened is closed on every path

- **Severity:** major
- **Look for:** files, connections, streams, locks, timers or subscriptions that stay open on an
  error path or after the owner is gone.

## time-and-locale: Time zones, clocks and locales are explicit

- **Severity:** major
- **Look for:** local time used for stored or compared instants, daylight saving ignored, the
  default locale or encoding used for data that leaves the process, durations computed from
  wall-clock time.

## partial-write: Changes that must go together succeed or fail together

- **Severity:** major
- **Look for:** several writes to a database, a queue or files with no transaction or recovery,
  so a failure in the middle leaves inconsistent data.
- **Not a finding:** steps that are idempotent and safe to retry.

## contract-change: A change to a public contract updates its callers

- **Severity:** major
- **Look for:** a changed signature, response shape, event format, error code or default whose
  other users in the repository, or documented consumers, are not updated or versioned.
