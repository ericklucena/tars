# The health check

| | |
|---|---|
| Subject | the health check |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.0 |

## Purpose

Answers whether the service is up.

## Entry points

- **GET /health** · `src/health.ts:1-9`: Returns 200 when the service runs.

## Flow

The route answers directly.

```mermaid
sequenceDiagram
  actor p1 as Probe
  participant p2 as health route
  loop every 10 s
    p1->>p2: GET /health
    opt slow
      Note over p2: logged
    end
    p2-->>p1: 200
  end
```

## Dependencies

No dependencies outside the code explained.

## Gotchas

None found in the code read.
