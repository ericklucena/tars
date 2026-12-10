# Components

How components render lists, hold state and take props.

## stable-keys: List items have stable keys that are unique among siblings

- **Severity:** major
- **Look for:** `key` missing, taken from the array index in a list that reorders, inserts or
  deletes, or built from a random value or the current time on each render.
- **Not a finding:** the index as key in a list that is static and never reordered.

## state-mutation: State, props and context values are replaced, never changed in place

- **Severity:** major
- **Look for:** `push`, `splice`, `sort`, assignment to a property or a delete on an object or
  array that came from state, props or context, followed by a state update with the same
  reference.
- **Not a finding:** a copy that is changed before it is set, or a library such as Immer that
  does the copying.

## prop-drilling: A value goes to where it is used without passing through unrelated components

- **Severity:** minor
- **Look for:** a prop passed through three or more components that do not use it, which context
  or composition would remove.
- **Not a finding:** a short chain of two components, or props that give each level a clear
  meaning.

## controlled-input: An input is controlled or uncontrolled for its whole life

- **Severity:** minor
- **Look for:** `value` with no `onChange` or `readOnly`, a value that starts as `undefined` and
  later gets a string, or `defaultValue` and `value` on the same input.
