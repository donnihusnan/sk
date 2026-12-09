# ARCHITECTURE.md — Sebungkus Kenikmatan

---

## 1. Route Map (TanStack Router / Start)

### Public Routes
| Route | Purpose | Data & State |
| :--- | :--- | :--- |
| `/` | Storefront hero, Open/Closed banner, Menu catalog by category, Sticky Cart bar, Checkout drawer/modal | SSR/Loader + TanStack Query (`menu`, `storeConfig`) + Zustand (`cart`, `customerProfile`) |
| `/antrian` | Live **Today's Order Queue** (`queueDate = today WIB`) grouped/tagged by `PENDING`, `ACCEPTED`, `PREPARING`, `READY` | TanStack Query + Supabase Realtime Broadcast (`queue:today`) |
| `/riwayat` | Consumer's local order history & saved profile (`Nama`, `NomorTelepon`, `Alamat`) | Zustand `localStorage` (`sk-customer-store`) + live status lookup by `orderId`s |

### Private Admin Routes (`/admin`)
| Route | Purpose | Auth |
| :--- | :--- | :--- |
| `/admin/login` | Supabase Auth email/password sign-in | Public (redirects to `/admin` if authenticated) |
| `/admin` | Order Queue Management (Accept, Process, Ready, Complete, Cancel) + **1-click WhatsApp chat** + Store Open/Closed toggle | Protected (`beforeLoad` Supabase session check) |
| `/admin/menu` | Menu CRUD table (Add, Edit, Delete, Toggle `isAvailable`, upload photo to Supabase Storage) | Protected |
| `/admin/stats` | Revenue, order count, `Ambil Di Tempat` vs `Diantar` split, top-selling menu items | Protected |

---

## 2. State Management Split

### Zustand (`src/stores/useCustomerStore.ts`) — Client `localStorage`
Persisted under key `sebungkus-kenikmatan-storage`:
- `cart`: `{ menuItemId, name, variant?, price, quantity, imageUrl? }[]`
- `profile`: `{ nama: string, nomorTelepon: string, alamat: string, preferredFulfillment: 'AMBIL_DI_TEMPAT' | 'DIANTAR' }`
- `orderHistory`: `{ orderId: string, queueNumber: number, queueDate: string, totalAmount: number, fulfillmentType: string, createdAt: string, itemsSummary: string }[]`

> **Hydration Note:** In TanStack Start (SSR), read `localStorage` safely after mount or use Zustand `skipHydration` / client-only guard so SSR HTML matches initial client render without hydration mismatch.

### TanStack Query + Supabase Realtime
- **Queries:**
  - `['store-config']`
  - `['menu']`
  - `['queue', 'today']`
  - `['admin', 'orders', dateFilter]`
  - `['admin', 'stats', range]`
- **Realtime Sync (Free Tier):**
  - Client subscribes to Supabase channel `queue:today` (`broadcast` event `queue-updated`).
  - Whenever `createOrder` or `updateOrderStatus` Server Function succeeds, the server sends a lightweight broadcast `{ type: 'queue-updated', queueDate }`.
  - Both `/antrian` and `/admin` listeners call `queryClient.invalidateQueries(...)` for instant UI updates without leaking PII (`customerPhone` / `deliveryAddress`).

---

## 3. Server Functions & Middleware (TanStack Start)

Use `npx @tanstack/cli search-docs "server functions" --library start --json` to confirm exact v1/latest signatures when implementing.

- **`public.ts`:**
  - `getStorefrontData()` → returns `StoreConfig` + active `MenuCategory[]` with `MenuItem[]`.
  - `getTodayQueue()` → returns today's (`Asia/Jakarta`) non-PII queue items (`id`, `queueNumber`, `customerName`, `fulfillmentType`, `status`, `createdAt`).
  - `createOrder(input)` → validates `StoreConfig.isOpen`, computes `totalAmount` from DB prices (no online payment; `Diantar` delivery fee is arranged manually via WhatsApp), assigns next `queueNumber` for `today (Asia/Jakarta)` inside `prisma.$transaction`, saves `Order` + `OrderItem[]`, broadcasts `queue:today`.
  - `getOrderStatusesByIds(ids)` → returns current status/queueNumber for consumer's `/riwayat` page.
- **`adminMiddleware.ts`:**
  - Reads Supabase auth cookies via `@supabase/ssr` (`createServerClient`), verifies valid user session, throws `401 Unauthorized` if missing.
- **`admin.ts` (uses `adminMiddleware`):**
  - `toggleStoreStatus({ isOpen, closedMessage })`
  - `getAdminOrders({ date?, status? })` → includes `customerPhone`, `deliveryAddress`, `notes`, `items`.
  - `updateOrderStatus({ orderId, status })` → updates status + broadcasts `queue:today`.
  - `upsertMenuItem(...)` / `deleteMenuItem(id)` / `toggleMenuAvailability(id)`
  - `getAdminStats({ range: 'today' | '7d' | '30d' })`

---

## 4. WhatsApp Shortcut Helper (Admin)

Normalize Indonesian phone numbers before building `wa.me` links:
- Strip non-digits.
- If starts with `0`, replace leading `0` with `62` (e.g., `087708703059` → `6287708703059`).
- Pre-fill message template with `queueNumber`, `customerName`, `fulfillmentType`, and `totalAmount`:
  `https://wa.me/6287708703059?text=Halo%20Kak%20[Nama]%2C%20pesanan%20%23001%20di%20Sebungkus%20Kenikmatan...`

