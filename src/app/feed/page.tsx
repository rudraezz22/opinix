'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AppLayout, EmptyState, ErrorState, SkeletonList } from '@/components/AppLayout'
import { CreatePost } from '@/components/CreatePost'
import { PostCard, type Post } from '@/components/PostCard'
import { NotificationBell } from '@/components/NotificationSystem'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 10

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedType, setFeedType] = useState<'following' | 'all'>('following')
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  // Prevent duplicate concurrent loads for the same page.
  const inFlight = useRef<Set<number>>(new Set())
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const fetchPosts = useCallback(
    async (pageNum: number, append = false) => {
      if (inFlight.current.has(pageNum)) return
      inFlight.current.add(pageNum)

      if (append) setIsLoadingMore(true)
      else {
        setIsLoading(true)
        setLoadError(null)
      }

      try {
        const res = await fetch(`/api/posts?page=${pageNum}&limit=${PAGE_SIZE}&type=${feedType}`)
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.error)

        const newPosts = data.data.posts as Post[]
        setPosts((prev) => {
          if (!append) return newPosts
          const seen = new Set(prev.map((p) => p.id))
          return [...prev, ...newPosts.filter((p) => !seen.has(p.id))]
        })
        setHasMore(pageNum < data.data.pagination.totalPages)
        setPage(pageNum)
        setLoadError(null)
      } catch {
        setLoadError('Could not load the feed. Check your connection and try again.')
      } finally {
        setIsLoading(false)
        setIsLoadingMore(false)
        inFlight.current.delete(pageNum)
      }
    },
    [feedType]
  )

  useEffect(() => {
    setPosts([])
    fetchPosts(1)
  }, [fetchPosts])

  // Infinite scroll with IntersectionObserver.
  useEffect(() => {
    const target = sentinelRef.current
    if (!target || !hasMore || isLoading || isLoadingMore || loadError) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) fetchPosts(page + 1, true)
      },
      { rootMargin: '400px' }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [hasMore, isLoading, isLoadingMore, page, fetchPosts, loadError])

  function handleFeedTypeChange(type: 'following' | 'all') {
    if (type === feedType) return
    inFlight.current.clear()
    setFeedType(type)
  }

  return (
    <AppLayout
      title="Feed"
      subtitle="What people are sharing right now"
      headerAction={<NotificationBell />}
    >
      <CreatePost onPostCreated={() => fetchPosts(1)} />

      <div role="tablist" aria-label="Feed selection" className="flex gap-2">
        {(['following', 'all'] as const).map((type) => (
          <button
            key={type}
            type="button"
            role="tab"
            aria-selected={feedType === type}
            onClick={() => handleFeedTypeChange(type)}
            className={cn(
              'rounded-md border px-4 py-1.5 text-sm font-medium transition-colors',
              feedType === type
                ? 'border-[#d9a441] bg-[#26221b] text-[#f4f1ea]'
                : 'border-[#3a352d] text-[#8b8577] hover:text-[#e9e6df]'
            )}
          >
            {type === 'following' ? 'Following' : 'Discover'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <SkeletonList rows={3} />
      ) : loadError && posts.length === 0 ? (
        <ErrorState message={loadError} onRetry={() => fetchPosts(1)} />
      ) : posts.length === 0 ? (
        <EmptyState
          title={feedType === 'following' ? 'Your following feed is quiet' : 'No posts yet'}
          description={
            feedType === 'following'
              ? 'Follow people from Discover or your matches to see their posts here.'
              : 'Be the first to share something.'
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onUpdate={() => fetchPosts(1)}
                onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              />
            ))}
          </div>

          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-4" aria-live="polite">
              {isLoadingMore && <span className="spinner" aria-label="Loading more posts" />}
            </div>
          )}

          {!hasMore && posts.length > 0 && (
            <p className="py-4 text-center text-sm text-[#6f695e]">You are all caught up.</p>
          )}

          {loadError && posts.length > 0 && (
            <ErrorState message={loadError} onRetry={() => fetchPosts(page + 1, true)} />
          )}
        </>
      )}
    </AppLayout>
  )
}
