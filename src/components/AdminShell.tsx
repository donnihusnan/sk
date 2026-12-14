import * as React from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  BarChart3,
  ClipboardList,
  LogOut,
  Settings,
  Store,
  Utensils,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent } from '#/components/ui/dialog'
import {
  AdminNotificationControls,
  AdminOrderNotifier,
  usePendingOrdersCount,
} from '#/components/AdminOrderNotifier'
import { logoutAdmin } from '#/server/adminAuth'
import { cn } from '#/lib/utils'

interface AdminShellProps {
  adminEmail: string
  children: React.ReactNode
}

export function AdminShell({ adminEmail, children }: AdminShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const signOutFn = useServerFn(logoutAdmin)
  const [signingOut, setSigningOut] = React.useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = React.useState(false)
  const pendingOrders = usePendingOrdersCount()
  const pendingCount = pendingOrders.length

  const links = [
    { to: '/admin' as const, label: 'Pesanan', icon: ClipboardList },
    { to: '/admin/menu' as const, label: 'Menu', icon: Utensils },
    { to: '/admin/stats' as const, label: 'Statistik', icon: BarChart3 },
    { to: '/admin/pengaturan' as const, label: 'Pengaturan', icon: Settings },
  ]

  async function handleConfirmLogout() {
    setSigningOut(true)
    try {
      await signOutFn()
      setLogoutDialogOpen(false)
      await navigate({ to: '/admin/login' })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/favicon.png"
              alt="Logo Sebungkus Kenikmatan"
              className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                Admin Kedai
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {adminEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <nav aria-label="Navigasi admin desktop" className="hidden sm:flex items-center gap-1.5">
              {links.map((item) => {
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
                    {item.to === '/admin' && pendingCount > 0 && (
                      <span
                        className={cn(
                          'ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums',
                          active
                            ? 'bg-primary-foreground text-primary'
                            : 'bg-primary text-primary-foreground',
                        )}
                      >
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>

            <AdminNotificationControls />

            <Link
              to="/"
              aria-label="Kembali ke Toko"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-[background-color] duration-150 hover:bg-muted"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Toko</span>
            </Link>

            <Button
              variant="outline"
              size="sm"
              aria-label="Keluar dari Admin"
              className="h-9 px-2.5"
              onClick={() => setLogoutDialogOpen(true)}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Keluar</span>
            </Button>
          </div>
        </div>

        <nav
          aria-label="Navigasi admin mobile"
          className="grid grid-cols-4 border-t border-border/70 bg-card sm:hidden"
        >
          {links.map((item) => {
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
                {item.to === '/admin' && pendingCount > 0 && (
                  <span
                    className={cn(
                      'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums',
                      active
                        ? 'bg-primary-foreground text-primary'
                        : 'bg-primary text-primary-foreground',
                    )}
                  >
                    {pendingCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </header>

      <AdminOrderNotifier />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent
          title="Keluar dari Admin?"
          description="Anda harus masuk kembali dengan email dan password admin untuk mengelola pesanan dan menu."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={signingOut}
              onClick={() => setLogoutDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={signingOut}
              onClick={handleConfirmLogout}
            >
              {signingOut ? 'Keluar...' : 'Ya, Keluar'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
