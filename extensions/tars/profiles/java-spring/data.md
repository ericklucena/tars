# Spring data layer

Transactions, queries and persistence.

## transaction-boundary: Writes that belong together share one working transaction

- **Severity:** major
- **Look for:** `@Transactional` on private or final methods, or on a method that is called from
  the same class, where the proxy does not apply; several writes with no transaction. Refines
  `baseline/correctness#partial-write`.
- **Not a finding:** writes that are idempotent and safe to retry.

## lazy-loading-in-loop: Associations are fetched together, not one at a time

- **Severity:** major
- **Look for:** a loop that touches a lazy association or calls a repository per item, so that
  one list causes many queries. Refines `baseline/performance#query-in-loop`.
- **Not a finding:** a collection that is small by definition.

## unpaged-query: Queries that return lists are paged or limited

- **Severity:** major
- **Look for:** `findAll` and repository methods that return a list that grows with the data,
  with no `Pageable`, limit or stream. Refines `baseline/performance#unbounded-result`.

## query-concatenation: Queries use bound parameters

- **Severity:** blocker
- **Look for:** JPQL, native SQL or `JdbcTemplate` statements built by concatenation or
  `String.format` with request, file or message values. Refines `baseline/security#injection`.
- **Not a finding:** a fragment chosen from a fixed list in the code, such as a sort column.

## open-in-view: Code does not rely on the session staying open for the view

- **Severity:** minor
- **Look for:** lazy loading in controllers or serialization that works only because
  `spring.jpa.open-in-view` is on.
