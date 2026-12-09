import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { RefreshCw, UtensilsCrossed } from 'lucide-react'
import { PublicHeader } from '#/components/PublicHeader'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { getTodayQueue } from '#/server/public'
import { formatQueueNumber } from '#/lib/utils'

export const Route = createFileRoute('/antrian')({
  component: QueueBoardPage,
})

const STATUS_LABEL: Record<
  string,
  { label: string; variant: 'muted' | 'accent' | 'default' | 'secondary' }
> = {
  PENDING: { label: 'Menunggu Konfirmasi', variant: 'muted' },
  ACCEPTED: { label: 'Diterima', variant: 'accent' },
  PREPARING: { label: 'Sedang Dimasak', variant: 'default' },
  READY: { label: 'Siap Diambil / Diantar', variant: 'secondary' },
}

function QueueBoardPage() {
  const fetchQueue = useServerFn(getTodayQueue)

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['queue', 'today'],
    queryFn: () => fetchQueue(),
    refetchInterval: 20_000,
  })

  const orders = data?.orders ?? []

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              Antrian Pesanan Hari Ini
            </h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              Tanggal {data?.queueDate ?? '-'} • Diperbarui otomatis secara langsung
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>Segarkan</span>
            </Button>
            <Link
              to="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Pesan Lagi</span>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-muted/60 p-10 text-center space-y-3">
            <p className="text-lg font-semibold text-foreground">
              Belum ada antrian aktif hari ini
            </p>
            <p className="text-sm text-muted-foreground">
              Jadilah yang pertama memesan Paket Ayam Jukut atau Mie Geprek hari ini.
            </p>
            <Link
              to="/"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Lihat Menu
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {orders.map((order) => {
              const statusInfo = STATUS_LABEL[order.status] ?? {
                label: order.status,
                variant: 'muted' as const,
              }

              return (
                <article
                  key={order.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs text-muted-foreground">
                        Nomor Antrian
                      </span>
                      <p className="text-3xl font-bold text-primary tabular-nums">
                        {formatQueueNumber(order.queueNumber)}
                      </p>
                    </div>
                    <Badge variant={statusInfo.variant}>
                      {statusInfo.label}
                    </Badge>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-foreground truncate">
                        {order.customerName}
                      </p>
                      <Badge variant="outline">
                        {order.fulfillmentType === 'DIANTAR'
                          ? 'Diantar'
                          : 'Ambil Di Tempat'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {order.itemsSummary}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

