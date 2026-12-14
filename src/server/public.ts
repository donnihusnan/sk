import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { prisma } from '#/lib/prisma'
import { broadcastQueueUpdate } from '#/lib/supabase/server'
import { getTodayJakartaDate, parseMenuAddons } from '#/lib/utils'

const createOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
    customerPhone: z
      .string()
      .trim()
      .min(9, 'Nomor WhatsApp minimal 9 digit')
      .max(20),
    fulfillmentType: z.enum(['AMBIL_DI_TEMPAT', 'DIANTAR']),
    deliveryAddress: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(300).optional(),
    items: z
      .array(
        z.object({
          menuItemId: z.string().min(1),
          variant: z.string().trim().max(60).optional(),
          glaze: z.string().trim().max(60).optional(),
          toppings: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
          addons: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
          quantity: z.number().int().min(1).max(99),
        }),
      )
      .min(1, 'Keranjang masih kosong'),
  })
  .superRefine((val, ctx) => {
    if (
      val.fulfillmentType === 'DIANTAR' &&
      (!val.deliveryAddress || val.deliveryAddress.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryAddress'],
        message: 'Alamat pengantaran wajib diisi untuk pesanan Diantar.',
      })
    }
  })

const orderIdsSchema = z.object({
  orderIds: z.array(z.string().min(1)).max(50),
})

export const getStorefrontData = createServerFn({ method: 'GET' }).handler(
  async () => {
    const [storeConfig, categories] = await Promise.all([
      prisma.storeConfig.findUnique({ where: { id: 1 } }),
      prisma.menuCategory.findMany({
        orderBy: { sortOrder: 'asc' },
        include: {
          items: {
            where: { deletedAt: null },
            orderBy: { sortOrder: 'asc' },
          },
        },
      }),
    ])

    return {
      storeConfig: storeConfig ?? {
        id: 1,
        storeName: 'Sebungkus Kenikmatan',
        isOpen: true,
        closedMessage: null,
        openTime: '10:00',
        closeTime: '21:00',
        address: 'Jl. Babakan Jeruk 1 No. 92',
        whatsappNumber: '087708703059',
      },
      categories: categories.map((cat) => ({
        ...cat,
        items: cat.items.map((item) => ({
          ...item,
          addons: parseMenuAddons(item.addons),
        })),
      })),
    }
  },
)

export const getTodayQueue = createServerFn({ method: 'GET' }).handler(
  async () => {
    const today = getTodayJakartaDate()
    const orders = await prisma.order.findMany({
      where: {
        queueDate: today,
        status: {
          in: ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'],
        },
      },
      orderBy: { queueNumber: 'asc' },
      select: {
        id: true,
        queueNumber: true,
        queueDate: true,
        customerName: true,
        fulfillmentType: true,
        status: true,
        createdAt: true,
        items: {
          select: {
            itemNameSnapshot: true,
            variantSnapshot: true,
            quantity: true,
          },
        },
      },
    })

    return {
      queueDate: today,
      orders: orders.map((order) => ({
        id: order.id,
        queueNumber: order.queueNumber,
        queueDate: order.queueDate,
        customerName: order.customerName,
        fulfillmentType: order.fulfillmentType,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
        itemsSummary: order.items
          .map((item) =>
            item.variantSnapshot
              ? `${item.quantity}x ${item.itemNameSnapshot} (${item.variantSnapshot})`
              : `${item.quantity}x ${item.itemNameSnapshot}`,
          )
          .join(', '),
      })),
    }
  },
)

export const createOrder = createServerFn({ method: 'POST' })
  .validator((data: unknown) => createOrderSchema.parse(data))
  .handler(async ({ data }) => {
    const today = getTodayJakartaDate()

    const created = await prisma.$transaction(async (tx) => {
      const config = await tx.storeConfig.findUnique({ where: { id: 1 } })
      if (config && !config.isOpen) {
        throw new Error(
          config.closedMessage ||
            'Maaf, Sebungkus Kenikmatan sedang tutup dan belum menerima pesanan.',
        )
      }

      const menuIds = [...new Set(data.items.map((item) => item.menuItemId))]
      const menuItems = await tx.menuItem.findMany({
        where: {
          id: { in: menuIds },
          deletedAt: null,
        },
      })

      const menuMap = new Map(menuItems.map((m) => [m.id, m]))
      let totalAmount = 0

      const orderItemsData = data.items.map((requested) => {
        const menu = menuMap.get(requested.menuItemId)
        if (!menu) {
          throw new Error('Salah satu menu tidak ditemukan.')
        }
        if (!menu.isAvailable) {
          throw new Error(`Menu "${menu.name}" sedang habis.`)
        }
        if (
          menu.variants.length > 0 &&
          requested.variant &&
          !menu.variants.includes(requested.variant)
        ) {
          throw new Error(
            `Varian "${requested.variant}" tidak tersedia untuk "${menu.name}".`,
          )
        }
        if (
          menu.glazes.length > 0 &&
          requested.glaze &&
          !menu.glazes.includes(requested.glaze)
        ) {
          throw new Error(
            `Glaze "${requested.glaze}" tidak tersedia untuk "${menu.name}".`,
          )
        }
        const selectedToppings = [...new Set(requested.toppings ?? [])]
        for (const topping of selectedToppings) {
          if (!menu.toppings.includes(topping)) {
            throw new Error(
              `Topping "${topping}" tidak tersedia untuk "${menu.name}".`,
            )
          }
        }

        const menuAddons = parseMenuAddons(menu.addons)
        const addonMap = new Map(menuAddons.map((a) => [a.name, a]))
        const selectedAddonNames = [...new Set(requested.addons ?? [])]
        if (!menu.addonsMultiSelect && selectedAddonNames.length > 1) {
          throw new Error(
            `Pilih maksimal 1 opsi tambahan untuk "${menu.name}".`,
          )
        }
        let addonsTotal = 0
        const selectedAddonLabels: string[] = []
        for (const addonName of selectedAddonNames) {
          const matched = addonMap.get(addonName)
          if (!matched) {
            throw new Error(
              `Tambahan "${addonName}" tidak tersedia untuk "${menu.name}".`,
            )
          }
          addonsTotal += matched.price
          selectedAddonLabels.push(
            matched.price > 0
              ? `${matched.name} (+Rp ${matched.price.toLocaleString('id-ID')})`
              : matched.name,
          )
        }

        const snapshotParts = [
          requested.variant || null,
          requested.glaze ? `Glaze ${requested.glaze}` : null,
          selectedToppings.length > 0
            ? `Topping ${selectedToppings.join(' & ')}`
            : null,
          ...selectedAddonLabels,
        ].filter((part): part is string => Boolean(part))

        const unitPrice = menu.price + addonsTotal
        const lineTotal = unitPrice * requested.quantity
        totalAmount += lineTotal

        return {
          menuItemId: menu.id,
          itemNameSnapshot: menu.name,
          variantSnapshot:
            snapshotParts.length > 0 ? snapshotParts.join(' • ') : null,
          unitPriceSnapshot: unitPrice,
          quantity: requested.quantity,
        }
      })

      const lastOrder = await tx.order.findFirst({
        where: { queueDate: today },
        orderBy: { queueNumber: 'desc' },
        select: { queueNumber: true },
      })
      const nextQueueNumber = (lastOrder?.queueNumber ?? 0) + 1

      return tx.order.create({
        data: {
          queueNumber: nextQueueNumber,
          queueDate: today,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          fulfillmentType: data.fulfillmentType,
          deliveryAddress:
            data.fulfillmentType === 'DIANTAR'
              ? data.deliveryAddress ?? null
              : null,
          notes: data.notes ?? null,
          status: 'PENDING',
          totalAmount,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: true,
        },
      })
    })

    await broadcastQueueUpdate({
      queueDate: created.queueDate,
      eventType: 'new-order',
      queueNumber: created.queueNumber,
      customerName: created.customerName,
      fulfillmentType: created.fulfillmentType,
    })

    return {
      orderId: created.id,
      queueNumber: created.queueNumber,
      queueDate: created.queueDate,
      totalAmount: created.totalAmount,
      fulfillmentType: created.fulfillmentType,
      createdAt: created.createdAt.toISOString(),
      itemsSummary: created.items
        .map((item) =>
          item.variantSnapshot
            ? `${item.quantity}x ${item.itemNameSnapshot} (${item.variantSnapshot})`
            : `${item.quantity}x ${item.itemNameSnapshot}`,
        )
        .join(', '),
    }
  })

export const getOrderStatusesByIds = createServerFn({ method: 'POST' })
  .validator((data: unknown) => orderIdsSchema.parse(data))
  .handler(async ({ data }) => {
    if (data.orderIds.length === 0) return []

    const orders = await prisma.order.findMany({
      where: { id: { in: data.orderIds } },
      select: {
        id: true,
        queueNumber: true,
        queueDate: true,
        status: true,
        totalAmount: true,
        fulfillmentType: true,
        createdAt: true,
      },
    })

    return orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
    }))
  })
