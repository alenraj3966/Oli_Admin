# Oli Admin

The private management portal for the Oli candle store. It is a separate Next.js 16 app that reads and writes the **same PostgreSQL database** as the storefront (`../candle-store`).

- **Every route is private.** `src/proxy.ts` (the Next 16 replacement for `middleware.ts`) redirects anonymous visitors to `/login`, and API calls without a session get a `401`. Each page and API route also checks the session again on the server.
- **Session.** One admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). The session is an HMAC-SHA256-signed HTTP-only cookie (`SameSite=Strict`, 12 hours, `Secure` in production). Logins are rate-limited, and state-changing API calls from another origin are refused.
- **Live sync.** Orders and stock come straight from the shared database. After any catalogue or stock change, the admin calls the storefront's `POST /api/revalidate`, and shop pages always read live data, so edits show on the next page load.

## Pages

| Route | What it does |
| --- | --- |
| `/login` | Sign-in card (the only page reachable without a session) |
| `/` | KPIs (revenue, orders, pending to ship, low stock), monthly revenue and order charts with year/month filters, recent orders, restock feed |
| `/orders` | Filter by order status, payment status, month and search. Detail drawer has *Mark as shipped*, *Mark as delivered* and *Cancel order* (cancelling restocks). CSV export |
| `/products` | Search and category filter, add/edit modal (notes pyramid, image URL or upload, colours), on-sale and bestseller toggles, archive/restore, safe delete |
| `/categories` | Create, rename and delete scent families, with candle counts |
| `/inventory` | Every jar size with `−` / `+` and direct entry; In stock / Low stock (≤ 5) / Out of stock badges; low-stock-only filter |
| `/customers` | Customers grouped from orders by email: orders, spend, last order |

## API

All routes need the session cookie.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login`, `/api/auth/logout` | Sign in / out |
| GET, PATCH | `/api/orders/[id]` | Detail, and `{ action: "ship" \| "deliver" \| "cancel" }` |
| GET | `/api/orders/export?month=YYYY-MM&status=&payment=&q=` | CSV (UTF-8, IST dates) |
| GET, POST | `/api/products` | List, create (with three jar sizes) |
| GET, PUT, PATCH, DELETE | `/api/products/[id]` | Read, full edit, quick toggles, delete-or-archive |
| GET, POST | `/api/categories` | List, create |
| PATCH, DELETE | `/api/categories/[id]` | Rename, delete when empty |
| PATCH | `/api/inventory` | `{ variantId, delta }` (atomic) or `{ variantId, stockCount }` |

## Business rules

- **Revenue** counts every order that is not `CANCELLED` and whose payment is not `FAILED`. Months are IST calendar months.
- **Cancelling** an order returns its jars to stock inside the same transaction. A conditional status update prevents a double cancel. Refunds for paid orders are done outside the portal.
- **Delivering** a Cash-on-Delivery order marks its payment as `PAID`.
- **Deleting** a candle that has never been ordered removes it. A candle with order history is **archived** instead (`Product.isArchived`): hidden from the storefront and no longer purchasable, while old receipts stay intact.
- **Sold out.** A candle is turned off automatically when all its jar sizes reach 0. It comes back on when restocked, unless you switched it off yourself.
- **Jar sizes** match the storefront's `src/lib/sizes.ts`: Petite 180 g, Classic 320 g by default (it follows the Weight field), Grand 550 g. Petite and Grand prices are derived from the Classic price.
- Prices are whole rupees (₹). There is no GST.

## Shared schema

`prisma/schema.prisma` must stay identical (models and enums) to `../candle-store/prisma/schema.prisma`. After changing it, edit **both** files, then run `npx prisma db push` from **one** project and `npx prisma generate` in both.

## Local development

```bash
cp .env.example .env        # fill in the values
npm install                 # also runs prisma generate
npm run dev                 # http://localhost:3001 (the storefront runs on 3000)
```

`npm run build` needs no database. All pages render on request.
