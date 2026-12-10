# Spring maintainability

How Spring code is organized.

## thin-controllers: Business rules live in services, not controllers

- **Severity:** minor
- **Look for:** controllers that hold calculations, branching on business state, repository
  calls or transaction handling. Refines `baseline/maintainability#layer-bypass`.

## constructor-injection: Dependencies come through the constructor

- **Severity:** minor
- **Look for:** `@Autowired` on fields or setters in new classes.
- **Not a finding:** test classes, and framework classes that require it.

## typed-configuration: Groups of settings use @ConfigurationProperties

- **Severity:** nit
- **Look for:** several related `@Value` settings spread across classes, where one properties
  class would give them a type and a place.
