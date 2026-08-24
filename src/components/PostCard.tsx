'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/Auth/AuthProvider'
import { CommentSection } from './CommentSection'
import {
  HeartIcon,
  CommentIcon,
  BookmarkIcon,
  TrashIcon,
  MoreHorizontalIcon,
  FlagIcon,
  BanIcon,
} from '@/components/icons'
import { cn, timeAgo } from '@/lib/utils'

export interface Post {
  id: string
  content: string
  image_url: string | null
  author_id: string
  created_at: string
  author?: {
    id: string
    username: string
    profiles?: { display_name: string | null; avatar_url: string | null } | null
  }
  like_count: number
  comment_count: number
  is_liked: boolean
  is_saved?: boolean
}

interface PostCardProps {
  post: Post
  onUpdate?: () => void
  onDelete?: (postId: string) => void
}

const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'violence', label: 'Violence or threats' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Something else' },
] as const

export function PostCard({ post, onUpdate, onDelete }: PostCardProps) {
  const { user } = useAuth()
  const [liked, setLiked] = useState(post.is_liked)
  const [likeCount, setLikeCount] = useState(post.like_count)
  const [saved, setSaved] = useState(Boolean(post.is_saved))
  const [showComments, setShowComments] = useState(false)
  const [isLiking, setIsLiking] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reportReason, setReportReason] = useState('spam')
  const [actionError, setActionError] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const authorName = post.author?.profiles?.display_name || post.author?.username || 'User'
  const username = post.author?.username || 'user'
  const isOwner = user?.id === post.author_id

  useEffect(() => {
    if (!showMenu) return
    function handleClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [showMenu])

  async function handleLike() {
    if (isLiking) return
    setIsLiking(true)

    const prevLiked = liked
    const prevCount = likeCount
    setLiked(!liked)
    setLikeCount(liked ? likeCount - 1 : likeCount + 1)

    try {
      const res = await fetch(`/api/posts/${post.id}/like`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
    } catch {
      setLiked(prevLiked)
      setLikeCount(prevCount)
      setActionError('Could not update like. Please try again.')
    } finally {
      setIsLiking(false)
    }
  }

  async function handleSaveToggle() {
    if (isSaving) return
    setIsSaving(true)

    const prevSaved = saved
    setSaved(!saved)

    try {
      const res = await fetch('/api/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: post.id }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setSaved(data.data.saved)
    } catch {
      setSaved(prevSaved)
      setActionError('Could not save this post. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this post? This cannot be undone.')) return
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      onDelete?.(post.id)
    } catch {
      setActionError('Could not delete this post. Please try again.')
    }
  }

  async function handleReport() {
    setShowMenu(false)
    setShowReport(true)
  }

  async function submitReport() {
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'post',
          targetId: post.id,
          reason: reportReason,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setShowReport(false)
      setActionError(null)
      window.alert('Thank you. This post has been reported for review.')
    } catch {
      setActionError('Could not submit report. Please try again.')
    }
  }

  async function handleBlockAuthor() {
    if (!window.confirm(`Block @${username}? They will no longer be able to interact with you.`)) return
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: post.author_id }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setShowMenu(false)
      onUpdate?.()
    } catch {
      setActionError('Could not block this user. Please try again.')
    }
  }

  return (
    <article className="card overflow-hidden">
      <div className="flex items-center justify-between p-4 pb-3">
        <Link
          href={`/profile/${username}`}
          className="flex min-w-0 items-center gap-3"
          aria-label={`View profile of ${authorName}`}
        >
          {post.author?.profiles?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.author.profiles.avatar_url}
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full border border-[#2b2823] object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26221b] font-display text-sm font-semibold text-[#d9a441]"
            >
              {authorName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#f4f1ea]">
              {authorName}
            </span>
            <span className="block truncate text-xs text-[#8b8577]">
              @{username} · {timeAgo(post.created_at)}
            </span>
          </span>
        </Link>

        {!isOwner && user && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              aria-label="Post options"
              aria-expanded={showMenu}
              className="rounded-md p-2 text-[#8b8577] hover:bg-[#242019]"
            >
              <MoreHorizontalIcon size={18} />
            </button>
            {showMenu && (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-[#2b2823] bg-[#1a1815] py-1 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleReport}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#e9e6df] hover:bg-[#242019]"
                >
                  <FlagIcon size={16} /> Report post
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleBlockAuthor}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#c96f5e] hover:bg-[#242019]"
                >
                  <BanIcon size={16} /> Block @{username}
                </button>
              </div>
            )}
          </div>
        )}

        {isOwner && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              aria-label="Post options"
              aria-expanded={showMenu}
              className="rounded-md p-2 text-[#8b8577] hover:bg-[#242019]"
            >
              <MoreHorizontalIcon size={18} />
            </button>
            {showMenu && (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1 w-40 rounded-md border border-[#2b2823] bg-[#1a1815] py-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDelete}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#c96f5e] hover:bg-[#242019]"
                >
                  <TrashIcon size={16} /> Delete post
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {post.content && (
        <div className="px-4 pb-3">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed md:text-[15px]">
            {post.content}
          </p>
        </div>
      )}

      {post.image_url && (
        <div className="px-4 pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.image_url}
            alt={`Image posted by ${authorName}`}
            loading="lazy"
            className="max-h-[480px] w-full rounded-md border border-[#2b2823] object-cover"
          />
        </div>
      )}

      <div className="flex items-center gap-5 border-t border-[#2b2823] px-4 py-2.5">
        <button
          type="button"
          onClick={handleLike}
          disabled={isLiking}
          aria-pressed={liked}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          className={cn(
            'flex items-center gap-1.5 text-sm transition-colors',
            liked ? 'text-[#d9776b]' : 'text-[#8b8577]'
          )}
        >
          <HeartIcon size={18} filled={liked} />
          <span>{likeCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowComments((v) => !v)}
          aria-expanded={showComments}
          aria-label={showComments ? 'Hide comments' : 'Show comments'}
          className="flex items-center gap-1.5 text-sm text-[#8b8577] transition-colors hover:text-[#e9e6df]"
        >
          <CommentIcon size={18} />
          <span>{post.comment_count}</span>
        </button>

        <button
          type="button"
          onClick={handleSaveToggle}
          disabled={isSaving}
          aria-pressed={saved}
          aria-label={saved ? 'Remove bookmark' : 'Bookmark post'}
          className={cn(
            'ml-auto flex items-center gap-1.5 text-sm transition-colors',
            saved ? 'text-[#d9a441]' : 'text-[#8b8577]'
          )}
        >
          <BookmarkIcon size={18} filled={saved} />
          <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {showComments && (
        <CommentSection postId={post.id} onCommentAdded={() => onUpdate?.()} />
      )}

      {showReport && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Report post"
          className="border-t border-[#2b2823] bg-[#14120f] p-4"
        >
          <p className="mb-3 text-sm font-medium">Why are you reporting this post?</p>
          <fieldset className="space-y-2">
            <legend className="sr-only">Report reason</legend>
            {REPORT_REASONS.map((reason) => (
              <label key={reason.value} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`report-${post.id}`}
                  value={reason.value}
                  checked={reportReason === reason.value}
                  onChange={() => setReportReason(reason.value)}
                  className="accent-[#d9a441]"
                />
                {reason.label}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={submitReport} className="btn-primary flex-1">
              Submit report
            </button>
            <button
              type="button"
              onClick={() => setShowReport(false)}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <p role="alert" className="border-t border-[#2b2823] px-4 py-2.5 text-xs text-[#c96f5e]">
          {actionError}
        </p>
      )}
    </article>
  )
}
