import { createMiddleware } from '@tanstack/react-start'
import { getSupabaseServerClient } from '#/lib/supabase/server'

export const adminMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    const supabase = getSupabaseServerClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()

    if (error || !user) {
      throw new Error('Unauthorized: silakan login sebagai admin terlebih dahulu.')
    }

    return next({
      context: {
        adminUser: {
          id: user.id,
          email: user.email ?? '',
        },
      },
    })
  },
)

