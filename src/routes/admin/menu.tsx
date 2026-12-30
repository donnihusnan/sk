import * as React from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { AdminShell } from '#/components/AdminShell'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent } from '#/components/ui/dialog'
import { Input } from '#/components/ui/input'
import { ThemedSelect } from '#/components/ui/select'
import { Textarea } from '#/components/ui/textarea'
import { getAdminSession } from '#/server/adminAuth'
import {
  deleteMenuItem,
  getAdminMenu,
  toggleMenuAvailability,
  uploadMenuImage,
  upsertMenuItem,
} from '#/server/admin'
import { formatRupiah, type MenuAddon } from '#/lib/utils'

export const Route = createFileRoute('/admin/menu')({
  beforeLoad: async () => {
    const session = await getAdminSession()
    if (!session) {
      throw redirect({ to: '/admin/login' })
    }
    return { adminUser: session }
  },
  component: AdminMenuPage,
})

interface EditableMenuItem {
  id?: string
  categoryId: string
  name: string
  description: string
  price: string
  imageUrl: string
  variantsText: string
  glazesText: string
  toppingsText: string
  addons: Array<{ name: string; price: string }>
  addonsMultiSelect: boolean
  isAvailable: boolean
  sortOrder: string
}

function AdminMenuPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()

  const fetchMenu = useServerFn(getAdminMenu)
  const upsertFn = useServerFn(upsertMenuItem)
  const toggleAvailFn = useServerFn(toggleMenuAvailability)
  const deleteFn = useServerFn(deleteMenuItem)
  const uploadFn = useServerFn(uploadMenuImage)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'menu'],
    queryFn: () => fetchMenu(),
  })

  const categories = data?.categories ?? []
  const items = data?.items ?? []

  const [search, setSearch] = React.useState('')
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [uploadingImage, setUploadingImage] = React.useState(false)
  const [formState, setFormState] = React.useState<EditableMenuItem>({
    categoryId: '',
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    variantsText: '',
    glazesText: '',
    toppingsText: '',
    addons: [],
    addonsMultiSelect: false,
    isAvailable: true,
    sortOrder: '0',
  })

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.name.toLowerCase().includes(q),
    )
  }, [items, search])

  function openNewDialog() {
    setFormError(null)
    setFormState({
      categoryId: categories[0]?.id ?? '',
      name: '',
      description: '',
      price: '13000',
      imageUrl: '',
      variantsText: '',
      glazesText: '',
      toppingsText: '',
      addons: [],
      addonsMultiSelect: false,
      isAvailable: true,
      sortOrder: String(items.length + 1),
    })
    setDialogOpen(true)
  }

  function openEditDialog(item: (typeof items)[number]) {
    setFormError(null)
    setFormState({
      id: item.id,
      categoryId: item.categoryId,
      name: item.name,
      description: item.description ?? '',
      price: String(item.price),
      imageUrl: item.imageUrl ?? '',
      variantsText: item.variants.join(', '),
      glazesText: item.glazes.join(', '),
      toppingsText: item.toppings.join(', '),
      addons: item.addons.map((a: MenuAddon) => ({
        name: a.name,
        price: String(a.price),
      })),
      addonsMultiSelect: item.addonsMultiSelect,
      isAvailable: item.isAvailable,
      sortOrder: String(item.sortOrder),
    })
    setDialogOpen(true)
  }

  const upsertMutation = useMutation({
    mutationFn: async () => {
      const priceNum = Number.parseInt(formState.price, 10)
      const sortNum = Number.parseInt(formState.sortOrder, 10) || 0
      const variants = formState.variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
      const glazes = formState.glazesText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
      const toppings = formState.toppingsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
      const addons = formState.addons
        .map((a) => ({
          name: a.name.trim(),
          price: Math.max(0, Number.parseInt(a.price, 10) || 0),
        }))
        .filter((a) => a.name.length > 0)

      return upsertFn({
        data: {
          id: formState.id,
          categoryId: formState.categoryId,
          name: formState.name,
          description: formState.description || undefined,
          price: Number.isNaN(priceNum) ? 0 : priceNum,
          imageUrl: formState.imageUrl || undefined,
          variants,
          glazes,
          toppings,
          addons,
          addonsMultiSelect: formState.addonsMultiSelect,
          isAvailable: formState.isAvailable,
          sortOrder: sortNum,
        },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'menu'] })
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
      setDialogOpen(false)
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan menu.')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (vars: { id: string; isAvailable: boolean }) =>
      toggleAvailFn({ data: vars }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'menu'] })
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'menu'] })
      queryClient.invalidateQueries({ queryKey: ['storefront'] })
    },
  })

  async function compressImageToWebp(file: File): Promise<{
    fileName: string
    mimeType: string
    base64: string
  }> {
    const bitmap = await createImageBitmap(file)
    try {
      const maxWidth = 800
      const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1
      const width = Math.round(bitmap.width * scale)
      const height = Math.round(bitmap.height * scale)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Canvas context tidak tersedia.')
      }
      ctx.drawImage(bitmap, 0, 0, width, height)

      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.82),
      )

      const targetBlob = webpBlob ?? file
      const targetMime = webpBlob ? 'image/webp' : file.type
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'menu'
      const targetName = webpBlob ? `${baseName}.webp` : file.name

      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const result = String(reader.result ?? '')
          resolve(result.split(',')[1] ?? '')
        }
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
        reader.readAsDataURL(targetBlob)
      })

      return { fileName: targetName, mimeType: targetMime, base64 }
    } finally {
      bitmap.close()
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingImage(true)
    setFormError(null)
    try {
      const compressed = await compressImageToWebp(file)

      const uploaded = await uploadFn({
        data: compressed,
      })
      setFormState((prev) => ({ ...prev, imageUrl: uploaded.publicUrl }))
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengunggah gambar.',
      )
    } finally {
      setUploadingImage(false)
    }
  }

  return (
    <AdminShell adminEmail={adminUser.email}>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Kelola Menu</h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {items.length} menu aktif di katalog Sebungkus Kenikmatan
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Cari menu atau kategori..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button onClick={openNewDialog} disabled={categories.length === 0}>
              <Plus className="h-4 w-4" />
              <span>Tambah Menu</span>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-border bg-card p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.category.name}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-foreground tabular-nums">
                      {formatRupiah(item.price)}
                    </span>
                  </div>

                  {(item.variants.length > 0 ||
                    item.glazes.length > 0 ||
                    item.toppings.length > 0 ||
                    item.addons.length > 0) && (
                    <div className="space-y-0.5 text-xs text-muted-foreground">
                      {item.variants.length > 0 && (
                        <p>Varian: {item.variants.join(', ')}</p>
                      )}
                      {item.glazes.length > 0 && (
                        <p>Glaze: {item.glazes.join(', ')}</p>
                      )}
                      {item.toppings.length > 0 && (
                        <p>Topping: {item.toppings.join(', ')}</p>
                      )}
                      {item.addons.length > 0 && (
                        <p className="tabular-nums">
                          Tambahan:{' '}
                          {item.addons
                            .map((a) => `${a.name} (+${formatRupiah(a.price)})`)
                            .join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        toggleMutation.mutate({
                          id: item.id,
                          isAvailable: !item.isAvailable,
                        })
                      }
                      className="cursor-pointer"
                    >
                      <Badge
                        variant={item.isAvailable ? 'secondary' : 'destructive'}
                      >
                        {item.isAvailable ? 'Tersedia' : 'Habis'}
                      </Badge>
                    </button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(item)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Hapus ${item.name}`}
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hapus "${item.name}" dari daftar menu?`,
                            )
                          ) {
                            deleteMutation.mutate(item.id)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Menu</th>
                    <th className="px-4 py-3 font-medium">Kategori</th>
                    <th className="px-4 py-3 font-medium">Harga</th>
                    <th className="px-4 py-3 font-medium">Varian</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {item.category.name}
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatRupiah(item.price)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {item.variants.length === 0 &&
                        item.glazes.length === 0 &&
                        item.toppings.length === 0 &&
                        item.addons.length === 0 ? (
                          '—'
                        ) : (
                          <div className="space-y-0.5">
                            {item.variants.length > 0 && (
                              <p>{item.variants.join(', ')}</p>
                            )}
                            {item.glazes.length > 0 && (
                              <p>Glaze: {item.glazes.join(', ')}</p>
                            )}
                            {item.toppings.length > 0 && (
                              <p>Topping: {item.toppings.join(', ')}</p>
                            )}
                            {item.addons.length > 0 && (
                              <p className="tabular-nums">
                                Tambahan:{' '}
                                {item.addons
                                  .map(
                                    (a) =>
                                      `${a.name} (+${formatRupiah(a.price)})`,
                                  )
                                  .join(', ')}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            toggleMutation.mutate({
                              id: item.id,
                              isAvailable: !item.isAvailable,
                            })
                          }
                          className="cursor-pointer"
                        >
                          <Badge
                            variant={item.isAvailable ? 'secondary' : 'destructive'}
                          >
                            {item.isAvailable ? 'Tersedia' : 'Habis'}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => openEditDialog(item)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${item.name}`}
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Hapus "${item.name}" dari daftar menu?`,
                                )
                              ) {
                                deleteMutation.mutate(item.id)
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          title={formState.id ? 'Edit Menu' : 'Tambah Menu Baru'}
          description="Perubahan harga tidak memengaruhi total pesanan yang sudah tercatat."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setFormError(null)
              upsertMutation.mutate()
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="menu-category" className="text-sm font-medium">
                Kategori
              </label>
              <ThemedSelect
                id="menu-category"
                ariaLabel="Kategori menu"
                value={formState.categoryId}
                onValueChange={(val) =>
                  setFormState((p) => ({ ...p, categoryId: val }))
                }
                options={categories.map((cat) => ({
                  value: cat.id,
                  label: cat.name,
                }))}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="menu-name" className="text-sm font-medium">
                  Nama Menu
                </label>
                <Input
                  id="menu-name"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, name: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="menu-price" className="text-sm font-medium">
                  Harga (IDR)
                </label>
                <Input
                  id="menu-price"
                  type="number"
                  min={500}
                  step={500}
                  value={formState.price}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, price: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="menu-variants" className="text-sm font-medium">
                Varian Sambal / Pilihan (pisahkan dengan koma)
              </label>
              <Input
                id="menu-variants"
                placeholder="BBQ, Geprek, Matah, Chili Padi"
                value={formState.variantsText}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, variantsText: e.target.value }))
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="menu-glazes" className="text-sm font-medium">
                  Pilihan Glaze (pisahkan dengan koma)
                </label>
                <Input
                  id="menu-glazes"
                  placeholder="Coklat, Matcha, Tiramisu"
                  value={formState.glazesText}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, glazesText: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="menu-toppings" className="text-sm font-medium">
                  Pilihan Topping (pisahkan dengan koma)
                </label>
                <Input
                  id="menu-toppings"
                  placeholder="Oreo, Keju"
                  value={formState.toppingsText}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, toppingsText: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  Tambahan / Ganti Berbayar (opsional)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFormState((p) => ({
                      ...p,
                      addons: [...p.addons, { name: '', price: '1000' }],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Opsi</span>
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="menu-addons-multi"
                  type="checkbox"
                  checked={formState.addonsMultiSelect}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      addonsMultiSelect: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-primary"
                />
                <label
                  htmlFor="menu-addons-multi"
                  className="text-xs font-medium text-foreground"
                >
                  Boleh pilih lebih dari 1 opsi (jika tidak dicentang, pelanggan hanya pilih maksimal 1)
                </label>
              </div>

              {formState.addons.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada opsi tambahan berbayar untuk menu ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {formState.addons.map((addon, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        placeholder="Nama opsi (mis. Ganti Nasi Daun Jeruk)"
                        value={addon.name}
                        className="min-w-0 flex-1"
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            addons: p.addons.map((a, i) =>
                              i === idx ? { ...a, name: e.target.value } : a,
                            ),
                          }))
                        }
                      />
                      <Input
                        type="number"
                        min={0}
                        step={500}
                        placeholder="1000"
                        className="w-24 shrink-0 tabular-nums"
                        value={addon.price}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            addons: p.addons.map((a, i) =>
                              i === idx ? { ...a, price: e.target.value } : a,
                            ),
                          }))
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Hapus opsi tambahan"
                        className="shrink-0 text-destructive hover:text-destructive"
                        onClick={() =>
                          setFormState((p) => ({
                            ...p,
                            addons: p.addons.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="menu-desc" className="text-sm font-medium">
                Deskripsi (opsional)
              </label>
              <Textarea
                id="menu-desc"
                value={formState.description}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="menu-image-url" className="text-sm font-medium">
                Foto Menu (URL atau Upload)
              </label>
              <div className="flex gap-2">
                <Input
                  id="menu-image-url"
                  placeholder="https://..."
                  value={formState.imageUrl}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, imageUrl: e.target.value }))
                  }
                />
                <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-muted px-3 text-xs font-medium text-foreground hover:bg-muted/80">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingImage ? 'Mengunggah...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleImageUpload}
                    disabled={uploadingImage}
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="menu-available"
                type="checkbox"
                checked={formState.isAvailable}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, isAvailable: e.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              <label htmlFor="menu-available" className="text-sm font-medium">
                Menu tersedia untuk dipesan
              </label>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={upsertMutation.isPending}>
                {upsertMutation.isPending ? 'Menyimpan...' : 'Simpan Menu'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AdminShell>
  )
}

