**Diagram saved:** Shop in context
C4 context diagram · 5 elements · 3 relations · subject: the whole project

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

Warning: guidelines.extra: not found: docs/missing.md
Warning: a profile marker was ignored
Warning: tracker.baseUrl is not set
… 1 more warning in the file
Diagram: `.tars/diagrams/2026-12-12T10-00-00-x.md`
