# Shop in context

Who uses the shop and what it talks to. Mail and shipping partners are left out.

| | |
|---|---|
| Subject | the whole project |
| Diagram | C4 context diagram · 5 elements · 3 relations |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.0 |

```mermaid
C4Context
  Person(e1, "Buyer", "Orders goods")
  System(e2, "Shop", "Sells goods")
  SystemDb(e3, "Order store")
  System_Ext(e4, "Payments")
  Person_Ext(e5, "Clerk")
  Rel(e1, e2, "Uses")
  Rel(e2, e3, "Reads and writes")
  Rel(e2, e4, "Charges", "HTTPS")
```

## Where it is in the code

- **Shop** · `src/shop/index.ts:1-40`
- **Order store** · `src/shop/orders.ts`

## Warnings

- guidelines.extra: not found: docs/missing.md
- a profile marker was ignored
- tracker.baseUrl is not set
- a fourth warning that is not listed in chat
