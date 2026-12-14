import { Link, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Clock, History, MapPin, Phone, UtensilsCrossed } from 'lucide-react'
import { getStorefrontData } from '#/server/public'
import { cn, formatWhatsAppUrl } from '#/lib/utils'

export function PublicHeader() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const fetchStorefront = useServerFn(getStorefrontData)
  const { data } = useQuery({
    queryKey: ['storefront'],
    queryFn: () => fetchStorefront(),
  })
  const storeConfig = data?.storeConfig

  const navItems = [
    { to: '/' as const, label: 'Menu', icon: UtensilsCrossed },
    { to: '/antrian' as const, label: 'Antrian', icon: Clock },
    { to: '/riwayat' as const, label: 'Riwayat', icon: History },
  ]

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/favicon.png"
            alt="Logo Sebungkus Kenikmatan"
            className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-xs"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground sm:text-base">
              Sebungkus Kenikmatan
            </p>
            <p className="hidden truncate text-xs text-muted-foreground sm:flex sm:items-center sm:gap-1">
              <MapPin className="h-3 w-3 shrink-0" />
              Jl. Babakan Jeruk 1 No. 92
            </p>
          </div>
        </Link>

        <nav aria-label="Navigasi desktop" className="hidden sm:flex items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-[background-color,color] duration-150',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-muted',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            )
          })}

          <a
            href={formatWhatsAppUrl('087708703059')}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted md:inline-flex"
          >
            <Phone className="h-3.5 w-3.5 text-secondary" />
            <span>0877 0870 3059</span>
          </a>

          <Link
            to="/admin"
            className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            Admin
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:hidden">
          <a
            href={formatWhatsAppUrl('087708703059')}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp Sebungkus Kenikmatan"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-secondary"
          >
            <Phone className="h-4 w-4" />
          </a>
          <Link
            to="/admin"
            className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Admin
          </Link>
        </div>
      </div>

      <nav
        aria-label="Navigasi mobile"
        className="grid grid-cols-3 border-t border-border/70 bg-background sm:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.to
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-[background-color,color] duration-150',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted',
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </header>

      {storeConfig && !storeConfig.isOpen && (
        <div
          role="status"
          className="w-full bg-destructive text-primary-foreground"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-2.5 text-center text-sm font-medium sm:px-6">
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              {storeConfig.closedMessage ||
                'Maaf, kedai sedang tutup sementara. Silakan cek kembali nanti.'}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
