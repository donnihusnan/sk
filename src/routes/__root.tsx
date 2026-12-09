import * as React from 'react'
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RealtimeQueueSync } from '#/components/RealtimeQueueSync'

import appCss from '../styles.css?url'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: true,
      },
    },
  })
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Sebungkus Kenikmatan — Paket Ayam Jukut & Mie Geprek' },
      {
        name: 'description',
        content:
          'Pesan Paket Ayam Jukut, TOK, Mie Geprek, dan Cemilan dari Sebungkus Kenikmatan Jl. Babakan Jeruk 1 No. 92. Pantau antrian harian secara langsung.',
      },
    ],
    links: [
      { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      { rel: 'apple-touch-icon', href: '/favicon.png' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
      },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  shellComponent: RootDocument,
})

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <p className="text-4xl font-bold text-primary tabular-nums">404</p>
        <h1 className="text-xl font-semibold text-foreground">
          Halaman tidak ditemukan
        </h1>
        <p className="text-sm text-muted-foreground">
          Alamat yang Anda buka tidak tersedia di Sebungkus Kenikmatan.
        </p>
        <Link
          to="/"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Kembali ke Menu
        </Link>
      </div>
    </div>
  )
}

function RootComponent() {
  const [queryClient] = React.useState(() => makeQueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeQueueSync />
      <Outlet />
    </QueryClientProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
