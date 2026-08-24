'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AppLayout, EmptyState, ErrorState, SkeletonList } from '@/components/AppLayout'
import { cn, timeAgo } from '@/lib/utils'

interface NotificationItem {
  id: string
  type: string
  title: string
  message: string
  is_read: boolean
  created_at: string
  related_user_id: string | null
  related_post_id: string | null
  actor?: { id: string; username: string } | { id: string; username: string }[] | null
}

function hrefFor(notification: NotificationItem): string {
  if (notification.type === 'follow' && notification.actor) {
    const actor = Array.isArray(notification.actor) ? notification.actor[0] : notification.actor
    if (actor?.username) return `/profile/${actor.username}`
  }
  if (notification.related_post_id) return `/post/${notification.related_post_id}`
  return '/notifications'
}

const TYPE_LABELS: Record<string, string> = {
  like: 'Like',
  comment: 'Comment',
  follow: 'New follower',
  match: 'Match',
  dm_request: 'Challenge',
  rare_answer: 'Rare answer',
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const router = useRouter()

  async function fetchNotifications() {
    setIsLoading(true)
    setLoadError(null)
    try {
      const res = await fetch('/api/notifications?limit=50')
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setNotifications(data.data.notifications)
    } catch {
      setLoadError('Could not load notifications. Check your connection and try again.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [])

  async function markAllRead() {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    })
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  async function openNotification(notification: NotificationItem) {
    if (!notification.is_read) {
      void fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: notification.id }),
      })
    }
    router.push(hrefFor(notification))
  }

  const hasUnread = notifications.some((n) => !n.is_read)

  return (
    <AppLayout
      title="Notifications"
      subtitle="Activity related to you"
      headerAction={
        hasUnread ? (
          <button type="button" onClick={markAllRead} className="btn-secondary !px-4 !py-1.5 text-xs">
            Mark all read
          </button>
        ) : null
      }
    >
      {isLoading ? (
        <SkeletonList rows={4} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchNotifications} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="When someone likes your posts, comments, or follows you, it shows up here."
          action={
            <Link href="/feed" className="btn-secondary">
              Go to feed
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <button
                type="button"
                onClick={() => openNotification(notification)}
                className={cn(
                  'w-full rounded-lg border p-4 text-left transition-colors hover:bg-[#242019]',
                  notification.is_read
                    ? 'border-[#2b2823] bg-transparent'
                    : 'border-[#3a352d] bg-[#1e1b16]'
                )}
              >
                <div className="flex items-start gap-3">
                  {!notification.is_read && (
                    <span
                      aria-label="Unread"
                      className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#d9a441]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="rounded border border-[#3a352d] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[#8b8577]">
                        {TYPE_LABELS[notification.type] ?? 'Update'}
                      </span>
                      <span className="font-semibold text-[#f4f1ea]">{notification.title}</span>
                    </p>
                    <p className="mt-1 text-sm text-[#8b8577]">{notification.message}</p>
                    <p className="mt-1 text-xs text-[#6f695e]">
                      {timeAgo(notification.created_at)}
                    </p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </AppLayout>
  )
}
