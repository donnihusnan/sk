import * as React from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AdminShell } from "#/components/AdminShell";
import { ThemedDateRangePicker } from "#/components/ui/date-range-picker";
import { getAdminSession } from "#/server/adminAuth";
import { getAdminStats } from "#/server/admin";
import { cn, formatRupiah, getTodayJakartaDate } from "#/lib/utils";

export const Route = createFileRoute("/admin/stats")({
  beforeLoad: async () => {
    const session = await getAdminSession();
    if (!session) {
      throw redirect({ to: "/admin/login" });
    }
    return { adminUser: session };
  },
  component: AdminStatsPage,
});

type StatsRange = "today" | "7d" | "30d" | "all" | "custom";

function AdminStatsPage() {
  const { adminUser } = Route.useRouteContext();
  const fetchStats = useServerFn(getAdminStats);

  const today = React.useMemo(() => getTodayJakartaDate(), []);
  const [range, setRange] = React.useState<StatsRange>("today");
  const [customDates, setCustomDates] = React.useState({
    startDate: today,
    endDate: today,
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      "admin",
      "stats",
      range,
      range === "custom" ? customDates.startDate : null,
      range === "custom" ? customDates.endDate : null,
    ],
    queryFn: () =>
      fetchStats({
        data:
          range === "custom"
            ? {
                range: "custom",
                startDate: customDates.startDate,
                endDate: customDates.endDate,
              }
            : { range },
      }),
  });

  return (
    <AdminShell adminEmail={adminUser.email}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Statistik Penjualan
            </h1>
            <p className="text-sm text-muted-foreground">
              Ringkasan omzet menu dan performa penjualan (pesanan batal
              dikecualikan).
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:items-center">
              {(
                [
                  { value: "today", label: "Hari Ini" },
                  { value: "7d", label: "7 Hari" },
                  { value: "30d", label: "30 Hari" },
                  { value: "all", label: "Semua" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRange(opt.value)}
                  className={cn(
                    "rounded-lg px-2 py-2 text-center text-xs font-medium transition-[background-color,color] duration-150 cursor-pointer sm:px-3 sm:text-sm",
                    range === opt.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground hover:bg-muted/80",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRange("custom")}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-[background-color,color] duration-150 cursor-pointer sm:text-sm",
                  range === "custom"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground hover:bg-muted/80",
                  range !== "custom" && "w-full sm:w-auto",
                )}
              >
                Pilih Tanggal
              </button>

              {range === "custom" && (
                <div className="flex-1 sm:flex-none">
                  <ThemedDateRangePicker
                    startDate={customDates.startDate}
                    endDate={customDates.endDate}
                    onChange={setCustomDates}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {isLoading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                <p className="text-sm text-muted-foreground">Total Omzet</p>
                <p className="text-2xl font-bold text-primary tabular-nums">
                  {formatRupiah(data.totalRevenue)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                <p className="text-sm text-muted-foreground">Pesanan Masuk</p>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {data.totalOrders}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {data.cancelledOrders} dibatalkan
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                <p className="text-sm text-muted-foreground">
                  Rata-rata Pesanan
                </p>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatRupiah(data.averageOrderValue)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-5 space-y-1">
                <p className="text-sm text-muted-foreground">
                  Metode Pengambilan
                </p>
                <div className="flex items-center gap-3 text-base font-semibold text-foreground tabular-nums">
                  <span>{data.pickupCount} Ambil</span>
                  <span className="text-muted-foreground font-normal">/</span>
                  <span>{data.deliveryCount} Diantar</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="border-b border-border px-5 py-4">
                <h2 className="font-semibold text-foreground">Menu Terlaris</h2>
              </div>

              {data.topItems.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">
                  Belum ada data penjualan pada rentang waktu ini.
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/60 text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">Nama Menu</th>
                      <th className="px-5 py-3 font-medium text-right">
                        Terjual
                      </th>
                      <th className="px-5 py-3 font-medium text-right">
                        Pendapatan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.topItems.map((item) => (
                      <tr key={item.name}>
                        <td className="px-5 py-3 font-medium text-foreground">
                          {item.name}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums">
                          {item.quantity} porsi
                        </td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">
                          {formatRupiah(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
