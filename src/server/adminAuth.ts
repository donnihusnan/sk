import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { getSupabaseServerClient } from '#/lib/supabase/server'

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
})

export const loginAdmin = createServerFn({ method: 'POST' })
  .validator((data: unknown) => loginSchema.parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email.trim(),
      password: data.password,
    })

    if (error || !authData.user) {
      throw new Error(error?.message || 'Email atau password salah.')
    }

    return {
      id: authData.user.id,
      email: authData.user.email ?? '',
    }
  })

export const logoutAdmin = createServerFn({ method: 'POST' }).handler(
  async () => {
    const supabase = getSupabaseServerClient()
    await supabase.auth.signOut()
    return { ok: true }
  },
)

export const getAdminSession = createServerFn({ method: 'GET' }).handler(
  async () => {
    try {
      const supabase = getSupabaseServerClient()
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (error || !user) {
        return null
      }

      return {
        id: user.id,
        email: user.email ?? '',
      }
    } catch {
      return null
    }
  },
)
