'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AppLayout, EmptyState, ErrorState, SkeletonList } from '@/components/AppLayout'
import { PostCard, type Post } from '@/components/PostCard'

const PAGE_SIZE = 10

export default function SavedPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const inFlight = useRef<Set<number>>(new Set())

  const fetchSaved = useCallback(async (pageNum: number, append = false) => {
    if (inFlight.current.has(pageNum)) return
    inFlight.current.add(pageNum)

    if (append) setIsLoadingMore(true)
    else {
      setIsLoading(true)
      setLoadError(null)
    }

    try {
      const res = await fetch(`/api/saved?page=${pageNum}&limit=${PAGE_SIZE}`)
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
    } catch {
      setLoadError('Could not load your saved posts. Check your connection and try again.')
    } finally {
      setIsLoading(false)
      setIsLoadingMore(false)
      inFlight.current.delete(pageNum)
    }
  }, [])

  useEffect(() => {
    fetchSaved(1)
  }, [fetchSaved])

  function handleLoadMore() {
    fetchSaved(page + 1, true)
  }

  return (
    <AppLayout title="Saved" subtitle="Posts you bookmarked">
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => fetchSaved(1)} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          description="Bookmark posts from your feed and they will be collected here."
          action={
            <Link href="/feed" className="btn-secondary">
              Browse the feed
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                className="btn-secondary"
              >
                {isLoadingMore ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </AppLayout>
  )
}
