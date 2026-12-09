import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type FulfillmentChoice = 'AMBIL_DI_TEMPAT' | 'DIANTAR'

export interface CartItem {
  key: string
  menuItemId: string
  name: string
  variant?: string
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

export function buildCartItemKey(menuItemId: string, variant?: string): string {
  return variant ? `${menuItemId}::${variant}` : menuItemId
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
          const key = buildCartItemKey(item.menuItemId, item.variant)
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
            cart: [...state.cart, { ...item, key, quantity }],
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

