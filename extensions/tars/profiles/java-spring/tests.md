# Spring tests

How Spring applications are tested.

## smallest-test-slice: A test loads only the part it needs

- **Severity:** minor
- **Look for:** `@SpringBootTest` for a test of a controller, repository or serializer, where
  `@WebMvcTest`, `@DataJpaTest` or `@JsonTest` is enough.
- **Not a finding:** an integration test that needs the whole context on purpose.

## context-reloads: Tests share application contexts

- **Severity:** minor
- **Look for:** `@DirtiesContext`, or mock beans and properties that differ per test class, so
  that each class starts its own context and the suite slows down.
