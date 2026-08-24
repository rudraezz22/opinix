'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AppLayout, SkeletonList } from '@/components/AppLayout'
import { SearchIcon } from '@/components/icons'

interface UserResult {
  id: string
  username: string
  profiles?: {
    display_name: string | null
    avatar_url: string | null
    bio: string | null
  }[]
}

interface DilemmaResult {
  id: string
  question: string
  choices: string[]
  totalVotes: number
}

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState<UserResult[]>([])
  const [dilemmas, setDilemmas] = useState<DilemmaResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const router = useRouter()

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setUsers([])
      setDilemmas([])
      setIsSearching(false)
      setHasSearched(false)
      setError(null)
      return
    }

    setIsSearching(true)
    const timer = window.setTimeout(async () => {
      // Cancel any in-flight request so results always match the latest query.
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.error)
        setUsers(data.data.users ?? [])
        setDilemmas(data.data.dilemmas ?? [])
        setError(null)
        setHasSearched(true)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError('Search failed. Please try again.')
        setHasSearched(true)
      } finally {
        if (!controller.signal.aborted) setIsSearching(false)
      }
    }, 300)

    return () => window.clearTimeout(timer)
  }, [query])

  return (
    <AppLayout title="Search" subtitle="Find people and dilemmas">
      <div role="search">
        <label htmlFor="search-input" className="sr-only">
          Search users and dilemmas
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6f695e]">
            <SearchIcon size={18} />
          </span>
          <input
            id="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people or dilemma topics..."
            autoComplete="off"
            className="input-field !pl-10"
          />
        </div>
      </div>

      {isSearching && !hasSearched && <SkeletonList rows={2} />}

      {error && (
        <p role="alert" className="text-sm text-[#c96f5e]">
          {error}
        </p>
      )}

      {hasSearched && !isSearching && users.length === 0 && dilemmas.length === 0 && !error && (
        <p className="py-10 text-center text-sm text-[#8b8577]">
          No results for &ldquo;{query}&rdquo;. Try a different spelling.
        </p>
      )}

      {users.length > 0 && (
        <section aria-label="People">
          <h2 className="mb-2 font-display text-base font-semibold">People</h2>
          <ul className="card divide-y divide-[#2b2823]">
            {users.map((result) => {
              const profile = result.profiles?.[0]
              return (
                <li key={result.id}>
                  <Link
                    href={`/profile/${result.username}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-[#242019]"
                  >
                    {profile?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.avatar_url}
                        alt=""
                        width={40}
                        height={40}
                        className="h-10 w-10 rounded-full border border-[#2b2823] object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-[#26221b] text-sm font-semibold text-[#d9a441]"
                      >
                        {(profile?.display_name?.[0] || result.username[0]).toUpperCase()}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[#f4f1ea]">
                        {profile?.display_name || result.username}
                      </span>
                      <span className="block truncate text-xs text-[#8b8577]">
                        @{result.username}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {dilemmas.length > 0 && (
        <section aria-label="Dilemmas">
          <h2 className="mb-2 font-display text-base font-semibold">Dilemmas</h2>
          <ul className="space-y-2">
            {dilemmas.map((dilemma) => (
              <li key={dilemma.id}>
                <button
                  type="button"
                  onClick={() => router.push('/dashboard')}
                  className="card w-full p-4 text-left hover:bg-[#242019]"
                >
                  <p className="text-sm font-medium">{dilemma.question}</p>
                  <p className="mt-1 text-xs text-[#8b8577]">
                    {dilemma.totalVotes.toLocaleString()} answers · {dilemma.choices.length} choices
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppLayout>
  )
}
