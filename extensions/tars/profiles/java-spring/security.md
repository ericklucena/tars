# Spring security

Spring Security and Spring Boot configuration.

## endpoint-authorization: New endpoints are covered by the security rules

- **Severity:** blocker
- **Look for:** a new controller or route that the security configuration leaves open, or that
  has no `@PreAuthorize` or equivalent when its siblings do, and `permitAll` on a broad pattern.
  Refines `baseline/security#missing-authorization`.
- **Not a finding:** a public endpoint that says so, such as a health or login route.

## csrf-disabled: CSRF protection stays on where cookies authenticate

- **Severity:** major
- **Look for:** `csrf().disable()` or `csrf(AbstractHttpConfigurer::disable)` in an application
  with session cookies, and no reason in the change.
- **Not a finding:** a stateless API that authenticates with a header token.

## actuator-exposure: Management endpoints are not open to everyone

- **Severity:** major
- **Look for:** `management.endpoints.web.exposure.include=*` or sensitive actuator endpoints
  such as `env`, `heapdump` or `beans` reachable with no authentication.

## secret-in-properties: Secrets stay out of application properties

- **Severity:** blocker
- **Look for:** passwords, tokens or keys in `application*.yml` or `application*.properties`
  that are committed. Refines `baseline/security#secret-in-code`.
- **Not a finding:** a placeholder such as `${DB_PASSWORD}` that is resolved from the
  environment.
