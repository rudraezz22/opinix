'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/Auth/AuthProvider'

export default function ProfileRedirectPage() {
  const { user, profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.push('/auth/login')
      return
    }
    const username = profile?.username || user.user_metadata?.username
    if (username) {
      router.replace(`/profile/${username}`)
    } else if (profile === null) {
      // Profile failed to load; settings can still recover the session state.
      router.replace('/settings')
    }
  }, [user, profile, loading, router])

  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Redirecting to your profile">
      <span className="spinner h-8 w-8" />
    </div>
  )
}
