# Performance

Costs that React and Vite apps pay in the browser.

## memo-without-cause: Memoization is added for a cost, not by habit

- **Severity:** nit
- **Look for:** `memo`, `useMemo` or `useCallback` around work that is cheap, with values that
  change on every render anyway.
- **Not a finding:** memoization that keeps the props of a memoized child or an effect dependency
  stable, in a project that does not use the React Compiler.

## new-object-in-render-prop: Fresh objects and functions do not defeat memoization

- **Severity:** minor
- **Look for:** an object, array or inline function created in render and passed to a memoized
  child, a context value or an effect dependency list, so that it changes on every render.
- **Not a finding:** props of a component that is not memoized and renders cheaply.

## eager-route-import: Routes and large views are loaded when needed

- **Severity:** minor
- **Look for:** every route or large, rarely used view imported at the top of the entry file,
  where `lazy` with a dynamic `import()` would split it from the first bundle.

## large-dependency: A client library is checked for its size

- **Severity:** minor
- **Look for:** a heavy library added for a small feature, or imported whole where the import of
  one module would do. Refines `baseline/security#new-dependency`.
- **Not a finding:** a library that is tree-shakable and already used elsewhere in the app.
