# Design assumptions and decisions (Part 1)

Schema: [db/schema.sql](../db/schema.sql).

## E-R diagram

There are two PDF pages in [er/](er/):
- **[er-overview.pdf](er/er-overview.pdf)**: entities, relationships, constraints and key attributes
  in large type. This is the one to read first.
- **[er-diagram.pdf](er/er-diagram.pdf)**: the same diagram with every attribute. It is a vector
  page, so zoom in to read it.

Both use arrows and thick lines for the constraints: rectangle = entity, diamond = relationship,
oval = attribute, underline = key, dashed oval = derived, **thick line = total participation**,
**arrow = key constraint (at most one)**. The diagrams are drawn from `db/schema.sql`; if the schema changes, redraw them.

How the 15 tables map to the diagram:
- **Foreign keys are relationships, not attributes.** `client_id` in `flooring_request` is the
  SUBMITS diamond, and so on. Every non-foreign-key column appears as an oval (checked against
  `schema.sql` by script when the diagram was drawn).
- `order_room` and `order_material` have no entity of their own. They are the COVERS (ORDERS,
  REQUEST_ROOM, PRODUCT; attribute `sqft`) and USES (ORDERS, PRODUCT; attributes `estimated_qty`,
  `actual_qty`, `price_per_sqft`) relationships.
- `total_sqft` on FLOORING_REQUEST is a derived attribute (the view `v_request_area`).
- `REQUEST_ROOM`, `REQUEST_PHOTO`, `QUOTE_ITEM`, `BILL_ITEM` and the two message tables depend on
  their parent but have their own surrogate keys, so they are drawn as ordinary entities with total
  participation (thick line) in the relationship to the parent.
- Not expressible in the diagram: at most 5 photos, one open quote per request, one live bill per
  order, append-only messages (see the assumptions below).
- `orders.request_id` is a convenience copy: the diagram shows ORDERS reaching its request only
  through QUOTE (ACCEPTED INTO), since the quote already belongs to one request.

The Mermaid sketch below was the starting point, kept for quick viewing on GitHub.

### Mermaid sketch (superseded)

```mermaid
erDiagram
  CLIENT ||--o{ FLOORING_REQUEST : submits
  FLOORING_REQUEST ||--|{ REQUEST_ROOM : contains
  FLOORING_REQUEST ||--o{ REQUEST_PHOTO : "has (max 5)"
  PRODUCT ||--o{ REQUEST_ROOM : "desired for"
  FLOORING_REQUEST ||--o{ QUOTE : "receives (versions)"
  FLOORING_REQUEST ||--o{ NEGOTIATION_MESSAGE : "discussed in"
  QUOTE ||--o{ NEGOTIATION_MESSAGE : "referenced by"
  QUOTE ||--|{ QUOTE_ITEM : "itemized as"
  PRODUCT ||--o{ QUOTE_ITEM : "material of"
  REQUEST_ROOM ||--o{ QUOTE_ITEM : "applies to"
  QUOTE ||--o| ORDERS : "accepted into"
  CLIENT ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ROOM : covers
  ORDERS ||--|{ ORDER_MATERIAL : uses
  PRODUCT ||--o{ ORDER_MATERIAL : "installed as"
  ORDERS ||--o{ BILL : "billed by (versions)"
  BILL ||--|{ BILL_ITEM : "itemized as"
  BILL ||--o{ BILL_MESSAGE : "disputes / responses"
  BILL ||--o| PAYMENT : "settled by"
  CLIENT ||--o{ PAYMENT : makes
```

## Assumptions

1. **Anna is the only contractor.** Her login is a row in `client` with `role = 'admin'`.
   Client-facing dashboard queries filter on `role = 'client'`.
2. **Credit cards:** only brand, last 4 digits, holder name and expiry are stored, never the
   full number or CVV. Payment is simulated; it records the card's last 4 digits.
3. **Quotes are append-only.** A counter-quote is a new `quote` row with `version_no + 1`; the
   old row's status becomes `superseded`. A trigger blocks changing any amount on an existing
   quote. Generated columns plus UNIQUE keys guarantee at most one `open` and one `accepted`
   quote per request.
4. **Negotiation messages and bill messages can't be edited or deleted** (triggers).
5. **Bills are append-only the same way.** A revised bill is a new `bill` row; at most one
   non-superseded bill exists per order. Each version has its own `issued_at`; payment time is
   measured from the `issued_at` of the version that was paid.
6. **Prices are snapshotted.** Quote items, `order_material.price_per_sqft` and the order's
   `agreed_price` copy values at creation time, so changing the catalog never changes history.
   Products are retired with `is_active = 0`, never deleted.
7. **Quantities are in sq ft.** For box-priced products the app converts using `sqft_per_box`.
   Material quantity on a quote = room sq ft x (1 + waste%), e.g. 500 x 1.10 = 550.
8. **Total requested area** is calculated, not stored: view `v_request_area`.
9. **Order scope:** `order_room` snapshots the rooms and product agreed in the accepted quote;
   "installed square footage" (query 5) is the sum of `order_room.sqft`. Actual material used
   (queries 6 and 7) is `order_material.actual_qty`.
10. **Overdue:** a bill is overdue when it is unpaid (status `unpaid` or `disputed`) more than
    7 days after `issued_at`. For query 9, "paid within 7 days after becoming overdue" means
    paid within 14 days of `issued_at`.
11. **Request status flow:** `submitted -> quoted -> accepted | rejected | canceled`.
    Order status: `scheduled -> in_progress -> completed | canceled`.
12. **Photo limit (5)** is enforced by a trigger. File paths are stored, files live on disk.

## Rules the database can't enforce (the app must)

- `payment.amount` equals the bill's `amount_due`.
- `quote.material_cost` / `labor_cost` equal the sums of their line items.
- Marking an older quote `superseded` in the same transaction that inserts the new one.
- Creating `orders`, `order_room`, `order_material` in one transaction when a quote is accepted.
- Only the owning client can see or act on their own requests, quotes, orders and bills.
