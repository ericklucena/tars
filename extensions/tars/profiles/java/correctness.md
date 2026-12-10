# Java correctness

Language-level defects in Java 17 or later. Framework rules are in the framework profiles.

## equals-hashcode: Classes that override equals also override hashCode, and keys do not change

- **Severity:** major
- **Look for:** `equals` without `hashCode` or the reverse, and objects with mutable fields used
  as keys of a hash map or elements of a hash set.
- **Not a finding:** records, which generate both.

## reference-equality: Values are compared with equals, not ==

- **Severity:** major
- **Look for:** `==` or `!=` on strings, boxed numbers or other objects whose value matters.
- **Not a finding:** comparison with `null`, enum constants, or deliberate identity checks.

## null-unboxing: A boxed value that can be null is not unboxed

- **Severity:** major
- **Look for:** an `Integer`, `Long` or `Boolean` that can be null (a map lookup, a nullable
  column, an optional field) used in arithmetic, a condition, or assigned to a primitive.

## optional-misuse: Optional is a return type that is checked

- **Severity:** minor
- **Look for:** `get()` with no `isPresent` or equivalent, `Optional` as a field or method
  parameter, and `null` returned from a method whose type is `Optional`.

## money-as-double: Money and exact decimals do not use floating point

- **Severity:** major
- **Look for:** `double` or `float` for amounts, rates or quantities that must be exact,
  `new BigDecimal(double)`, and `BigDecimal.equals` where `compareTo` is meant.

## try-with-resources: Closeable resources are closed on every path

- **Severity:** major
- **Look for:** streams, readers, connections, statements and clients opened without
  try-with-resources and closed by hand, or not at all. Refines
  `baseline/correctness#resource-leak`.
- **Not a finding:** resources owned and closed by a container or framework.

## legacy-date-time: Instants and dates use java.time

- **Severity:** major
- **Look for:** `Date`, `Calendar` and `SimpleDateFormat` in new code, and `LocalDateTime` used
  to store or compare a moment in time instead of `Instant` or `ZonedDateTime`. Refines
  `baseline/correctness#time-and-locale`.
- **Not a finding:** conversions at the edge of a library that still takes `Date`.

## broad-catch: Exceptions are caught by the narrowest useful type

- **Severity:** minor
- **Look for:** `catch (Exception)` or `catch (Throwable)` that hides the cause, logs and
  continues where the caller must fail, or rethrows a new exception without the original as its
  cause.
- **Not a finding:** a top-level handler at a thread, job or request boundary.
