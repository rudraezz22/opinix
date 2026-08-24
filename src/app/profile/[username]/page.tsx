'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { AppLayout, EmptyState, ErrorState, SkeletonList } from '@/components/AppLayout'
import { FollowButton } from '@/components/FollowButton'
import { PostCard, type Post } from '@/components/PostCard'
import { useAuth } from '@/components/Auth/AuthProvider'
import { MoreHorizontalIcon, FlagIcon, BanIcon } from '@/components/icons'

interface UserData {
  id: string
  username: string
  profiles: {
    display_name: string | null
    bio: string | null
    avatar_url: string | null
    is_public: boolean
  } | null
}

interface FollowUser {
  id: string
  username: string
  profiles?: { display_name: string | null; avatar_url: string | null }[]
}

const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'violence', label: 'Violence or threats' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Something else' },
] as const

export default function UserProfilePage() {
  const params = useParams()
  const router = useRouter()
  const { user: currentUser, profile: currentProfile } = useAuth()
  const username = typeof params.username === 'string' ? params.username : ''

  const [userData, setUserData] = useState<UserData | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [followersCount, setFollowersCount] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showMenu, setShowMenu] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reportReason, setReportReason] = useState('spam')
  const [listType, setListType] = useState<'followers' | 'following' | null>(null)
  const [listUsers, setListUsers] = useState<FollowUser[]>([])

  useEffect(() => {
    if (!username) return

    async function fetchData() {
      setIsLoading(true)
      setError(null)
      try
      {
        const { createClient } = await import('@/lib/supabase/client')
        const supabase = createClient()

        const { data: found, error: userError } = await supabase
          .from('users')
          .select(`
            id, username,
            profiles (display_name, bio, avatar_url, is_public)
          `)
          .eq('username', username)
          .single()

        if (userError || !found) {
          setError('This account does not exist.')
          return
        }

        // Supabase returns to-one relations as arrays; normalize to a single object.
        interface RawUser {
          id: string
          username: string
          profiles: UserData['profiles'] | UserData['profiles'][] | null
        }
        const raw = found as unknown as RawUser
        const rawProfile = Array.isArray(raw.profiles) ? raw.profiles[0] ?? null : raw.profiles
        setUserData({ id: raw.id, username: raw.username, profiles: rawProfile })

        const [postsRes, followsRes] = await Promise.all([
          fetch(`/api/posts?username=${encodeURIComponent(username)}&limit=20`),
          fetch(`/api/follows?username=${encodeURIComponent(username)}`),
        ])

        const postsData = await postsRes.json()
        const followsData = await followsRes.json()

        if (postsRes.ok && postsData.success) setPosts(postsData.data.posts)
        if (followsRes.ok && followsData.success) {
          setFollowersCount(followsData.data.followers_count)
          setFollowingCount(followsData.data.following_count)
          setIsFollowing(followsData.data.is_following)
        }
      } catch {
        setError('Could not load this profile.')
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [username])

  async function openFollowList(type: 'followers' | 'following') {
    if (!userData) return
    setListType(type)
    try {
      const res = await fetch(`/api/follows?username=${encodeURIComponent(userData.username)}&type=${type}`)
      const data = await res.json()
      if (res.ok && data.success) setListUsers(data.data.users)
    } catch {
      setListUsers([])
    }
  }

  async function handleBlock() {
    if (!userData || !window.confirm(`Block @${userData.username}? You will not see each other's content.`)) return
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userData.id }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setShowMenu(false)
      router.push('/feed')
    } catch {
      window.alert('Could not block this user. Please try again.')
    }
  }

  async function submitReport() {
    if (!userData) return
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType: 'user', targetId: userData.id, reason: reportReason }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setShowReport(false)
      setShowMenu(false)
      window.alert('Thank you. This account has been reported for review.')
    } catch {
      window.alert('Could not submit the report. Please try again.')
    }
  }

  if (isLoading) {
    return (
      <AppLayout>
        <div className="card p-6">
          <div className="flex items-center gap-4">
            <div className="skeleton h-20 w-20 rounded-full" aria-hidden="true" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-3 w-24" />
            </div>
          </div>
        </div>
        <SkeletonList rows={2} />
      </AppLayout>
    )
  }

  if (error || !userData) {
    return (
      <AppLayout title="Profile not found">
        <ErrorState message={error ?? 'This profile is unavailable.'} />
        <div className="flex justify-center">
          <Link href="/feed" className="btn-secondary">
            Back to feed
          </Link>
        </div>
      </AppLayout>
    )
  }

  const profile = userData.profiles
  const displayName = profile?.display_name || userData.username
  const isOwnProfile =
    currentProfile?.username === username || currentUser?.id === userData.id

  return (
    <AppLayout>
      <section className="card p-6 md:p-8" aria-label={`${displayName} profile`}>
        <div className="flex flex-col items-start gap-5 md:flex-row md:items-center">
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar_url}
              alt={`${displayName} avatar`}
              width={96}
              height={96}
              className="h-24 w-24 shrink-0 rounded-full border border-[#2b2823] object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-[#26221b] font-display text-3xl font-semibold text-[#d9a441]"
            >
              {displayName.charAt(0).toUpperCase()}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-xl font-semibold md:text-2xl">{displayName}</h1>

              {isOwnProfile ? (
                <Link href="/settings" className="btn-secondary !px-4 !py-1.5 text-xs">
                  Edit profile
                </Link>
              ) : (
                <>
                  <FollowButton
                    username={username}
                    initialFollowing={isFollowing}
                    onToggle={setIsFollowing}
                  />
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMenu((v) => !v)}
                      aria-expanded={showMenu}
                      aria-label={`Options for ${displayName}`}
                      className="rounded-md border border-[#3a352d] p-2 text-[#8b8577] hover:bg-[#242019]"
                    >
                      <MoreHorizontalIcon size={16} />
                    </button>
                    {showMenu && (
                      <div
                        role="menu"
                        className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-[#2b2823] bg-[#1a1815] py-1"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowMenu(false)
                            setShowReport(true)
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-[#242019]"
                        >
                          <FlagIcon size={15} /> Report user
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleBlock}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#c96f5e] hover:bg-[#242019]"
                        >
                          <BanIcon size={15} /> Block user
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <p className="mt-1 text-sm text-[#8b8577]">@{userData.username}</p>
            {profile?.bio && <p className="mt-3 text-sm leading-relaxed">{profile.bio}</p>}

            <ul className="mt-4 flex gap-6 text-sm">
              <li>
                <strong>{posts.length}</strong>{' '}
                <span className="text-[#8b8577]">posts</span>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openFollowList('followers')}
                  className="underline decoration-transparent underline-offset-2 hover:decoration-current"
                >
                  <strong>{followersCount}</strong>{' '}
                  <span className="text-[#8b8577]">followers</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openFollowList('following')}
                  className="underline decoration-transparent underline-offset-2 hover:decoration-current"
                >
                  <strong>{followingCount}</strong>{' '}
                  <span className="text-[#8b8577]">following</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        {showReport && (
          <fieldset className="mt-6 rounded-md border border-[#3a352d] bg-[#14120f] p-4">
            <legend className="px-1 text-sm font-medium">Why are you reporting this account?</legend>
            {REPORT_REASONS.map((reason) => (
              <label key={reason.value} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                <input
                  type="radio"
                  name="report-user"
                  value={reason.value}
                  checked={reportReason === reason.value}
                  onChange={() => setReportReason(reason.value)}
                  className="accent-[#d9a441]"
                />
                {reason.label}
              </label>
            ))}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={submitReport} className="btn-primary !py-1.5 text-xs">
                Submit report
              </button>
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="btn-secondary !py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          </fieldset>
        )}
      </section>

      <h2 className="border-b border-[#2b2823] pb-2 font-display text-base font-semibold">Posts</h2>

      {posts.length === 0 ? (
        <EmptyState title="No posts yet" description={`${displayName} has not posted anything.`} />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))} />
          ))}
        </div>
      )}

      {listType && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={listType === 'followers' ? 'Followers' : 'Following'}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) setListType(null)
          }}
        >
          <div className="max-h-[70vh] w-full max-w-sm overflow-y-auto rounded-lg border border-[#2b2823] bg-[#1a1815] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display font-semibold capitalize">{listType}</h2>
              <button
                type="button"
                onClick={() => setListType(null)}
                aria-label="Close dialog"
                className="rounded p-1 text-[#6f695e] hover:bg-[#242019]"
              >
                ✕
              </button>
            </div>
            {listUsers.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#8b8577]">
                {listType === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
              </p>
            ) : (
              <ul className="space-y-1">
                {listUsers.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/profile/${entry.username}`}
                      onClick={() => setListType(null)}
                      className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-[#242019]"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#26221b] text-xs font-semibold text-[#d9a441]"
                      >
                        {(entry.profiles?.[0]?.display_name?.[0] || entry.username[0]).toUpperCase()}
                      </span>
                      <span className="text-sm">@{entry.username}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  )
}
