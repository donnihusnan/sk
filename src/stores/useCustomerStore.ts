import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MenuAddon } from '#/lib/utils'

export type FulfillmentChoice = 'AMBIL_DI_TEMPAT' | 'DIANTAR'

export interface CartItem {
  key: string
  menuItemId: string
  name: string
  variant?: string
  glaze?: string
  toppings?: string[]
  addons?: MenuAddon[]
  price: number
  quantity: number
  imageUrl?: string | null
}

export interface CustomerProfile {
  nama: string
  nomorTelepon: string
  alamat: string
  preferredFulfillment: FulfillmentChoice
}

export interface LocalOrderHistoryItem {
  orderId: string
  queueNumber: number
  queueDate: string
  totalAmount: number
  fulfillmentType: FulfillmentChoice
  createdAt: string
  itemsSummary: string
}

interface CustomerStoreState {
  cart: CartItem[]
  profile: CustomerProfile
  orderHistory: LocalOrderHistoryItem[]
  addToCart: (item: Omit<CartItem, 'key' | 'quantity'>, quantity?: number) => void
  updateQuantity: (key: string, quantity: number) => void
  removeFromCart: (key: string) => void
  clearCart: () => void
  setProfile: (profile: Partial<CustomerProfile>) => void
  addOrderHistory: (entry: LocalOrderHistoryItem) => void
  clearOrderHistory: () => void
}

export function buildCartItemKey(
  menuItemId: string,
  variant?: string,
  glaze?: string,
  toppings?: string[],
  addons?: MenuAddon[],
): string {
  const sortedToppings = toppings?.length ? [...toppings].sort().join(',') : ''
  const sortedAddons = addons?.length
    ? [...addons]
        .map((a) => a.name)
        .sort()
        .join(',')
    : ''
  return [menuItemId, variant ?? '', glaze ?? '', sortedToppings, sortedAddons].join('::')
}

export const useCustomerStore = create<CustomerStoreState>()(
  persist(
    (set) => ({
      cart: [],
      profile: {
        nama: '',
        nomorTelepon: '',
        alamat: '',
        preferredFulfillment: 'AMBIL_DI_TEMPAT',
      },
      orderHistory: [],
      addToCart: (item, quantity = 1) =>
        set((state) => {
          const normalizedToppings = item.toppings?.length
            ? [...item.toppings].sort()
            : undefined
          const normalizedAddons = item.addons?.length
            ? [...item.addons].sort((a, b) => a.name.localeCompare(b.name))
            : undefined
          const key = buildCartItemKey(
            item.menuItemId,
            item.variant,
            item.glaze,
            normalizedToppings,
            normalizedAddons,
          )
          const existing = state.cart.find((entry) => entry.key === key)
          if (existing) {
            return {
              cart: state.cart.map((entry) =>
                entry.key === key
                  ? { ...entry, quantity: entry.quantity + quantity }
                  : entry,
              ),
            }
          }
          return {
            cart: [
              ...state.cart,
              {
                ...item,
                toppings: normalizedToppings,
                addons: normalizedAddons,
                key,
                quantity,
              },
            ],
          }
        }),
      updateQuantity: (key, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { cart: state.cart.filter((entry) => entry.key !== key) }
          }
          return {
            cart: state.cart.map((entry) =>
              entry.key === key ? { ...entry, quantity } : entry,
            ),
          }
        }),
      removeFromCart: (key) =>
        set((state) => ({
          cart: state.cart.filter((entry) => entry.key !== key),
        })),
      clearCart: () => set({ cart: [] }),
      setProfile: (partial) =>
        set((state) => ({
          profile: { ...state.profile, ...partial },
        })),
      addOrderHistory: (entry) =>
        set((state) => ({
          orderHistory: [entry, ...state.orderHistory].slice(0, 50),
        })),
      clearOrderHistory: () => set({ orderHistory: [] }),
    }),
    {
      name: 'sebungkus-kenikmatan-storage',
    },
  ),
)

