# DESIGN.md — Sebungkus Kenikmatan

> **Design Direction:** Warm Indonesian street-food / warung modern (*Paket Ayam Jukut*). Derived directly from the storefront banner (`Jl. Babakan Jeruk 1 No. 92`), avoiding generic SaaS templates, purple gradients, and visual clutter.

---

## 1. Brand & Visual Identity

- **Brand Name:** Sebungkus Kenikmatan
- **Location:** Jl. Babakan Jeruk 1 No. 92
- **WhatsApp:** `0877 0870 3059` (`https://wa.me/6287708703059`)
- **Certification:** Halal Indonesia
- **Tone:** Appetizing, direct, warm, street-honest. High contrast on warm paper surfaces.

---

## 2. Centralized Color System (`:root` / Tailwind v4 `@theme`)

All colors MUST flow through centralized CSS custom properties in `src/styles/tokens.css` (mapped to Tailwind v4 `@theme` and shadcn/Base UI semantic tokens). Never hardcode hex values inside components.

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--primary` | `#9E1B1E` | **Sambal Crimson** — Primary CTAs, active nav, order submit |
| `--primary-foreground` | `#FFF9F0` | Text on primary |
| `--secondary` | `#1E4D35` | **Jukut Leaf Green** — Open status, Halal badge, "Siap Diambil" queue state |
| `--secondary-foreground` | `#FFF9F0` | Text on secondary |
| `--accent` | `#F2A73B` | **Kriuk Amber** — Price highlights (`Rp 13.000`), queue number badges |
| `--accent-foreground` | `#1F1A17` | Text on accent |
| `--background` | `#FAF6F0` | **Warm Paper** — Page canvas |
| `--foreground` | `#1F1A17` | **Charcoal Wood** — Primary body & heading ink |
| `--card` | `#FFFFFF` | Elevated menu cards & checkout sheet |
| `--muted` | `#F2EAE0` | **Soft Sand** — Subtle surface shifts, table headers, skeleton base |
| `--muted-foreground` | `#6B5E54` | Secondary descriptions & timestamps |
| `--border` | `#E5DACD` | Hairline dividers & input borders |
| `--destructive` | `#C92A2A` | Cancel order, delete menu item, store closed alert |

### Contrast & Surface Rules
- Minimum **4.5:1** contrast ratio (WCAG AA) for all text and button labels.
- Prefer **surface tone shifts** (`--background` vs `--muted` vs `--card`) and whitespace over nested bordered boxes (no card-inside-card).
- Max **1 dominant accent** per view (`--primary`), supported by `--secondary` for status.
- **No AI gradient slop:** No purple/indigo glows, no multi-hue button gradients.

---

## 3. Typography

- **Display & UI Family:** `'Plus Jakarta Sans'` (weights `400`, `500`, `600`, `700`) — clean, legible on mobile, warm geometric curves.
- **Numeric Discipline:** Apply `font-variant-numeric: tabular-nums` on all IDR prices (`Rp 13.000`), queue numbers (`#001`), and admin statistics.
- **Strict Bans:**
  - Never use `font-mono` for body text, labels, or tables.
  - Never use `uppercase` on labels, badges, nav links, or table headers — keep natural sentence/title casing.
  - Never use one italic word inside a roman heading.
  - Never use middle-dot-joined meta strings (`·`) or decorative status dots.

---

## 4. Layout, Components & Motion (`/hallmark` Floor)

- **Component Library:** `shadcn/ui` using **Base UI** primitives (`@base-ui/react`) styled with Tailwind CSS v4.
- **Iconography:** Single icon family (`lucide-react`). Never use emojis as UI icons.
- **Viewport & Overflow:**
  - `overflow-x: clip` on `html` and `body` (never `100vw`).
  - Hero uses `min-h-[100dvh]` only if full-screen, or compact above-the-fold framing where headline, 1-line description, and primary action ("Pesan Sekarang") are visible at `1280x800`.
  - Container capped and centered (`max-w-6xl mx-auto`).
- **Interactive States:**
  - Every interactive control has instant `:focus-visible` ring.
  - Tactile press feedback (`active:scale-[0.98]`).
  - **Loading:** Content-shaped skeletons (no bare circular spinners).
  - **Empty:** Contextual, helpful message (e.g., *"Belum ada pesanan hari ini"*).
- **Motion:**
  - Animate only `transform` and `opacity`. Never `transition: all`, `width`, `height`, `top`, or `left`.
  - Mandatory `prefers-reduced-motion: reduce` fallback.

