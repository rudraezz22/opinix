'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/Auth/AuthProvider'
import { TrashIcon, SendIcon } from '@/components/icons'
import { timeAgo } from '@/lib/utils'

interface Comment {
  id: string
  content: string
  created_at: string
  user_id: string
  author?: {
    id: string
    username: string
    profiles?: { display_name: string | null; avatar_url: string | null } | null
  }
}

interface CommentSectionProps {
  postId: string
  onCommentAdded?: () => void
}

export function CommentSection({ postId, onCommentAdded }: CommentSectionProps) {
  const { user } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function fetchComments() {
    setIsLoading(true)
    setLoadError(null)
    try {
      const res = await fetch(`/api/posts/${postId}/comments`)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setComments(data.data)
    } catch {
      setLoadError('Could not load comments.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchComments()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!newComment.trim()) return

    setIsSubmitting(true)
    setFormError(null)
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setComments((prev) => [...prev, data.data])
      setNewComment('')
      onCommentAdded?.()
    } catch (error) {
      setFormError(
        error instanceof Error && error.message !== 'Failed to fetch'
          ? error.message
          : 'Could not post your comment. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(commentId: string) {
    try {
      const res = await fetch(`/api/posts/${postId}/comments?commentId=${commentId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setComments((prev) => prev.filter((c) => c.id !== commentId))
      onCommentAdded?.()
    } catch {
      setFormError('Could not delete this comment. Please try again.')
    }
  }

  return (
    <div className="space-y-3 border-t border-[#2b2823] px-4 pb-4 pt-3">
      {isLoading ? (
        <div className="flex justify-center py-4" role="status" aria-label="Loading comments">
          <span className="spinner" />
        </div>
      ) : loadError ? (
        <p role="alert" className="py-2 text-center text-sm text-[#c96f5e]">
          {loadError}
        </p>
      ) : comments.length === 0 ? (
        <p className="py-2 text-center text-sm text-[#8b8577]">
          No comments yet. Start the conversation.
        </p>
      ) : (
        comments.map((comment) => {
          const name =
            comment.author?.profiles?.display_name || comment.author?.username || 'User'
          return (
            <div key={comment.id} className="group flex gap-2.5">
              <Link href={`/profile/${comment.author?.username ?? ''}`} className="shrink-0">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#26221b] text-xs font-semibold text-[#d9a441]"
                >
                  {(comment.author?.profiles?.display_name?.[0] ||
                    comment.author?.username?.[0] ||
                    '?'
                  ).toUpperCase()}
                </span>
              </Link>
              <div className="min-w-0 flex-1 rounded-md bg-[#14120f] px-3 py-2">
                <p className="text-xs">
                  <Link
                    href={`/profile/${comment.author?.username ?? ''}`}
                    className="font-medium text-[#d9a441]"
                  >
                    @{comment.author?.username || 'user'}
                  </Link>
                  <span className="ml-2 text-[#6f695e]">{timeAgo(comment.created_at)}</span>
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-[#e9e6df]">
                  {comment.content}
                </p>
              </div>
              {user?.id === comment.user_id && (
                <button
                  type="button"
                  onClick={() => handleDelete(comment.id)}
                  aria-label={`Delete comment by ${name}`}
                  className="self-start rounded p-1 text-[#6f695e] opacity-0 transition-opacity hover:text-[#c96f5e] focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <TrashIcon size={14} />
                </button>
              )}
            </div>
          )
        })
      )}

      {formError && (
        <p role="alert" className="text-xs text-[#c96f5e]">
          {formError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
        <label htmlFor={`comment-input-${postId}`} className="sr-only">
          Write a comment
        </label>
        <input
          id={`comment-input-${postId}`}
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Write a comment..."
          maxLength={1000}
          className="input-field flex-1 !py-2 text-sm"
        />
        <button
          type="submit"
          disabled={isSubmitting || !newComment.trim()}
          aria-label="Post comment"
          className="btn-primary !px-3.5 !py-2"
        >
          {isSubmitting ? (
            <span className="spinner h-4 w-4" aria-hidden="true" />
          ) : (
            <SendIcon size={16} />
          )}
        </button>
      </form>
    </div>
  )
}
