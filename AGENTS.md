# AGENTS.md — Sebungkus Kenikmatan AI Coding Guide

> Read this file, `DESIGN.md`, `docs/ARCHITECTURE.md`, and `docs/DATABASE.md` before writing any code.

---

## 1. Project Overview
**Sebungkus Kenikmatan** is a web-based food ordering & daily queue storefront (`Jl. Babakan Jeruk 1 No. 92`, WA `0877 0870 3059`), with a private `/admin` dashboard for menu, store open/close status, order queue management, and sales statistics.

- **Public Consumer Flow:** Browse menu → Add to cart → Checkout (`Nama`, `NomorTelepon`, `Ambil Di Tempat | Diantar`, `Alamat` if delivery, `Catatan`) → Saved to `localStorage` + submitted to DB → Live daily queue board (`/#antrian` or `/queue`). No consumer login, no online payment.
- **Private Admin Flow (`/admin`):** Authenticated via **Supabase Auth** → Manage menu (CRUD + availability toggle + image upload), toggle Store Open/Closed, accept/advance/cancel orders with 1-click **WhatsApp customer shortcut**, view daily/monthly statistics.

---

## 2. Tech Stack & Package Manager

- **Runtime / Package Manager:** `bun` (`bun install`, `bun run`, `bunx`). Never use `npm`, `yarn`, or `pnpm` (except `npx @tanstack/cli` for doc lookups if needed).
- **Framework:** **TanStack Start** + **TypeScript** (strict mode).
  - Always verify current TanStack Start APIs (e.g. `createServerFn`, `createMiddleware`, `useServerFn`) using:
    `npx @tanstack/cli search-docs "server functions" --library start --json`
- **Styling:** **Tailwind CSS v4** + centralized tokens in `DESIGN.md` (`src/styles/tokens.css`).
- **UI Components:** **shadcn/ui** with **Base UI** primitives (`@base-ui/react`) + `lucide-react` icons.
- **Database:** **Prisma ORM** + **Supabase** (PostgreSQL + Auth + Realtime + Storage).
- **State Management:**
  - **Zustand** (`persist` middleware to `localStorage`): Cart items, customer profile (`nama`, `nomorTelepon`, `alamat`), and client-side order history (`orderIds` / snapshots).
  - **TanStack Query**: Server state (menu, store status, today's queue, admin orders, statistics), invalidated in real time via Supabase Realtime Broadcast.

---

## 3. Coding & Architecture Rules

1. **No Placeholders:** Deliver complete, production-ready code. Never leave `// TODO`, `// ...`, or stubbed handlers.
2. **Server-Side Authority:**
   - Order `totalAmount`, `queueNumber`, and `unitPriceSnapshot` MUST be computed on the server inside a Prisma `$transaction` — never trust client-submitted totals or prices.
   - Reject checkout if `StoreConfig.isOpen === false`.
3. **Admin Route Protection:**
   - Every `/admin/*` route (`beforeLoad`) and every admin Server Function (`createMiddleware`) MUST verify the Supabase Auth session on the server.
4. **PII Protection on Public Queue:**
   - Public queue endpoints and Realtime Broadcast payloads MUST NOT expose `customerPhone` or `deliveryAddress`. Only expose `queueNumber`, `customerName`, `fulfillmentType`, `status`, and `createdAt`.
5. **Version Control:** Never run `git` commands directly.
6. **UI Discipline:** Follow `DESIGN.md` strictly (centralized tokens, no AI purple/gradient slop, no `font-mono` body, no `uppercase` labels, `tabular-nums` for prices/queue numbers).

