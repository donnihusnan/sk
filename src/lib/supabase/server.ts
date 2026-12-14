import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { getCookies, setCookie } from '@tanstack/react-start/server'

export function getSupabaseServerClient() {
  const url = process.env.VITE_SUPABASE_URL
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error(
      'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.',
    )
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        const cookies = getCookies()
        return Object.entries(cookies).map(([name, value]) => ({
          name,
          value,
        }))
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          setCookie(name, value, options)
        })
      },
    },
  })
}

export function getSupabaseAdminClient() {
  const url = process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    return null
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export interface QueueBroadcastPayload {
  queueDate: string
  eventType?: 'new-order' | 'status-updated'
  queueNumber?: number
  customerName?: string
  fulfillmentType?: 'AMBIL_DI_TEMPAT' | 'DIANTAR'
}

export async function broadcastQueueUpdate(
  queueDateOrPayload: string | QueueBroadcastPayload,
) {
  const url = process.env.VITE_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY

  if (!url || !key) return

  const payload: QueueBroadcastPayload =
    typeof queueDateOrPayload === 'string'
      ? { queueDate: queueDateOrPayload }
      : queueDateOrPayload

  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    const channel = client.channel('queue:today')
    await channel.httpSend('queue-updated', payload)
    await client.removeChannel(channel)
  } catch (err) {
    console.warn('Realtime broadcast skipped:', err)
  }
}

