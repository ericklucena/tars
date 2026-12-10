# Performance

Costs that grow with data or traffic. Report what the code shows, not what a profiler might.

## query-in-loop: Data is fetched in batches, not once per item

- **Severity:** major
- **Look for:** a database, network or file call inside a loop over results of another call.
- **Not a finding:** a loop that is bounded by a small constant.

## unbounded-result: Results and inputs have a limit

- **Severity:** major
- **Look for:** queries, listings or reads with no page size, no maximum and no streaming, whose
  size grows with the data.

## missing-timeout: Calls to other systems have a timeout

- **Severity:** major
- **Look for:** network, database or process calls with no timeout, or with an infinite one.

## blocking-call-in-hot-path: Slow work stays out of the request path

- **Severity:** major
- **Look for:** slow or blocking calls on a thread that serves requests or an event loop, such as
  synchronous file or network access and heavy computation.

## repeated-work: Work that gives the same result is done once

- **Severity:** minor
- **Look for:** the same value computed or fetched again inside a loop or on every call, where it
  could be computed once.
- **Not a finding:** work that is cheap or that is cached by the layer below.
