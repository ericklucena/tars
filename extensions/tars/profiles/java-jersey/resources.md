# Jersey resources

JAX-RS resources, providers and clients.

## resource-validation: Resource inputs are validated

- **Severity:** major
- **Look for:** entity bodies and `@QueryParam`, `@PathParam` or `@FormParam` values used with no
  `@Valid` or constraint annotations, where a wrong value reaches the service or database.
  Refines `baseline/security#unvalidated-input`.
- **Not a finding:** a value that the code shown validates itself.

## singleton-state: Singleton resources and providers hold no request state

- **Severity:** major
- **Look for:** mutable fields in a `@Singleton` resource, filter or provider that hold data of
  one request or user. Refines `baseline/correctness#shared-state-race`.
- **Not a finding:** state that is thread-safe by design, such as a cache that is built for
  sharing.

## exception-mappers: Errors reach clients through exception mappers

- **Severity:** minor
- **Look for:** exceptions that reach the client with stack traces or internal messages, a
  generic 500 for a client error, or `WebApplicationException` with the wrong status.

## async-response: Asynchronous responses are always resumed

- **Severity:** major
- **Look for:** an `AsyncResponse` that is not resumed on every path, including errors, or that
  has no timeout.

## client-lifecycle: JAX-RS clients are shared and responses are closed

- **Severity:** major
- **Look for:** a `Client` built per request, and a `Response` that is not closed after it is
  read. Refines `baseline/correctness#resource-leak`.
- **Not a finding:** a response whose entity was read fully with `readEntity`, which closes it.

## media-types: Resources declare what they consume and produce

- **Severity:** minor
- **Look for:** methods that read or write an entity with no `@Consumes` or `@Produces` on the
  method or class.
