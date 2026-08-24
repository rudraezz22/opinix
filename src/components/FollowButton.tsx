'use client'

import { useState } from 'react'

interface FollowButtonProps {
  username: string
  initialFollowing?: boolean
  onToggle?: (following: boolean) => void
}

export function FollowButton({ username, initialFollowing = false, onToggle }: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleToggle() {
    if (isLoading) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/follows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Request failed')
      setFollowing(data.data.following)
      onToggle?.(data.data.following)
    } catch {
      setError('Action failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleToggle}
        disabled={isLoading}
        aria-pressed={following}
        className={`min-w-[110px] ${following ? 'btn-secondary !py-2' : 'btn-primary !py-2'}`}
      >
        {isLoading ? (
          <span className="spinner h-4 w-4" aria-hidden="true" />
        ) : following ? (
          'Unfollow'
        ) : (
          'Follow'
        )}
      </button>
      {error && (
        <span role="alert" className="text-xs text-[#c96f5e]">
          {error}
        </span>
      )}
    </span>
  )
}
