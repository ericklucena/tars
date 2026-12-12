# Adding an item to the cart

The browser call for one item. Stock checks of the warehouse are left out.

| | |
|---|---|
| Subject | how adding an item to the cart works |
| Diagram | Sequence diagram · 4 participants · 11 steps |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.0 |

```mermaid
sequenceDiagram
  actor p1 as Shopper
  participant p2 as Browser
  participant p3 as Cart service
  participant p4 as End of line
  p1->>p2: click #quot;Add#quot; #35; 1
  p2->>p3: POST /items#59; qty #lt; 5 #124; #gt; 0
  Note over p2,p3: retried once on timeout
  alt cart is empty
    p3-->>p2: created cart
  else cart has items
    loop for each coupon
      p3-)p3: recompute totals
    end
  end
  par notify
    p3-)p4: log
  and refresh
    Note over p2: badge updates
  end
  p2-->>p1: shows the new count
```

## Where it is in the code

- **Cart service** · `src/cart/service.ts:10-40`
