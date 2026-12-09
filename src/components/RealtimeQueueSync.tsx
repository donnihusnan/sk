import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getSupabaseBrowserClient } from '#/lib/supabase/client'

export function RealtimeQueueSync() {
  const queryClient = useQueryClient()

  React.useEffect(() => {
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return

    const channel = supabase
      .channel('queue:today')
      .on('broadcast', { event: 'queue-updated' }, () => {
        queryClient.invalidateQueries({ queryKey: ['queue', 'today'] })
        queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [queryClient])

  return null
}

