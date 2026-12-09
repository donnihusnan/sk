# DATABASE.md — Prisma & Supabase Architecture

> **Database:** PostgreSQL hosted on Supabase  
> **ORM:** Prisma  
> **Realtime:** Supabase Realtime (`postgres_changes`) for live daily queue  
> **Auth:** Supabase Auth (`@supabase/ssr`) for `/admin`  
> **Storage:** Supabase Storage (`menu-images` public bucket) for menu photos

---

## 1. Connection Strategy (Prisma + Supabase)

In `.env`:
```env
# Transaction pooler (used by TanStack Start server functions at runtime)
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"

# Direct / Session connection (used by `prisma migrate` and `prisma db push`)
DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"

# Supabase Client
VITE_SUPABASE_URL="https://[PROJECT-REF].supabase.co"
VITE_SUPABASE_ANON_KEY="[ANON-KEY]"
SUPABASE_SERVICE_ROLE_KEY="[SERVICE-ROLE-KEY]"
```

---

## 2. Core Data Models

### `StoreConfig` (Singleton `id = 1`)
Controls global storefront state without redeployment.
- `id`: `Int @id @default(1)`
- `storeName`: `String` (`"Sebungkus Kenikmatan"`)
- `isOpen`: `Boolean @default(true)`
- `closedMessage`: `String?` (shown when `isOpen = false`)
- `openTime`: `String` (`"10:00"`)
- `closeTime`: `String` (`"21:00"`)
- `address`: `String` (`"Jl. Babakan Jeruk 1 No. 92"`)
- `whatsappNumber`: `String` (`"087708703059"`)
- `updatedAt`: `DateTime @updatedAt`

### `MenuCategory`
- `id`: `String @id @default(cuid())`
- `name`: `String @unique` (e.g., `"Paket Ayam"`, `"Mie Geprek"`, `"Cemilan"`, `"Minuman"`)
- `sortOrder`: `Int @default(0)`
- `items`: `MenuItem[]`

### `MenuItem`
- `id`: `String @id @default(cuid())`
- `categoryId`: `String`
- `name`: `String`
- `description`: `String?`
- `price`: `Int` (stored in integer IDR, e.g. `13000`)
- `imageUrl`: `String?`
- `variants`: `String[]` (e.g. `["BBQ", "Geprek", "Matah", "Chili Padi"]` or `["Katsu", "Ayam Pop"]`; empty array `[]` if no variant)
- `isAvailable`: `Boolean @default(true)` (toggle out-of-stock without deleting)
- `sortOrder`: `Int @default(0)`
- `deletedAt`: `DateTime?` (soft delete to preserve historical `OrderItem` integrity)
- `createdAt` / `updatedAt`

### `Order`
- `id`: `String @id @default(cuid())`
- `queueNumber`: `Int` (daily sequential: `1, 2, 3...` per `queueDate` in `Asia/Jakarta`)
- `queueDate`: `String` (`YYYY-MM-DD` in `Asia/Jakarta`, indexed for fast daily queue queries)
- `customerName`: `String`
- `customerPhone`: `String` (raw input, formatted to `62...` for admin WhatsApp shortcut)
- `fulfillmentType`: `FulfillmentType` (`AMBIL_DI_TEMPAT | DIANTAR`)
- `deliveryAddress`: `String?` (required when `DIANTAR`)
- `notes`: `String?`
- `status`: `OrderStatus` (`PENDING | ACCEPTED | PREPARING | READY | COMPLETED | CANCELLED`)
- `totalAmount`: `Int` (server-calculated sum of `OrderItem.unitPriceSnapshot * quantity`)
- `createdAt` / `updatedAt`
- `@@unique([queueDate, queueNumber])`

### `OrderItem`
- `id`: `String @id @default(cuid())`
- `orderId`: `String`
- `menuItemId`: `String?`
- `itemNameSnapshot`: `String`
- `variantSnapshot`: `String?`
- `unitPriceSnapshot`: `Int`
- `quantity`: `Int`

> **Snapshot Rule:** Prices and names are copied onto `OrderItem` at checkout time. Editing or deleting a `MenuItem` in `/admin` never alters past revenue statistics.

---

## 3. Initial Seed Data (`prisma/seed.ts`)

### Default Admin (Supabase Auth)
Seed script uses `SUPABASE_SERVICE_ROLE_KEY` via `supabase.auth.admin.createUser` (idempotent):
- **Email:** `sebungkus.kenikmatan@admin.com`
- **Password:** `sibingkiskinikmitin`
- **Metadata:** `{ role: "admin" }`

### Initial Menu (Seed Data — 34 Items, 5 Categories)

**Varian Sambal:** `["BBQ", "Geprek", "Matah", "Chili Padi"]` (attached to `Paket Nasi`, `TOK`, and `Paket Mie Geprek` items; editable per item in `/admin/menu`).

#### 1. Paket Nasi
| Nama Menu | Harga (IDR) | Variants |
| :--- | :--- | :--- |
| Paket Nasi Ayam Banjur | `18000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Paket Nasi Ayam Goreng | `18000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Paket Nasi Ayam Serundeng | `18000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Paket Nasi Ayam Katsu | `15000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Paket Nasi Telur | `14000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Paket Nasi Ayam Crispy | `13000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |

#### 2. TOK
| Nama Menu | Harga (IDR) | Variants |
| :--- | :--- | :--- |
| TOK Ayam Banjur | `15000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| TOK Ayam Goreng | `15000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| TOK Ayam Serundeng | `15000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| TOK Ayam Crispy | `13000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| TOK Ayam Katsu | `10000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| TOK Telur Gabul | `10000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |

#### 3. Paket Mie Geprek
| Nama Menu | Harga (IDR) | Variants |
| :--- | :--- | :--- |
| Mie Prek Penyet | `18000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Mie Prek Katsu | `15000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Mie Prek Chikpop | `13000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |
| Mie Prek Telur | `10000` | `BBQ`, `Geprek`, `Matah`, `Chili Padi` |

#### 4. Cemilan
| Nama Menu | Harga (IDR) | Variants |
| :--- | :--- | :--- |
| Kentang Mayo | `7000` | `—` |
| Basreng Chili Oil | `7000` | `—` |
| Tahu Crispy | `7000` | `—` |
| Tahu Brintik | `7000` | `—` |
| Pisang Keju | `7000` | `—` |
| Tahu si Huha | `3000` | `—` |
| Pisang Crispy | `7000` | `—` |
| Cheeseroll | `10000` | `—` |
| Bananaroll | `10000` | `—` |
| Pisang Crispy Lumer | `10000` | `—` |

#### 5. Add-On
| Nama Menu | Harga (IDR) | Variants |
| :--- | :--- | :--- |
| Telur Gabul | `5000` | `—` |
| Telur Dadar | `5000` | `—` |
| Telur Ceplok | `5000` | `—` |
| Jukut | `5000` | `—` |
| Tahu Tempe | `2000` | `—` |
| Nasi Putih | `5000` | `—` |
| Nasi Daun Jeruk | `5000` | `—` |
| Nasi Mercon | `5000` | `—` |

---

## 4. Security & Realtime Privacy (RLS)

Because **Supabase Realtime** subscribes from the browser using the `anon` key:
- **Never expose `customerPhone` or `deliveryAddress` to public `anon` Realtime listeners.**
- **Recommended Pattern:**
  1. Enable RLS on `Order` so `anon` cannot `SELECT *` directly.
  2. Public queue updates either:
     - Subscribe to a **Supabase Realtime Broadcast** channel (`queue:today`) emitted by TanStack Start Server Functions whenever an order is created/updated (sending only `{ id, queueNumber, customerName, fulfillmentType, status }`), **OR**
     - Use a Postgres trigger / public `OrderQueueView` without phone/address columns.
  3. **Broadcast from Server Functions** is cleanest: zero PII leaks, works within Free Tier, and triggers `queryClient.invalidateQueries({ queryKey: ['queue', 'today'] })` on the client.

