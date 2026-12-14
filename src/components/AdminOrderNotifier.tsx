import * as React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Bell, BellRing, Volume2, VolumeX, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { getSupabaseBrowserClient } from '#/lib/supabase/client'
import { getAdminOrders } from '#/server/admin'
import { formatQueueNumber, getTodayJakartaDate } from '#/lib/utils'

const SOUND_PREF_KEY = 'sk-admin-sound-enabled'

interface IncomingAlert {
  id: string
  queueNumber: number
  customerName: string
  fulfillmentType: 'AMBIL_DI_TEMPAT' | 'DIANTAR'
}

let sharedAudioCtx: AudioContext | null = null

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx()
  }
  return sharedAudioCtx
}

function unlockAudioContext() {
  const ctx = getOrCreateAudioContext()
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined)
  }
}

async function playOrderChime() {
  const ctx = getOrCreateAudioContext()
  if (!ctx) return

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }
    const now = ctx.currentTime
    const notes = [
      { freq: 880, start: 0, duration: 0.16 },
      { freq: 1174.66, start: 0.14, duration: 0.28 },
    ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(note.freq, now + note.start)

      gain.gain.setValueAtTime(0.001, now + note.start)
      gain.gain.exponentialRampToValueAtTime(0.24, now + note.start + 0.02)
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + note.start + note.duration,
      )

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + note.start)
      osc.stop(now + note.start + note.duration + 0.02)
    }
  } catch {
    // Ignore autoplay restrictions until user interacts with page
  }
}

async function showSystemNotification(
  title: string,
  options: NotificationOptions,
) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (window.Notification.permission !== 'granted') return

  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready
      await registration.showNotification(title, options)
      return
    } catch {
      // Fall through to Notification constructor if SW is unavailable
    }
  }

  try {
    const notif = new window.Notification(title, options)
    notif.onclick = () => {
      window.focus()
      notif.close()
    }
  } catch {
    // Mobile browsers disallow `new Notification()` without ServiceWorkerRegistration
  }
}

export function usePendingOrdersCount() {
  const fetchOrders = useServerFn(getAdminOrders)
  const { data = [] } = useQuery({
    queryKey: ['admin', 'orders', 'TODAY', 'PENDING'],
    queryFn: () =>
      fetchOrders({
        data: {
          queueDate: getTodayJakartaDate(),
          status: 'PENDING',
        },
      }),
    refetchInterval: 20_000,
  })
  return data
}

export function AdminNotificationControls() {
  const [soundEnabled, setSoundEnabled] = React.useState(true)
  const [notifPermission, setNotifPermission] = React.useState<
    NotificationPermission | 'unsupported'
  >('unsupported')

  React.useEffect(() => {
    const stored = window.localStorage.getItem(SOUND_PREF_KEY)
    if (stored === 'false') {
      setSoundEnabled(false)
    }
    if ('Notification' in window) {
      setNotifPermission(window.Notification.permission)
    }
  }, [])

  function toggleSound() {
    unlockAudioContext()
    setSoundEnabled((prev) => {
      const next = !prev
      window.localStorage.setItem(SOUND_PREF_KEY, String(next))
      if (next) {
        void playOrderChime()
      }
      return next
    })
  }

  async function requestDesktopPermission() {
    unlockAudioContext()
    if (!('Notification' in window)) return
    try {
      const result = await window.Notification.requestPermission()
      setNotifPermission(result)
      if (result === 'granted') {
        await showSystemNotification('Notifikasi Pesanan Aktif', {
          body: 'Anda akan menerima pemberitahuan saat ada pesanan baru masuk.',
          icon: '/favicon.png',
          data: { url: '/admin' },
        })
      }
    } catch {
      // Ignore permission prompt errors
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={
          soundEnabled ? 'Matikan suara notifikasi' : 'Aktifkan suara notifikasi'
        }
        title={soundEnabled ? 'Suara Notifikasi Aktif' : 'Suara Notifikasi Mati'}
        className="h-9 px-2.5"
        onClick={toggleSound}
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4 text-secondary" />
        ) : (
          <VolumeX className="h-4 w-4 text-muted-foreground" />
        )}
        <span className="hidden lg:inline">
          {soundEnabled ? 'Suara' : 'Bisu'}
        </span>
      </Button>

      {notifPermission === 'default' && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Aktifkan notifikasi browser"
          className="h-9 px-2.5"
          onClick={requestDesktopPermission}
        >
          <Bell className="h-4 w-4 text-primary" />
          <span className="hidden lg:inline">Notifikasi</span>
        </Button>
      )}
    </div>
  )
}

export function AdminOrderNotifier() {
  const queryClient = useQueryClient()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const pendingOrders = usePendingOrdersCount()

  const [alerts, setAlerts] = React.useState<IncomingAlert[]>([])
  const initializedRef = React.useRef(false)
  const seenQueueKeysRef = React.useRef<Set<string>>(new Set())

  // Register Service Worker for Android Chrome notifications and unlock AudioContext on first gesture
  React.useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }

    const handleGesture = () => {
      unlockAudioContext()
    }
    window.addEventListener('pointerdown', handleGesture, { passive: true })
    window.addEventListener('keydown', handleGesture, { passive: true })

    return () => {
      window.removeEventListener('pointerdown', handleGesture)
      window.removeEventListener('keydown', handleGesture)
    }
  }, [])

  const triggerAlert = React.useCallback((alert: IncomingAlert) => {
    const dedupeKey = `${getTodayJakartaDate()}:${alert.queueNumber}`
    if (seenQueueKeysRef.current.has(dedupeKey)) return
    seenQueueKeysRef.current.add(dedupeKey)

    setAlerts((prev) => [alert, ...prev].slice(0, 3))

    const soundPref = window.localStorage.getItem(SOUND_PREF_KEY)
    if (soundPref !== 'false') {
      void playOrderChime()
    }
    if ('vibrate' in navigator) {
      navigator.vibrate([180, 90, 180])
    }

    const fulfillmentLabel =
      alert.fulfillmentType === 'DIANTAR' ? 'Diantar' : 'Ambil Di Tempat'
    void showSystemNotification(
      `Pesanan Baru ${formatQueueNumber(alert.queueNumber)}`,
      {
        body: `${alert.customerName} • ${fulfillmentLabel}`,
        icon: '/favicon.png',
        tag: dedupeKey,
        data: { url: '/admin' },
      },
    )
  }, [])

  // Seed seen keys on initial load so existing PENDING orders don't ring on page open
  React.useEffect(() => {
    const today = getTodayJakartaDate()
    if (!initializedRef.current) {
      for (const order of pendingOrders) {
        seenQueueKeysRef.current.add(`${today}:${order.queueNumber}`)
      }
      initializedRef.current = true
      return
    }

    for (const order of pendingOrders) {
      const dedupeKey = `${today}:${order.queueNumber}`
      if (!seenQueueKeysRef.current.has(dedupeKey)) {
        triggerAlert({
          id: order.id,
          queueNumber: order.queueNumber,
          customerName: order.customerName,
          fulfillmentType: order.fulfillmentType,
        })
      }
    }
  }, [pendingOrders, triggerAlert])

  // Instant trigger from Supabase Realtime Broadcast
  React.useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return

    const channel = supabase
      .channel('queue:today')
      .on('broadcast', { event: 'queue-updated' }, ({ payload }) => {
        queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
        if (
          payload &&
          payload.eventType === 'new-order' &&
          typeof payload.queueNumber === 'number'
        ) {
          triggerAlert({
            id: `${Date.now()}-${payload.queueNumber}`,
            queueNumber: payload.queueNumber,
            customerName:
              typeof payload.customerName === 'string'
                ? payload.customerName
                : 'Pelanggan',
            fulfillmentType:
              payload.fulfillmentType === 'DIANTAR'
                ? 'DIANTAR'
                : 'AMBIL_DI_TEMPAT',
          })
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient, triggerAlert])

  function dismissAlert(id: string) {
    setAlerts((prev) => prev.filter((a) => a.id !== id))
  }

  if (alerts.length === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 space-y-2"
    >
      {alerts.map((alert) => (
        <div
          key={alert.id}
          onClick={() => dismissAlert(alert.id)}
          className="flex items-start justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm cursor-pointer transition-[transform,background-color] duration-150 hover:bg-primary/15 active:scale-[0.99]"
        >
          <div className="flex flex-1 min-w-0 items-start gap-2.5">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 space-y-2">
              <p className="font-medium text-foreground">
                Pesanan baru{' '}
                <span className="font-bold text-primary tabular-nums">
                  {formatQueueNumber(alert.queueNumber)}
                </span>{' '}
                dari <span className="font-semibold">{alert.customerName}</span>{' '}
                (
                {alert.fulfillmentType === 'DIANTAR'
                  ? 'Diantar'
                  : 'Ambil Di Tempat'}
                )
              </p>
              {pathname !== '/admin' && (
                <Link
                  to="/admin"
                  onClick={(e) => {
                    e.stopPropagation()
                    dismissAlert(alert.id)
                  }}
                  className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Lihat Pesanan
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={(e) => {
              e.stopPropagation()
              dismissAlert(alert.id)
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
