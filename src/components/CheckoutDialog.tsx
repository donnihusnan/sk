import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Minus, Plus, Trash2 } from 'lucide-react'
import { Dialog, DialogContent } from '#/components/ui/dialog'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Textarea } from '#/components/ui/textarea'
import { createOrder } from '#/server/public'
import {
  useCustomerStore,
  type FulfillmentChoice,
} from '#/stores/useCustomerStore'
import {
  cn,
  formatQueueNumber,
  formatRupiah,
  formatWhatsAppUrl,
} from '#/lib/utils'

interface CheckoutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  storeOpen: boolean
  storeWhatsapp: string
}

export function CheckoutDialog({
  open,
  onOpenChange,
  storeOpen,
  storeWhatsapp,
}: CheckoutDialogProps) {
  const queryClient = useQueryClient()
  const submitOrderFn = useServerFn(createOrder)

  const cart = useCustomerStore((s) => s.cart)
  const profile = useCustomerStore((s) => s.profile)
  const updateQuantity = useCustomerStore((s) => s.updateQuantity)
  const removeFromCart = useCustomerStore((s) => s.removeFromCart)
  const clearCart = useCustomerStore((s) => s.clearCart)
  const setProfile = useCustomerStore((s) => s.setProfile)
  const addOrderHistory = useCustomerStore((s) => s.addOrderHistory)

  const [nama, setNama] = React.useState(profile.nama)
  const [nomorTelepon, setNomorTelepon] = React.useState(profile.nomorTelepon)
  const [alamat, setAlamat] = React.useState(profile.alamat)
  const [fulfillment, setFulfillment] = React.useState<FulfillmentChoice>(
    profile.preferredFulfillment,
  )
  const [notes, setNotes] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)
  const [successOrder, setSuccessOrder] = React.useState<{
    orderId: string
    queueNumber: number
    totalAmount: number
    fulfillmentType: FulfillmentChoice
  } | null>(null)

  React.useEffect(() => {
    if (open) {
      setNama(profile.nama)
      setNomorTelepon(profile.nomorTelepon)
      setAlamat(profile.alamat)
      setFulfillment(profile.preferredFulfillment)
      setFormError(null)
    }
  }, [open, profile])

  const totalAmount = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  )

  const mutation = useMutation({
    mutationFn: async () => {
      return submitOrderFn({
        data: {
          customerName: nama,
          customerPhone: nomorTelepon,
          fulfillmentType: fulfillment,
          deliveryAddress: fulfillment === 'DIANTAR' ? alamat : undefined,
          notes: notes.trim() || undefined,
          items: cart.map((item) => ({
            menuItemId: item.menuItemId,
            variant: item.variant,
            glaze: item.glaze,
            toppings: item.toppings,
            addons: item.addons?.map((a) => a.name),
            quantity: item.quantity,
          })),
        },
      })
    },
    onSuccess: (result) => {
      setProfile({
        nama: nama.trim(),
        nomorTelepon: nomorTelepon.trim(),
        alamat: alamat.trim(),
        preferredFulfillment: fulfillment,
      })
      addOrderHistory(result)
      clearCart()
      setNotes('')
      setSuccessOrder(result)
      queryClient.invalidateQueries({ queryKey: ['queue', 'today'] })
    },
    onError: (err) => {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim pesanan.',
      )
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    if (!storeOpen) {
      setFormError('Toko sedang tutup dan belum menerima pesanan.')
      return
    }
    if (cart.length === 0) {
      setFormError('Keranjang masih kosong.')
      return
    }
    if (nama.trim().length < 2) {
      setFormError('Isi nama lengkap minimal 2 karakter.')
      return
    }
    if (nomorTelepon.replace(/\D/g, '').length < 9) {
      setFormError('Isi nomor WhatsApp aktif yang valid.')
      return
    }
    if (fulfillment === 'DIANTAR' && alamat.trim().length < 5) {
      setFormError('Alamat pengantaran wajib diisi untuk pesanan Diantar.')
      return
    }

    mutation.mutate()
  }

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setSuccessOrder(null)
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        title={
          successOrder ? 'Pesanan Diterima' : 'Ringkasan Pesanan & Data Pemesan'
        }
        description={
          successOrder
            ? 'Simpan nomor antrian Anda. Pembayaran dilakukan langsung saat pengambilan atau pengantaran.'
            : 'Data nama dan nomor WhatsApp disimpan di perangkat Anda untuk pesanan berikutnya.'
        }
      >
        {successOrder ? (
          <div className="space-y-5">
            <div className="rounded-xl bg-muted p-5 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-10 w-10 text-secondary" />
              <p className="text-sm text-muted-foreground">Nomor Antrian Hari Ini</p>
              <p className="text-4xl font-bold text-primary tabular-nums">
                {formatQueueNumber(successOrder.queueNumber)}
              </p>
              <p className="text-sm font-medium text-foreground tabular-nums">
                Total Menu: {formatRupiah(successOrder.totalAmount)}
              </p>
              {successOrder.fulfillmentType === 'DIANTAR' && (
                <p className="text-xs text-muted-foreground">
                  Ongkir Diantar dikonfirmasi langsung oleh admin via WhatsApp.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                to="/antrian"
                onClick={() => handleClose(false)}
                className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Pantau Antrian Langsung
              </Link>
              <a
                href={formatWhatsAppUrl(
                  storeWhatsapp,
                  `Halo Sebungkus Kenikmatan, saya ${nama} dengan nomor antrian ${formatQueueNumber(successOrder.queueNumber)}.`,
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                Chat WhatsApp Toko
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <p className="rounded-lg bg-muted p-4 text-center text-sm text-muted-foreground">
                  Belum ada menu di keranjang.
                </p>
              ) : (
                cart.map((item) => {
                  const optionSummary = [
                    item.variant || null,
                    item.glaze ? `Glaze ${item.glaze}` : null,
                    item.toppings?.length
                      ? `Topping ${item.toppings.join(' & ')}`
                      : null,
                    ...(item.addons?.map((a) =>
                      a.price > 0
                        ? `${a.name} (+${formatRupiah(a.price)})`
                        : a.name,
                    ) ?? []),
                  ]
                    .filter(Boolean)
                    .join(' • ')

                  return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {optionSummary ? `${optionSummary} • ` : ''}
                        {formatRupiah(item.price)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Kurangi ${item.name}`}
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${item.name}`}
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.name}`}
                        onClick={() => removeFromCart(item.key)}
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  )
                })
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="checkout-nama" className="text-sm font-medium">
                    Nama Pemesan
                  </label>
                  <Input
                    id="checkout-nama"
                    placeholder="Contoh: Budi"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="checkout-phone" className="text-sm font-medium">
                    Nomor WhatsApp
                  </label>
                  <Input
                    id="checkout-phone"
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    value={nomorTelepon}
                    onChange={(e) => setNomorTelepon(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-sm font-medium">Metode Pengambilan</span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'AMBIL_DI_TEMPAT', label: 'Ambil Di Tempat' },
                      { value: 'DIANTAR', label: 'Diantar' },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setFulfillment(option.value)}
                      className={cn(
                        'rounded-lg border px-3 py-2.5 text-sm font-medium transition-[background-color,border-color,color] duration-150 cursor-pointer',
                        fulfillment === option.value
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:bg-muted',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {fulfillment === 'DIANTAR' && (
                <div className="space-y-1.5">
                  <label htmlFor="checkout-alamat" className="text-sm font-medium">
                    Alamat Pengantaran
                  </label>
                  <Textarea
                    id="checkout-alamat"
                    placeholder="Tulis alamat lengkap beserta patokan..."
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Ongkos kirim Diantar dikonfirmasi manual melalui WhatsApp oleh admin.
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="checkout-notes" className="text-sm font-medium">
                  Catatan Tambahan (opsional)
                </label>
                <Input
                  id="checkout-notes"
                  placeholder="Contoh: Sambal dipisah, tidak pakai kol"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div>
                <p className="text-xs text-muted-foreground">Subtotal Menu</p>
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {formatRupiah(totalAmount)}
                </p>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={mutation.isPending || cart.length === 0 || !storeOpen}
              >
                {mutation.isPending ? 'Mengirim...' : 'Kirim Pesanan'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

