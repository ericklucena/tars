# Security

Defects that let someone read, change or run what they should not.

## injection: Untrusted input never builds a query, command or path

- **Severity:** blocker
- **Look for:** request, file or message input concatenated or interpolated into SQL, a shell
  command, a template, a regular expression or a query in any other language.
- **Not a finding:** values bound as parameters, or checked against a fixed allow-list.

## secret-in-code: Secrets stay out of the repository

- **Severity:** blocker
- **Look for:** passwords, tokens, keys or connection strings in code, configuration, fixtures,
  tests or logs added by the change.
- **Not a finding:** obvious placeholders and test keys that protect nothing.

## missing-authorization: Every entry point checks who may use it

- **Severity:** blocker
- **Look for:** new endpoints, handlers or jobs with no authentication or permission check,
  checks on the client side only, a lookup by id that does not check ownership.
- **Not a finding:** an entry point that is public by design and says so.

## path-from-input: File and URL targets are never taken straight from input

- **Severity:** blocker
- **Look for:** a path, file name or URL built from input and used to read, write, redirect or
  fetch with no normalization, allow-list or base-folder check.

## unvalidated-input: Input is checked at the boundary

- **Severity:** major
- **Look for:** request or message fields used with no check of type, size, range or format,
  where a wrong value reaches storage or another system.
- **Not a finding:** validation done by a framework layer that the diff shows.

## sensitive-data-in-logs: Logs and errors carry no personal or secret data

- **Severity:** major
- **Look for:** credentials, tokens, personal data or full request bodies written to logs, traces
  or error responses.

## weak-crypto: Standard, current cryptography is used as intended

- **Severity:** major
- **Look for:** home-made schemes, broken or short-key algorithms, fixed or reused nonces, unsalted
  password hashes, random values from a non-secure source used for secrets.

## new-dependency: A new dependency is needed, maintained and reviewed

- **Severity:** minor
- **Look for:** a dependency added for a few lines of code, from an unknown or unmaintained
  source, or with a license the project cannot use.
