# Orders data

| | |
|---|---|
| Subject | er |
| Diagram | ER diagram · 5 entities · 4 relationships |
| Created | 2026-12-12T10:00:00+00:00 · TARS 0.3.0 · schema 1.0 |

```mermaid
erDiagram
  t1["Customer Account"] {
    int id PK
    varchar(80) email UK "login name"
  }
  t2["Order"] {
    int id PK
    int customer_id FK
    string[] tags
    DECIMAL(12,2) amount
    timestamp_with_time_zone created_at
  }
  t3["Order line"] {
    int order_id PK, FK
    int item_id PK, FK
  }
  t4["Item"] {
    List~String~ labels
  }
  t5["Note"]
  t1 ||--o{ t2 : "places"
  t2 ||--|{ t3 : "has"
  t4 |o..o{ t3 : "appears in"
  t5 }|..o| t2 : "about"
```

## Where it is in the code

- **Customer Account** · `db/schema.sql:1-12`
- **Order** · `db/schema.sql:14-30`
- **Order line** · `db/lines.sql`
