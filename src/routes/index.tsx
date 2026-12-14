import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Clock,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { PublicHeader } from "#/components/PublicHeader";
import { CheckoutDialog } from "#/components/CheckoutDialog";
import { Button } from "#/components/ui/button";
import { Badge } from "#/components/ui/badge";
import { Input } from "#/components/ui/input";
import { getStorefrontData } from "#/server/public";
import { useCustomerStore } from "#/stores/useCustomerStore";
import { cn, formatRupiah, type MenuAddon } from "#/lib/utils";

export const Route = createFileRoute("/")({
  component: StorefrontPage,
});

interface StoreMenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  variants: string[];
  glazes: string[];
  toppings: string[];
  addons: MenuAddon[];
  addonsMultiSelect: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

function StorefrontPage() {
  const fetchStorefront = useServerFn(getStorefrontData);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["storefront"],
    queryFn: () => fetchStorefront(),
  });

  const cart = useCustomerStore((s) => s.cart);
  const addToCart = useCustomerStore((s) => s.addToCart);

  const [selectedCategory, setSelectedCategory] = React.useState<string>("ALL");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedVariants, setSelectedVariants] = React.useState<
    Record<string, string>
  >({});
  const [selectedGlazes, setSelectedGlazes] = React.useState<
    Record<string, string>
  >({});
  const [selectedToppings, setSelectedToppings] = React.useState<
    Record<string, string[]>
  >({});
  const [selectedAddons, setSelectedAddons] = React.useState<
    Record<string, string[]>
  >({});
  const [justAddedId, setJustAddedId] = React.useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const storeConfig = data?.storeConfig;
  const categories = data?.categories ?? [];

  const filteredCategories = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories
      .filter(
        (cat) => selectedCategory === "ALL" || cat.id === selectedCategory,
      )
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            !q ||
            item.name.toLowerCase().includes(q) ||
            (item.description && item.description.toLowerCase().includes(q)),
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [categories, selectedCategory, searchQuery]);

  const cartItemCount = mounted
    ? cart.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  const cartTotal = mounted
    ? cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    : 0;

  function toggleTopping(itemId: string, topping: string) {
    setSelectedToppings((prev) => {
      const current = prev[itemId] ?? [];
      const next = current.includes(topping)
        ? current.filter((t) => t !== topping)
        : [...current, topping];
      return { ...prev, [itemId]: next };
    });
  }

  function toggleAddon(itemId: string, addonName: string, multiSelect: boolean) {
    setSelectedAddons((prev) => {
      const current = prev[itemId] ?? [];
      if (!multiSelect) {
        return {
          ...prev,
          [itemId]: current.includes(addonName) ? [] : [addonName],
        };
      }
      const next = current.includes(addonName)
        ? current.filter((a) => a !== addonName)
        : [...current, addonName];
      return { ...prev, [itemId]: next };
    });
  }

  function handleAdd(item: StoreMenuItem) {
    const activeVariant =
      item.variants.length > 0
        ? (selectedVariants[item.id] ?? item.variants[0])
        : undefined;
    const activeGlaze =
      item.glazes.length > 0
        ? (selectedGlazes[item.id] ?? item.glazes[0])
        : undefined;
    const activeToppings =
      item.toppings.length > 0 ? (selectedToppings[item.id] ?? []) : [];
    const activeAddonNames = selectedAddons[item.id] ?? [];
    const activeAddons = item.addons.filter((a) =>
      activeAddonNames.includes(a.name),
    );
    const addonsTotal = activeAddons.reduce((sum, a) => sum + a.price, 0);

    addToCart({
      menuItemId: item.id,
      name: item.name,
      variant: activeVariant,
      glaze: activeGlaze,
      toppings: activeToppings.length > 0 ? activeToppings : undefined,
      addons: activeAddons.length > 0 ? activeAddons : undefined,
      price: item.price + addonsTotal,
      imageUrl: item.imageUrl,
    });

    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 900);
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-28">
      <PublicHeader />

      <main>
        <section className="border-b border-border bg-muted/50">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-7 sm:px-6 sm:gap-8 lg:grid-cols-12 lg:items-center lg:py-14">
            <div className="space-y-5 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    (storeConfig?.isOpen ?? true) ? "secondary" : "destructive"
                  }
                >
                  {(storeConfig?.isOpen ?? true)
                    ? "Buka Hari Ini"
                    : "Sedang Tutup"}
                </Badge>
                <Badge variant="accent" className="tabular-nums">
                  Paket mulai Rp 13.000
                </Badge>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl leading-[1.12] break-words min-w-0">
                Paket Ayam Jukut &amp; Mie Geprek Mantap
              </h1>

              <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
                Pesan langsung dari dapur Sebungkus Kenikmatan. Pilih Ambil Di
                Tempat atau Diantar, lalu pantau nomor antrian secara langsung.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#daftar-menu"
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98]"
                >
                  Pilih Menu Sekarang
                </a>
                <Link
                  to="/antrian"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-[background-color] duration-150 hover:bg-muted"
                >
                  <Clock className="h-4 w-4 text-secondary" />
                  <span>Lihat Antrian Hari Ini</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-card p-6 border border-border space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <span className="text-sm font-semibold text-foreground">
                    Info Kedai
                  </span>
                  <span className="text-xs font-medium text-secondary">
                    {storeConfig?.openTime ?? "10:00"} -{" "}
                    {storeConfig?.closeTime ?? "21:00"} WIB
                  </span>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">
                        Alamat Kedai
                      </p>
                      <p className="text-muted-foreground">
                        {storeConfig?.address ?? "Jl. Babakan Jeruk 1 No. 92"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <UtensilsCrossed className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div>
                      <p className="font-medium text-foreground">
                        Pilihan Sambal
                      </p>
                      <p className="text-muted-foreground">
                        BBQ, Geprek, Matah, Chili Padi
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="daftar-menu"
          className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                Daftar Menu
              </h2>
              <p className="text-sm text-muted-foreground">
                Pilih sambal favorit Anda sebelum menambahkan ke keranjang.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Cari ayam, mie, atau cemilan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color] duration-150 cursor-pointer",
                selectedCategory === "ALL"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-muted/80",
              )}
            >
              Semua Menu
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color] duration-150 cursor-pointer",
                  selectedCategory === cat.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground hover:bg-muted/80",
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 animate-pulse rounded-xl bg-muted p-5"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center space-y-2">
              <p className="font-semibold text-foreground">
                Gagal memuat menu dari server
              </p>
              <p className="text-sm text-muted-foreground">
                Pastikan koneksi database Supabase sudah aktif dan
                terkonfigurasi di `.env`.
              </p>
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="rounded-xl bg-muted/60 p-8 text-center">
              <p className="font-medium text-foreground">
                Menu tidak ditemukan
              </p>
              <p className="text-sm text-muted-foreground">
                Coba kata kunci lain atau pilih kategori Semua Menu.
              </p>
            </div>
          ) : (
            <div className="space-y-10">
              {filteredCategories.map((category) => (
                <div key={category.id} className="space-y-4">
                  <div className="flex items-baseline justify-between border-b border-border pb-2">
                    <h3 className="text-lg font-semibold text-foreground">
                      {category.name}
                    </h3>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {category.items.length} menu
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {category.items.map((item) => {
                      const activeVariant =
                        item.variants.length > 0
                          ? (selectedVariants[item.id] ?? item.variants[0])
                          : undefined;
                      const activeGlaze =
                        item.glazes.length > 0
                          ? (selectedGlazes[item.id] ?? item.glazes[0])
                          : undefined;
                      const activeToppings = selectedToppings[item.id] ?? [];
                      const activeAddonNames = selectedAddons[item.id] ?? [];
                      const addonsTotal = item.addons
                        .filter((a) => activeAddonNames.includes(a.name))
                        .reduce((sum, a) => sum + a.price, 0);
                      const displayPrice = item.price + addonsTotal;
                      const isAdded = justAddedId === item.id;

                      return (
                        <article
                          key={item.id}
                          className={cn(
                            "flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-[border-color] duration-150",
                            !item.isAvailable && "opacity-65",
                          )}
                        >
                          <div className="space-y-3">
                            {item.imageUrl && (
                              <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-muted">
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            )}

                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h4 className="font-semibold text-foreground leading-snug">
                                  {item.name}
                                </h4>
                                {item.description && (
                                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 rounded-md bg-accent/25 px-2.5 py-1 text-sm font-bold text-foreground tabular-nums">
                                {formatRupiah(displayPrice)}
                              </span>
                            </div>

                            {item.variants.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs text-muted-foreground">
                                  {category.name.toLowerCase() === "cemilan"
                                    ? "Pilih varian:"
                                    : "Pilih sambal:"}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.variants.map((variant) => (
                                    <button
                                      key={variant}
                                      type="button"
                                      disabled={!item.isAvailable}
                                      onClick={() =>
                                        setSelectedVariants((prev) => ({
                                          ...prev,
                                          [item.id]: variant,
                                        }))
                                      }
                                      className={cn(
                                        "rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color] duration-150 cursor-pointer",
                                        activeVariant === variant
                                          ? "bg-secondary text-secondary-foreground"
                                          : "bg-muted text-foreground hover:bg-muted/80",
                                      )}
                                    >
                                      {variant}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {item.glazes.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs text-muted-foreground">
                                  Pilih glaze:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.glazes.map((glaze) => (
                                    <button
                                      key={glaze}
                                      type="button"
                                      disabled={!item.isAvailable}
                                      onClick={() =>
                                        setSelectedGlazes((prev) => ({
                                          ...prev,
                                          [item.id]: glaze,
                                        }))
                                      }
                                      className={cn(
                                        "rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color] duration-150 cursor-pointer",
                                        activeGlaze === glaze
                                          ? "bg-secondary text-secondary-foreground"
                                          : "bg-muted text-foreground hover:bg-muted/80",
                                      )}
                                    >
                                      {glaze}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {item.toppings.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs text-muted-foreground">
                                  Pilih topping (opsional):
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.toppings.map((topping) => {
                                    const selected =
                                      activeToppings.includes(topping);
                                    return (
                                      <button
                                        key={topping}
                                        type="button"
                                        disabled={!item.isAvailable}
                                        onClick={() =>
                                          toggleTopping(item.id, topping)
                                        }
                                        className={cn(
                                          "rounded-md px-2.5 py-1 text-xs font-medium transition-[background-color,color] duration-150 cursor-pointer",
                                          selected
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted text-foreground hover:bg-muted/80",
                                        )}
                                      >
                                        {topping}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {item.addons.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-xs text-muted-foreground">
                                  {item.addonsMultiSelect
                                    ? "Tambahan / ganti (bisa pilih lebih dari 1):"
                                    : "Tambahan / ganti (opsional, pilih 1):"}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.addons.map((addon) => {
                                    const selected =
                                      activeAddonNames.includes(addon.name);
                                    return (
                                      <button
                                        key={addon.name}
                                        type="button"
                                        disabled={!item.isAvailable}
                                        onClick={() =>
                                          toggleAddon(
                                            item.id,
                                            addon.name,
                                            item.addonsMultiSelect,
                                          )
                                        }
                                        className={cn(
                                          "rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-[background-color,color] duration-150 cursor-pointer",
                                          selected
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted text-foreground hover:bg-muted/80",
                                        )}
                                      >
                                        {addon.name}
                                        {addon.price > 0
                                          ? ` (+${formatRupiah(addon.price)})`
                                          : ""}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between">
                            {!item.isAvailable ? (
                              <span className="text-xs font-medium text-destructive">
                                Stok habis
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Siap dipesan
                              </span>
                            )}

                            <Button
                              size="sm"
                              variant={isAdded ? "secondary" : "default"}
                              disabled={
                                !item.isAvailable ||
                                (storeConfig ? !storeConfig.isOpen : false)
                              }
                              onClick={() => handleAdd(item)}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Ditambah</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Tambah</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {cartItemCount > 0 && (
        <div className="fixed inset-x-0 bottom-3 z-40 px-3 sm:bottom-4 sm:px-4">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-2xl bg-foreground px-4 py-3 text-background shadow-xl sm:gap-4 sm:px-5 sm:py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-background/75 tabular-nums">
                  {cartItemCount} item di keranjang
                </p>
                <p className="text-base font-bold tabular-nums">
                  {formatRupiah(cartTotal)}
                </p>
              </div>
            </div>

            <Button
              variant="accent"
              size="lg"
              onClick={() => setCheckoutOpen(true)}
            >
              Lanjut Pesan
            </Button>
          </div>
        </div>
      )}

      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        storeOpen={storeConfig?.isOpen ?? true}
        storeWhatsapp={storeConfig?.whatsappNumber ?? "087708703059"}
      />
    </div>
  );
}
