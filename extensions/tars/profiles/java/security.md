# Java security

Language and library defaults that are unsafe.

## xml-external-entities: XML parsers do not resolve external entities

- **Severity:** blocker
- **Look for:** `DocumentBuilderFactory`, `SAXParserFactory`, `XMLInputFactory`,
  `TransformerFactory` or similar created for input that is not fully trusted, with no
  secure-processing feature and no external entities disabled.
- **Not a finding:** a parser that is configured in a shared factory method the diff shows.

## unsafe-deserialization: Untrusted data is not deserialized into arbitrary types

- **Severity:** blocker
- **Look for:** `ObjectInputStream` on data from outside the process, and Jackson default typing
  or `@JsonTypeInfo` with `Id.CLASS` on untrusted input.

## insecure-random: Secrets and tokens come from a secure random source

- **Severity:** major
- **Look for:** `java.util.Random`, `Math.random` or `ThreadLocalRandom` used for tokens,
  passwords, session or reset ids. Refines `baseline/security#weak-crypto`.
- **Not a finding:** random values for sampling, jitter or test data.
