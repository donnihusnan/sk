import * as React from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import {
  Check,
  ChefHat,
  MessageCircle,
  PackageCheck,
  Power,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { AdminShell } from '#/components/AdminShell'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { ThemedSelect } from '#/components/ui/select'
import { getAdminSession } from '#/server/adminAuth'
import { getStorefrontData } from '#/server/public'
import {
  getAdminOrders,
  toggleStoreStatus,
  updateOrderStatus,
} from '#/server/admin'
import {
  cn,
  formatQueueNumber,
  formatRupiah,
  formatWhatsAppUrl,
  getTodayJakartaDate,
} from '#/lib/utils'

export const Route = createFileRoute('/admin/')({
  beforeLoad: async () => {
    const session = await getAdminSession()
    if (!session) {
      throw redirect({ to: '/admin/login' })
    }
    return { adminUser: session }
  },
  component: AdminOrdersPage,
})

const STATUS_BADGE: Record<
  string,
  {
    label: string
    variant: 'muted' | 'accent' | 'default' | 'secondary' | 'destructive'
  }
> = {
  PENDING: { label: 'Menunggu', variant: 'muted' },
  ACCEPTED: { label: 'Diterima', variant: 'accent' },
  PREPARING: { label: 'Dimasak', variant: 'default' },
  READY: { label: 'Siap', variant: 'secondary' },
  COMPLETED: { label: 'Selesai', variant: 'secondary' },
  CANCELLED: { label: 'Dibatalkan', variant: 'destructive' },
}

function AdminOrdersPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()

  const fetchStorefront = useServerFn(getStorefrontData)
  const fetchOrders = useServerFn(getAdminOrders)
  const updateStatusFn = useServerFn(updateOrderStatus)
  const toggleStoreFn = useServerFn(toggleStoreStatus)

  const [dateScope, setDateScope] = React.useState<'TODAY' | 'ALL'>('TODAY')
  const [statusFilter, setStatusFilter] = React.useState<
    'ALL' | 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED'
  >('ALL')
  const [closedMessage, setClosedMessage] = React.useState('')

  const { data: storefront } = useQuery({
    queryKey: ['storefront'],
    queryFn: () => fetchStorefront(),
  })

  const {
    data: orders = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'orders', dateScope, statusFilter],
    queryFn: () =>
      fetchOrders({
        data: {
          queueDate: dateScope === 'TODAY' ? getTodayJakartaDate() : 'ALL',
          status: statusFilter,
        },
      }),
    refetchInterval: 20_000,
  })

  React.useEffect(() => {
    if (storefront?.storeConfig.closedMessage) {
      setClosedMessage(storefront.storeConfig.closedMessage)
    }
  }, [storefront?.storeConfig.closedMessage])

  const statusMutation = useMutation({
    mutationFn: (vars: {
      orderId: string
      status:
        | 'PENDING'
        | 'ACCEPTED'
        | 'PREPARING'
        | 'READY'
        | 'COMPLETED'
        | 'CANCELLED'
    }) => updateStatusFn({ data: vars }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      queryClient.invalidateQueries({ queryKey: ['queue', 'today'] })
    },
  })

  const storeToggleMutation = useMutation({
    mutationFn: (isOpen: boolean) =>
      toggleStoreFn({
        data: { isOpen, closedMessage: closedMessage.trim() || undefined },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
    },
  })

  const isStoreOpen = storefront?.storeConfig.isOpen ?? true

  return (
    <AdminShell adminEmail={adminUser.email}>
      <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-3 sm:justify-start">
              <h1 className="text-lg font-bold text-foreground sm:text-xl">
                Status Operasional Kedai
              </h1>
              <Badge
                variant={isStoreOpen ? 'secondary' : 'destructive'}
                className="shrink-0 whitespace-nowrap"
              >
                {isStoreOpen ? 'Toko Buka' : 'Toko Tutup'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Saat toko ditutup, pelanggan tidak dapat mengirim pesanan baru dari website.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              placeholder="Pesan saat tutup (opsional)"
              value={closedMessage}
              onChange={(e) => setClosedMessage(e.target.value)}
              className="sm:w-64"
            />
            <Button
              variant={isStoreOpen ? 'destructive' : 'secondary'}
              disabled={storeToggleMutation.isPending}
              onClick={() => storeToggleMutation.mutate(!isStoreOpen)}
            >
              <Power className="h-4 w-4" />
              <span>{isStoreOpen ? 'Tutup Toko' : 'Buka Toko'}</span>
            </Button>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDateScope('TODAY')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer',
                  dateScope === 'TODAY'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground hover:bg-muted/80',
                )}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setDateScope('ALL')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer',
                  dateScope === 'ALL'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground hover:bg-muted/80',
                )}
              >
                Semua Tanggal
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-44">
                <ThemedSelect
                  ariaLabel="Filter status pesanan"
                  value={statusFilter}
                  onValueChange={(val) =>
                    setStatusFilter(val as typeof statusFilter)
                  }
                  options={[
                    { value: 'ALL', label: 'Semua Status' },
                    { value: 'PENDING', label: 'Menunggu' },
                    { value: 'ACCEPTED', label: 'Diterima' },
                    { value: 'PREPARING', label: 'Dimasak' },
                    { value: 'READY', label: 'Siap' },
                    { value: 'COMPLETED', label: 'Selesai' },
                    { value: 'CANCELLED', label: 'Dibatalkan' },
                  ]}
                />
              </div>

              <Button
                variant="outline"
                size="default"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw
                  className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
                />
                <span>Segarkan</span>
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl bg-muted/60 p-10 text-center">
              <p className="font-medium text-foreground">
                Belum ada pesanan untuk filter ini
              </p>
              <p className="text-sm text-muted-foreground">
                Pesanan baru akan muncul secara otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const badge = STATUS_BADGE[order.status] ?? {
                  label: order.status,
                  variant: 'muted' as const,
                }
                const waMessage = `Halo Kak ${order.customerName}, ini dari Sebungkus Kenikmatan terkait pesanan ${formatQueueNumber(order.queueNumber)} (${order.fulfillmentType === 'DIANTAR' ? 'Diantar' : 'Ambil Di Tempat'}) total menu ${formatRupiah(order.totalAmount)}.`

                return (
                  <article
                    key={order.id}
                    className="rounded-xl border border-border bg-card p-5 space-y-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-2xl font-bold text-primary tabular-nums">
                            {formatQueueNumber(order.queueNumber)}
                          </span>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          <Badge variant="outline">
                            {order.fulfillmentType === 'DIANTAR'
                              ? 'Diantar'
                              : 'Ambil Di Tempat'}
                          </Badge>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {order.queueDate}
                          </span>
                        </div>

                        <p className="font-semibold text-foreground">
                          {order.customerName} •{' '}
                          <span className="font-normal text-muted-foreground tabular-nums">
                            {order.customerPhone}
                          </span>
                        </p>

                        {order.deliveryAddress && (
                          <p className="text-xs text-muted-foreground">
                            Alamat: {order.deliveryAddress}
                          </p>
                        )}
                        {order.notes && (
                          <p className="text-xs text-foreground/80">
                            Catatan: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-bold text-foreground tabular-nums">
                          {formatRupiah(order.totalAmount)}
                        </span>
                        <a
                          href={formatWhatsAppUrl(order.customerPhone, waMessage)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-secondary px-3 text-xs font-medium text-secondary-foreground hover:bg-secondary/90"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat WhatsApp</span>
                        </a>
                      </div>
                    </div>

                    <div className="rounded-lg bg-muted/60 p-3 space-y-1">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0">
                            {item.quantity}x {item.itemNameSnapshot}
                            {item.variantSnapshot
                              ? ` (${item.variantSnapshot})`
                              : ''}
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatRupiah(item.unitPriceSnapshot * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                      {order.status === 'PENDING' && (
                        <Button
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              orderId: order.id,
                              status: 'ACCEPTED',
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Terima</span>
                        </Button>
                      )}
                      {(order.status === 'PENDING' ||
                        order.status === 'ACCEPTED') && (
                        <Button
                          size="sm"
                          variant="accent"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              orderId: order.id,
                              status: 'PREPARING',
                            })
                          }
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          <span>Masak</span>
                        </Button>
                      )}
                      {(order.status === 'ACCEPTED' ||
                        order.status === 'PREPARING') && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              orderId: order.id,
                              status: 'READY',
                            })
                          }
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          <span>Siap</span>
                        </Button>
                      )}
                      {order.status !== 'COMPLETED' &&
                        order.status !== 'CANCELLED' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({
                                  orderId: order.id,
                                  status: 'COMPLETED',
                                })
                              }
                            >
                              <span>Selesai</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="border border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive sm:border-transparent"
                              disabled={statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({
                                  orderId: order.id,
                                  status: 'CANCELLED',
                                })
                              }
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Batalkan</span>
                            </Button>
                          </>
                        )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  )
}

