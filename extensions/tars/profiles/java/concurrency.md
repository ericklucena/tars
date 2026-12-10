# Java concurrency

Threads, executors and futures.

## interrupt-restored: An interrupt is passed on, not swallowed

- **Severity:** major
- **Look for:** a caught `InterruptedException` that is neither rethrown nor followed by
  `Thread.currentThread().interrupt()`.

## unsafe-shared-object: Objects shared between threads are thread-safe

- **Severity:** major
- **Look for:** a `HashMap`, `ArrayList`, `SimpleDateFormat` or lazily built field shared by
  several threads or requests with no synchronization, concurrent collection or immutable copy.
  Refines `baseline/correctness#shared-state-race`.
- **Not a finding:** objects confined to one thread or built before the threads start.

## executor-lifecycle: Executors are created once, bounded and shut down

- **Severity:** major
- **Look for:** an executor or thread pool created on every call, never shut down, or with an
  unbounded queue or thread count where load can grow.

## future-errors: Failures in asynchronous chains are handled

- **Severity:** minor
- **Look for:** a `CompletableFuture` chain with no `exceptionally` or `handle` whose failure
  would disappear, and blocking `join` or `get` on the common pool.
