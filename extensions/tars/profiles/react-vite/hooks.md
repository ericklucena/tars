# Hooks

How React hooks are called and what they depend on.

## hooks-at-top-level: Hooks are called at the top level of a component or custom hook

- **Severity:** blocker
- **Look for:** a hook called inside a condition, loop, nested function, callback or `try` block,
  or after an early `return`.
- **Not a finding:** the `use` function called with a promise or context, which may sit in a
  condition.

## effect-deps: An effect, memo or callback lists every reactive value it reads

- **Severity:** major
- **Look for:** a dependency array that leaves out a prop, state or derived value the function
  reads, an empty array on an effect that reads them, or a disabled `exhaustive-deps` lint rule
  with no comment saying why.
- **Not a finding:** setters from `useState`, dispatch functions and refs, which are stable.

## effect-cleanup: An effect that starts something stops it

- **Severity:** major
- **Look for:** an effect that adds a listener, subscription, timer or observer, or starts a
  request, with no cleanup function, or that applies the result of a request after the component
  has changed or unmounted. Refines `baseline/correctness#resource-leak`.
- **Not a finding:** a request started in an event handler, or one that a data library manages.

## derived-state-in-effect: Values computed from props or state are computed during render

- **Severity:** minor
- **Look for:** an effect whose only job is to copy a computed value into state, so the component
  renders once with the old value and again with the new one.

## stale-closure: Callbacks and timers read current state

- **Severity:** major
- **Look for:** a timer, listener or async callback that reads state or props captured in an
  earlier render, or sets state from that captured value instead of the updater form or a ref.
- **Not a finding:** a callback that is recreated whenever its values change and is registered
  again with them in the dependency list.
