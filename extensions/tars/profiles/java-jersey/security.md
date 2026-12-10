# Jersey security

Access control for JAX-RS resources.

## resource-authorization: Resources are protected by roles or a filter

- **Severity:** blocker
- **Look for:** a new resource or method with no `@RolesAllowed`, `@PermitAll` or request filter
  covering it, or `@RolesAllowed` used where `RolesAllowedDynamicFeature` is not registered, so
  it has no effect. Refines `baseline/security#missing-authorization`.
- **Not a finding:** a public resource that says so, such as a health or login route.
