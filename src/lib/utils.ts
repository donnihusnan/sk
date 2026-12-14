import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`
}

export function formatWhatsAppUrl(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`

  if (!message) {
    return `https://wa.me/${normalized}`
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

export function getTodayJakartaDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function formatQueueNumber(num: number): string {
  return `#${String(num).padStart(3, '0')}`
}

export interface MenuAddon {
  name: string
  price: number
}

export function parseMenuAddons(raw: unknown): MenuAddon[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is { name: unknown; price: unknown } =>
        Boolean(item) && typeof item === 'object',
    )
    .map((item) => ({
      name: typeof item.name === 'string' ? item.name.trim() : '',
      price:
        typeof item.price === 'number' && Number.isFinite(item.price)
          ? Math.max(0, Math.round(item.price))
          : 0,
    }))
    .filter((item) => item.name.length > 0)
}

