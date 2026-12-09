import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, Trash2 } from "lucide-react";
import { PublicHeader } from "#/components/PublicHeader";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { getOrderStatusesByIds } from "#/server/public";
import { useCustomerStore } from "#/stores/useCustomerStore";
import { formatQueueNumber, formatRupiah } from "#/lib/utils";

export const Route = createFileRoute("/riwayat")({
  component: CustomerHistoryPage,
});

const STATUS_TEXT: Record<string, string> = {
  PENDING: "Menunggu Konfirmasi",
  ACCEPTED: "Diterima",
  PREPARING: "Sedang Dimasak",
  READY: "Siap Diambil / Diantar",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

function CustomerHistoryPage() {
  const fetchStatuses = useServerFn(getOrderStatusesByIds);
  const profile = useCustomerStore((s) => s.profile);
  const orderHistory = useCustomerStore((s) => s.orderHistory);
  const setProfile = useCustomerStore((s) => s.setProfile);
  const clearOrderHistory = useCustomerStore((s) => s.clearOrderHistory);

  const [mounted, setMounted] = React.useState(false);
  const [nama, setNama] = React.useState("");
  const [nomorTelepon, setNomorTelepon] = React.useState("");
  const [alamat, setAlamat] = React.useState("");
  const [savedNotice, setSavedNotice] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setNama(profile.nama);
    setNomorTelepon(profile.nomorTelepon);
    setAlamat(profile.alamat);
  }, [profile]);

  const orderIds = mounted ? orderHistory.map((o) => o.orderId) : [];

  const { data: liveStatuses } = useQuery({
    queryKey: ["history-statuses", orderIds],
    queryFn: () => fetchStatuses({ data: { orderIds } }),
    enabled: mounted && orderIds.length > 0,
  });

  const statusMap = new Map(liveStatuses?.map((s) => [s.id, s.status]) ?? []);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfile({
      nama: nama.trim(),
      nomorTelepon: nomorTelepon.trim(),
      alamat: alamat.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />

      <main className="mx-auto max-w-6xl grid gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12">
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <div>
              <h1 className="text-xl font-bold text-foreground">
                Data Pemesan Tersimpan
              </h1>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="profile-nama" className="text-sm font-medium">
                  Nama
                </label>
                <Input
                  id="profile-nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama lengkap Anda"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-phone" className="text-sm font-medium">
                  Nomor WhatsApp
                </label>
                <Input
                  id="profile-phone"
                  value={nomorTelepon}
                  onChange={(e) => setNomorTelepon(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-alamat" className="text-sm font-medium">
                  Alamat Pengantaran Default
                </label>
                <Textarea
                  id="profile-alamat"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Alamat lengkap untuk pesanan Diantar"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  <span>Simpan Data</span>
                </Button>
                {savedNotice && (
                  <span className="text-xs font-medium text-secondary">
                    Tersimpan di perangkat
                  </span>
                )}
              </div>
            </form>
          </div>
        </section>

        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Riwayat Pesanan Saya
              </h2>
              <p className="text-sm text-muted-foreground">
                Status terbaru disinkronkan otomatis dari dapur.
              </p>
            </div>

            {mounted && orderHistory.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => clearOrderHistory()}
              >
                <Trash2 className="h-4 w-4" />
                <span>Bersihkan</span>
              </Button>
            )}
          </div>

          {!mounted ? (
            <div className="h-36 animate-pulse rounded-xl bg-muted" />
          ) : orderHistory.length === 0 ? (
            <div className="rounded-2xl bg-muted/60 p-8 text-center space-y-3">
              <p className="font-medium text-foreground">
                Belum ada riwayat pesanan di perangkat ini
              </p>
              <Link
                to="/"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Mulai Pesan Menu
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {orderHistory.map((entry) => {
                const liveStatus = statusMap.get(entry.orderId);
                return (
                  <article
                    key={entry.orderId}
                    className="rounded-xl border border-border bg-card p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-lg font-bold text-primary tabular-nums">
                          {formatQueueNumber(entry.queueNumber)}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {entry.queueDate}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          {entry.fulfillmentType === "DIANTAR"
                            ? "Diantar"
                            : "Ambil Di Tempat"}
                        </Badge>
                        {liveStatus && (
                          <Badge
                            variant={
                              liveStatus === "READY" ||
                              liveStatus === "COMPLETED"
                                ? "secondary"
                                : liveStatus === "CANCELLED"
                                  ? "destructive"
                                  : "accent"
                            }
                          >
                            {STATUS_TEXT[liveStatus] ?? liveStatus}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-foreground">
                      {entry.itemsSummary}
                    </p>
                    <p className="text-sm font-semibold text-foreground tabular-nums">
                      {formatRupiah(entry.totalAmount)}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
