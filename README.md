# Mini checkout

Browse products, manage a cart and place orders. TypeScript, Next.js (App Router), React and SQLite (`node:sqlite`).

## Run
Requires Node.js 22.13 or later. Node may print an experimental warning for SQLite.

    npm install
    npm run dev      # http://localhost:3000
    npm run build && npm start   # production
    npm run typecheck
    npm test

Migrations in `migrations/` run automatically at startup and are recorded in the `migrations` table. Data is stored in `shop.db` (override with `DB_FILE`, port with `npm run dev -- -p 4000`). Delete `shop.db*` to reset.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | /api/products | Catalog and stock |
| POST | /api/orders | `{"items":[{"productId":1,"quantity":2}]}` |
| GET | /api/orders/:id | Order with items |
| POST | /api/orders/:id/cancel | Cancel and restock |

## Design decisions
- **Server-side pricing:** the client sends only ids and quantities. Money is stored as integer cents.
- **Price snapshots:** order items keep the name and unit price at purchase time.
- **Concurrency:** each order runs in a `BEGIN IMMEDIATE` transaction, and stock is decremented with `WHERE stock >= ?`. Any failure rolls back the whole order.
- **Cart:** kept in the browser, as there are no user accounts. Stock is not reserved until ordering.
- **SQLite:** no database server to set up. It allows one writer at a time, and its synchronous driver blocks the event loop.
- **Total:** equals the subtotal, as tax and shipping are out of scope.

## With more time
- Idempotency keys, so a retried request cannot create a second order.
- Authentication and order ownership (anyone with an order id can currently view or cancel it).
- Payment, with `pending` and `paid` statuses.
- PostgreSQL for higher write load, and browser tests for the UI.
