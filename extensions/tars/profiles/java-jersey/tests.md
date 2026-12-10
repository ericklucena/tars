# Jersey tests

How JAX-RS resources are tested.

## in-memory-container: Resources are tested through the container

- **Severity:** minor
- **Look for:** tests that call resource methods directly or mock the JAX-RS runtime, which skip
  routing, filters, mappers and serialization, where `JerseyTest` or an in-memory container
  would run them.
- **Not a finding:** a unit test of logic that the resource only passes through.
