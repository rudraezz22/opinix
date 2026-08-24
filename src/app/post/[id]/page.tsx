'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { AppLayout, ErrorState, SkeletonList } from '@/components/AppLayout'
import { PostCard, type Post } from '@/components/PostCard'
import { ArrowLeftIcon } from '@/components/icons'

export default function PostDetailPage() {
  const params = useParams()
  const postId = typeof params.id === 'string' ? params.id : ''
  const [post, setPost] = useState<Post | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPost = useCallback(async () => {
    if (!postId) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/posts/${postId}`)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Post not found')
      setPost(data.data)
    } catch {
      setError('This post does not exist or is unavailable.')
    } finally {
      setIsLoading(false)
    }
  }, [postId])

  useEffect(() => {
    fetchPost()
  }, [fetchPost])

  return (
    <AppLayout>
      <Link
        href="/feed"
        className="inline-flex items-center gap-2 text-sm text-[#8b8577] hover:text-[#e9e6df]"
      >
        <ArrowLeftIcon size={16} /> Back to feed
      </Link>

      {isLoading ? (
        <SkeletonList rows={1} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchPost} />
      ) : post ? (
        <PostCard post={post} onUpdate={fetchPost} onDelete={() => undefined} />
      ) : null}
    </AppLayout>
  )
}
