import * as React from 'react'
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ArrowLeft } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { getAdminSession, loginAdmin } from '#/server/adminAuth'

export const Route = createFileRoute('/admin/login')({
  beforeLoad: async () => {
    const session = await getAdminSession()
    if (session) {
      throw redirect({ to: '/admin' })
    }
  },
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const navigate = useNavigate()
  const signInFn = useServerFn(loginAdmin)

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await signInFn({
        data: { email, password },
      })
      await navigate({ to: '/admin' })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal masuk ke dashboard admin.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <img
              src="/favicon.png"
              alt="Logo Sebungkus Kenikmatan"
              className="h-14 w-14 rounded-2xl object-cover shadow-xs"
            />
            <h1 className="text-2xl font-bold text-foreground">
              Masuk Admin Kedai
            </h1>
            <p className="text-sm text-muted-foreground">
              Kelola pesanan masuk, status buka/tutup, menu, dan statistik penjualan Sebungkus Kenikmatan.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="text-sm font-medium">
                Email Admin
              </label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="sebungkus.kenikmatan@admin.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="text-sm font-medium">
                Password
              </label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Memeriksa akun...' : 'Masuk Dashboard'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}

