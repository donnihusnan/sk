import * as React from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Check, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { AdminShell } from '#/components/AdminShell'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent } from '#/components/ui/dialog'
import { Input } from '#/components/ui/input'
import { Textarea } from '#/components/ui/textarea'
import { ThemedTimePicker } from '#/components/ui/time-picker'
import { getAdminSession } from '#/server/adminAuth'
import { getStorefrontData } from '#/server/public'
import {
  deleteCategory,
  getAdminCategories,
  updateStoreConfig,
  upsertCategory,
} from '#/server/admin'

export const Route = createFileRoute('/admin/pengaturan')({
  beforeLoad: async () => {
    const session = await getAdminSession()
    if (!session) {
      throw redirect({ to: '/admin/login' })
    }
    return { adminUser: session }
  },
  component: AdminStoreConfigPage,
})

function AdminStoreConfigPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()

  const fetchStorefront = useServerFn(getStorefrontData)
  const saveConfigFn = useServerFn(updateStoreConfig)
  const fetchCategoriesFn = useServerFn(getAdminCategories)
  const upsertCategoryFn = useServerFn(upsertCategory)
  const deleteCategoryFn = useServerFn(deleteCategory)

  const { data, isLoading } = useQuery({
    queryKey: ['storefront'],
    queryFn: () => fetchStorefront(),
  })

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => fetchCategoriesFn(),
  })

  const [storeName, setStoreName] = React.useState('Sebungkus Kenikmatan')
  const [isOpen, setIsOpen] = React.useState(true)
  const [closedMessage, setClosedMessage] = React.useState('')
  const [openTime, setOpenTime] = React.useState('10:00')
  const [closeTime, setCloseTime] = React.useState('21:00')
  const [address, setAddress] = React.useState('Jl. Babakan Jeruk 1 No. 92')
  const [whatsappNumber, setWhatsappNumber] = React.useState('087708703059')
  const [savedNotice, setSavedNotice] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [categoryDialogOpen, setCategoryDialogOpen] = React.useState(false)
  const [categoryError, setCategoryError] = React.useState<string | null>(null)
  const [categoryForm, setCategoryForm] = React.useState<{
    id?: string
    name: string
    sortOrder: string
  }>({
    name: '',
    sortOrder: '1',
  })

  React.useEffect(() => {
    const cfg = data?.storeConfig
    if (!cfg) return
    setStoreName(cfg.storeName)
    setIsOpen(cfg.isOpen)
    setClosedMessage(cfg.closedMessage ?? '')
    setOpenTime(cfg.openTime)
    setCloseTime(cfg.closeTime)
    setAddress(cfg.address)
    setWhatsappNumber(cfg.whatsappNumber)
  }, [data?.storeConfig])

  const saveMutation = useMutation({
    mutationFn: () =>
      saveConfigFn({
        data: {
          storeName,
          isOpen,
          closedMessage: closedMessage.trim() || undefined,
          openTime,
          closeTime,
          address,
          whatsappNumber,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
      setFormError(null)
      setSavedNotice(true)
      window.setTimeout(() => setSavedNotice(false), 2200)
    },
    onError: (err) => {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan kedai.',
      )
    },
  })

  const upsertCatMutation = useMutation({
    mutationFn: () =>
      upsertCategoryFn({
        data: {
          id: categoryForm.id,
          name: categoryForm.name,
          sortOrder: Number.parseInt(categoryForm.sortOrder, 10) || 0,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'menu'] })
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
      setCategoryDialogOpen(false)
    },
    onError: (err) => {
      setCategoryError(
        err instanceof Error ? err.message : 'Gagal menyimpan kategori.',
      )
    },
  })

  const deleteCatMutation = useMutation({
    mutationFn: (id: string) => deleteCategoryFn({ data: { id } }),
    onSuccess: () => {
      setCategoryError(null)
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'menu'] })
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
    },
    onError: (err) => {
      setCategoryError(
        err instanceof Error ? err.message : 'Gagal menghapus kategori.',
      )
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    saveMutation.mutate()
  }

  function openNewCategory() {
    setCategoryError(null)
    setCategoryForm({
      name: '',
      sortOrder: String(categories.length + 1),
    })
    setCategoryDialogOpen(true)
  }

  function openEditCategory(cat: (typeof categories)[number]) {
    setCategoryError(null)
    setCategoryForm({
      id: cat.id,
      name: cat.name,
      sortOrder: String(cat.sortOrder),
    })
    setCategoryDialogOpen(true)
  }

  return (
    <AdminShell adminEmail={adminUser.email}>
      <div className="mx-auto max-w-2xl space-y-8">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                Pengaturan Kedai
              </h1>
              <p className="text-sm text-muted-foreground">
                Kelola informasi utama, jam operasional, dan kontak WhatsApp toko.
              </p>
            </div>
            <Badge
              variant={isOpen ? 'secondary' : 'destructive'}
              className="shrink-0 whitespace-nowrap"
            >
              {isOpen ? 'Toko Buka' : 'Toko Tutup'}
            </Badge>
          </div>

          {isLoading ? (
            <div className="h-72 animate-pulse rounded-2xl bg-muted" />
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5"
            >
              <div className="space-y-1.5">
                <label htmlFor="cfg-name" className="text-sm font-medium">
                  Nama Kedai
                </label>
                <Input
                  id="cfg-name"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="cfg-open-time" className="text-sm font-medium">
                    Jam Buka (WIB)
                  </label>
                  <ThemedTimePicker
                    id="cfg-open-time"
                    ariaLabel="Jam Buka (WIB)"
                    value={openTime}
                    onChange={setOpenTime}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="cfg-close-time" className="text-sm font-medium">
                    Jam Tutup (WIB)
                  </label>
                  <ThemedTimePicker
                    id="cfg-close-time"
                    ariaLabel="Jam Tutup (WIB)"
                    value={closeTime}
                    onChange={setCloseTime}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cfg-wa" className="text-sm font-medium">
                  Nomor WhatsApp Toko
                </label>
                <Input
                  id="cfg-wa"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="087708703059"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cfg-address" className="text-sm font-medium">
                  Alamat Kedai
                </label>
                <Textarea
                  id="cfg-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Status Toko Buka
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Matikan jika kedai sedang tutup dan belum menerima pesanan.
                    </p>
                  </div>
                  <input
                    id="cfg-is-open"
                    aria-label="Status Toko Buka"
                    type="checkbox"
                    checked={isOpen}
                    onChange={(e) => setIsOpen(e.target.checked)}
                    className="h-5 w-5 accent-secondary cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cfg-closed-msg" className="text-sm font-medium">
                    Pesan Saat Tutup (opsional)
                  </label>
                  <Input
                    id="cfg-closed-msg"
                    placeholder="Contoh: Tutup sementara, buka kembali besok jam 10:00 WIB."
                    value={closedMessage}
                    onChange={(e) => setClosedMessage(e.target.value)}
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

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary">
                    <Check className="h-4 w-4" />
                    <span>Pengaturan kedai tersimpan</span>
                  </span>
                ) : (
                  <span />
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={saveMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                Kategori Menu
              </h2>
              <p className="text-sm text-muted-foreground">
                Tambah, ubah urutan, atau hapus kategori yang belum memiliki menu aktif.
              </p>
            </div>
            <Button size="sm" onClick={openNewCategory}>
              <Plus className="h-4 w-4" />
              <span>Tambah Kategori</span>
            </Button>
          </div>

          {categoryError && !categoryDialogOpen && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {categoryError}
            </p>
          )}

          {categoriesLoading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-muted" />
          ) : categories.length === 0 ? (
            <div className="rounded-2xl bg-muted/60 p-8 text-center text-sm text-muted-foreground">
              Belum ada kategori menu.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-2xl border border-border bg-card">
              {categories.map((cat) => {
                const hasItems = cat.activeItemCount > 0
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          #{cat.sortOrder}
                        </span>
                        <p className="truncate font-medium text-foreground">
                          {cat.name}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {cat.activeItemCount} menu aktif
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditCategory(cat)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus kategori ${cat.name}`}
                        title={
                          hasItems
                            ? `Tidak dapat dihapus (${cat.activeItemCount} menu aktif)`
                            : `Hapus ${cat.name}`
                        }
                        disabled={hasItems || deleteCatMutation.isPending}
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hapus kategori "${cat.name}"?`,
                            )
                          ) {
                            deleteCatMutation.mutate(cat.id)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent
          title={categoryForm.id ? 'Edit Kategori' : 'Tambah Kategori Baru'}
          description="Urutan menentukan posisi kategori pada halaman menu pelanggan."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setCategoryError(null)
              upsertCatMutation.mutate()
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="cat-name" className="text-sm font-medium">
                Nama Kategori
              </label>
              <Input
                id="cat-name"
                placeholder="Contoh: Minuman"
                value={categoryForm.name}
                onChange={(e) =>
                  setCategoryForm((p) => ({ ...p, name: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cat-order" className="text-sm font-medium">
                Urutan Tampil
              </label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                value={categoryForm.sortOrder}
                onChange={(e) =>
                  setCategoryForm((p) => ({ ...p, sortOrder: e.target.value }))
                }
                required
              />
            </div>

            {categoryError && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {categoryError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={upsertCatMutation.isPending}>
                {upsertCatMutation.isPending ? 'Menyimpan...' : 'Simpan Kategori'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  )
}
