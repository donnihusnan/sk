import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { prisma } from '#/lib/prisma'
import { broadcastQueueUpdate, getSupabaseAdminClient } from '#/lib/supabase/server'
import { getTodayJakartaDate, parseMenuAddons } from '#/lib/utils'
import { adminMiddleware } from '#/server/adminMiddleware'

const toggleStoreSchema = z.object({
  isOpen: z.boolean(),
  closedMessage: z.string().trim().max(240).optional(),
})

const updateStoreConfigSchema = z.object({
  storeName: z.string().trim().min(2, 'Nama kedai minimal 2 karakter').max(100),
  isOpen: z.boolean(),
  closedMessage: z.string().trim().max(240).optional(),
  openTime: z.string().trim().min(4).max(10),
  closeTime: z.string().trim().min(4).max(10),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(240),
  whatsappNumber: z.string().trim().min(9, 'Nomor WhatsApp minimal 9 digit').max(20),
})

const ordersQuerySchema = z.object({
  queueDate: z.string().optional(),
  status: z
    .enum([
      'ALL',
      'PENDING',
      'ACCEPTED',
      'PREPARING',
      'READY',
      'COMPLETED',
      'CANCELLED',
    ])
    .optional(),
})

const updateOrderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum([
    'PENDING',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'COMPLETED',
    'CANCELLED',
  ]),
})

const upsertMenuItemSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, 'Kategori wajib dipilih'),
  name: z.string().trim().min(2, 'Nama menu minimal 2 karakter').max(100),
  description: z.string().trim().max(300).optional(),
  price: z.number().int().min(500, 'Harga minimal Rp 500'),
  imageUrl: z.string().trim().url().optional().or(z.literal('')),
  variants: z.array(z.string().trim().min(1)).default([]),
  glazes: z.array(z.string().trim().min(1)).default([]),
  toppings: z.array(z.string().trim().min(1)).default([]),
  addons: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        price: z.number().int().min(0),
      }),
    )
    .default([]),
  addonsMultiSelect: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
})

const menuIdSchema = z.object({
  id: z.string().min(1),
})

const toggleAvailabilitySchema = z.object({
  id: z.string().min(1),
  isAvailable: z.boolean(),
})

const uploadImageSchema = z.object({
  fileName: z.string().min(1),
  mimeType: z.string().startsWith('image/'),
  base64: z.string().min(1),
})

const statsSchema = z.object({
  range: z.enum(['today', '7d', '30d', 'all', 'custom']).default('today'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

const upsertCategorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter').max(60),
  sortOrder: z.number().int().min(0).default(0),
})

const categoryIdSchema = z.object({
  id: z.string().min(1),
})

export const toggleStoreStatus = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => toggleStoreSchema.parse(data))
  .handler(async ({ data }) => {
    return prisma.storeConfig.upsert({
      where: { id: 1 },
      update: {
        isOpen: data.isOpen,
        closedMessage: data.closedMessage ?? null,
      },
      create: {
        id: 1,
        storeName: 'Sebungkus Kenikmatan',
        isOpen: data.isOpen,
        closedMessage: data.closedMessage ?? null,
      },
    })
  })

export const updateStoreConfig = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => updateStoreConfigSchema.parse(data))
  .handler(async ({ data }) => {
    return prisma.storeConfig.upsert({
      where: { id: 1 },
      update: {
        storeName: data.storeName,
        isOpen: data.isOpen,
        closedMessage: data.closedMessage || null,
        openTime: data.openTime,
        closeTime: data.closeTime,
        address: data.address,
        whatsappNumber: data.whatsappNumber,
      },
      create: {
        id: 1,
        storeName: data.storeName,
        isOpen: data.isOpen,
        closedMessage: data.closedMessage || null,
        openTime: data.openTime,
        closeTime: data.closeTime,
        address: data.address,
        whatsappNumber: data.whatsappNumber,
      },
    })
  })

export const getAdminOrders = createServerFn({ method: 'GET' })
  .middleware([adminMiddleware])
  .validator((data: unknown) =>
    ordersQuerySchema.parse(data ?? { queueDate: getTodayJakartaDate() }),
  )
  .handler(async ({ data }) => {
    const queueDate = data.queueDate ?? getTodayJakartaDate()
    const whereClause: {
      queueDate?: string
      status?:
        | 'PENDING'
        | 'ACCEPTED'
        | 'PREPARING'
        | 'READY'
        | 'COMPLETED'
        | 'CANCELLED'
    } = {}

    if (queueDate !== 'ALL') {
      whereClause.queueDate = queueDate
    }
    if (data.status && data.status !== 'ALL') {
      whereClause.status = data.status
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      orderBy: [{ queueDate: 'desc' }, { queueNumber: 'desc' }],
      include: {
        items: true,
      },
    })

    return orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    }))
  })

export const updateOrderStatus = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => updateOrderStatusSchema.parse(data))
  .handler(async ({ data }) => {
    const updated = await prisma.order.update({
      where: { id: data.orderId },
      data: { status: data.status },
    })

    await broadcastQueueUpdate({
      queueDate: updated.queueDate,
      eventType: 'status-updated',
      queueNumber: updated.queueNumber,
      customerName: updated.customerName,
      fulfillmentType: updated.fulfillmentType,
    })
    return {
      id: updated.id,
      status: updated.status,
      queueDate: updated.queueDate,
    }
  })

export const getAdminMenu = createServerFn({ method: 'GET' })
  .middleware([adminMiddleware])
  .handler(async () => {
    const [categories, items] = await Promise.all([
      prisma.menuCategory.findMany({
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.menuItem.findMany({
        where: { deletedAt: null },
        orderBy: [{ category: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
        include: {
          category: {
            select: { id: true, name: true },
          },
        },
      }),
    ])

    return {
      categories,
      items: items.map((item) => ({
        ...item,
        addons: parseMenuAddons(item.addons),
      })),
    }
  })

export const upsertMenuItem = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => upsertMenuItemSchema.parse(data))
  .handler(async ({ data }) => {
    const payload = {
      category: { connect: { id: data.categoryId } },
      name: data.name,
      description: data.description || null,
      price: data.price,
      imageUrl: data.imageUrl || null,
      variants: data.variants,
      glazes: data.glazes,
      toppings: data.toppings,
      addons: data.addons,
      addonsMultiSelect: data.addonsMultiSelect,
      isAvailable: data.isAvailable,
      sortOrder: data.sortOrder,
    }

    if (data.id) {
      return prisma.menuItem.update({
        where: { id: data.id },
        data: payload,
      })
    }

    return prisma.menuItem.create({
      data: payload,
    })
  })

export const toggleMenuAvailability = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => toggleAvailabilitySchema.parse(data))
  .handler(async ({ data }) => {
    return prisma.menuItem.update({
      where: { id: data.id },
      data: { isAvailable: data.isAvailable },
    })
  })

export const deleteMenuItem = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => menuIdSchema.parse(data))
  .handler(async ({ data }) => {
    return prisma.menuItem.update({
      where: { id: data.id },
      data: { deletedAt: new Date(), isAvailable: false },
    })
  })

export const uploadMenuImage = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => uploadImageSchema.parse(data))
  .handler(async ({ data }) => {
    const adminClient = getSupabaseAdminClient()
    if (!adminClient) {
      throw new Error(
        'SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi untuk upload gambar.',
      )
    }

    const bucket = 'menu-images'
    const { data: buckets } = await adminClient.storage.listBuckets()
    if (!buckets?.some((b) => b.name === bucket)) {
      await adminClient.storage.createBucket(bucket, { public: true })
    }

    const ext = data.fileName.split('.').pop()?.toLowerCase() || 'jpg'
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const buffer = Buffer.from(data.base64, 'base64')

    const { error: uploadError } = await adminClient.storage
      .from(bucket)
      .upload(safeName, buffer, {
        contentType: data.mimeType,
        cacheControl: '31536000',
        upsert: true,
      })

    if (uploadError) {
      throw new Error(`Gagal upload gambar: ${uploadError.message}`)
    }

    const { data: publicUrlData } = adminClient.storage
      .from(bucket)
      .getPublicUrl(safeName)

    return { publicUrl: publicUrlData.publicUrl }
  })

export const getAdminStats = createServerFn({ method: 'GET' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => statsSchema.parse(data ?? {}))
  .handler(async ({ data }) => {
    const todayStr = getTodayJakartaDate()
    let whereClause: { queueDate?: { gte?: string; lte?: string } } = {}

    if (data.range === 'custom' && data.startDate && data.endDate) {
      const [gte, lte] =
        data.startDate <= data.endDate
          ? [data.startDate, data.endDate]
          : [data.endDate, data.startDate]
      whereClause = { queueDate: { gte, lte } }
    } else if (data.range !== 'all') {
      const daysBack = data.range === 'today' ? 0 : data.range === '7d' ? 6 : 29
      const startDate = new Date(`${todayStr}T00:00:00+07:00`)
      startDate.setDate(startDate.getDate() - daysBack)
      const startStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(startDate)
      whereClause = { queueDate: { gte: startStr, lte: todayStr } }
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        items: true,
      },
    })

    const validOrders = orders.filter((o) => o.status !== 'CANCELLED')
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0)
    const totalOrders = validOrders.length
    const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED').length
    const pickupCount = validOrders.filter(
      (o) => o.fulfillmentType === 'AMBIL_DI_TEMPAT',
    ).length
    const deliveryCount = validOrders.filter(
      (o) => o.fulfillmentType === 'DIANTAR',
    ).length

    const itemTally = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >()
    for (const order of validOrders) {
      for (const item of order.items) {
        const existing = itemTally.get(item.itemNameSnapshot) ?? {
          name: item.itemNameSnapshot,
          quantity: 0,
          revenue: 0,
        }
        existing.quantity += item.quantity
        existing.revenue += item.unitPriceSnapshot * item.quantity
        itemTally.set(item.itemNameSnapshot, existing)
      }
    }

    const topItems = Array.from(itemTally.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 8)

    return {
      range: data.range,
      totalRevenue,
      totalOrders,
      cancelledOrders,
      pickupCount,
      deliveryCount,
      averageOrderValue:
        totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
      topItems,
    }
  })

export const getAdminCategories = createServerFn({ method: 'GET' })
  .middleware([adminMiddleware])
  .handler(async () => {
    const categories = await prisma.menuCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            items: {
              where: { deletedAt: null },
            },
          },
        },
      },
    })

    return categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      sortOrder: cat.sortOrder,
      activeItemCount: cat._count.items,
    }))
  })

export const upsertCategory = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => upsertCategorySchema.parse(data))
  .handler(async ({ data }) => {
    const duplicate = await prisma.menuCategory.findFirst({
      where: {
        name: { equals: data.name, mode: 'insensitive' },
        ...(data.id ? { id: { not: data.id } } : {}),
      },
    })

    if (duplicate) {
      throw new Error(`Kategori "${data.name}" sudah ada.`)
    }

    if (data.id) {
      return prisma.menuCategory.update({
        where: { id: data.id },
        data: { name: data.name, sortOrder: data.sortOrder },
      })
    }

    return prisma.menuCategory.create({
      data: { name: data.name, sortOrder: data.sortOrder },
    })
  })

export const deleteCategory = createServerFn({ method: 'POST' })
  .middleware([adminMiddleware])
  .validator((data: unknown) => categoryIdSchema.parse(data))
  .handler(async ({ data }) => {
    const activeCount = await prisma.menuItem.count({
      where: { categoryId: data.id, deletedAt: null },
    })

    if (activeCount > 0) {
      throw new Error(
        `Kategori tidak dapat dihapus karena masih memiliki ${activeCount} menu aktif.`,
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.menuItem.deleteMany({
        where: { categoryId: data.id, deletedAt: { not: null } },
      })
      await tx.menuCategory.delete({
        where: { id: data.id },
      })
    })

    return { ok: true }
  })
