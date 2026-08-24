'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { BellIcon, XIcon } from '@/components/icons'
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
    const actor = Array.isArray(notification.actor)
      ? notification.actor[0]
      : notification.actor
    if (actor?.username) return `/profile/${actor.username}`
    return '/notifications'
  }
  if (notification.related_post_id) return `/post/${notification.related_post_id}`
  return '/notifications'
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const pathname = usePathname()

  const refreshUnread = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications?unread=true&limit=1')
      if (!res.ok) return
      const data = await res.json()
      if (data.success) setUnreadCount(data.data.pagination.total)
    } catch {
      // Silent: the badge is non-critical.
    }
  }, [])

  useEffect(() => {
    refreshUnread()
    const interval = setInterval(refreshUnread, 60000)
    return () => clearInterval(interval)
  }, [refreshUnread, pathname])

  useEffect(() => {
    if (!isOpen) return
    function handleClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [isOpen])

  async function openDropdown() {
    const next = !isOpen
    setIsOpen(next)
    if (!next) return

    setIsLoading(true)
    try {
      const res = await fetch('/api/notifications?limit=10')
      const data = await res.json()
      if (data.success) {
        setItems(data.data.notifications)
        setUnreadCount(data.data.pagination.total)
      }
    } catch {
      // Leave previous items in place.
    } finally {
      setIsLoading(false)
    }
  }

  async function markRead(id: string) {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      })
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
      )
    } catch {
      // Non-critical.
    }
  }

  async function markAllRead() {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })))
      setUnreadCount(0)
    } catch {
      // Non-critical.
    }
  }

  function handleNavigate(notification: NotificationItem) {
    if (!notification.is_read) void markRead(notification.id)
    setIsOpen(false)
    router.push(hrefFor(notification))
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={openDropdown}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        className="relative rounded-md border border-[#3a352d] p-2 text-[#b5aea1] transition-colors hover:bg-[#242019] hover:text-[#e9e6df]"
      >
        <BellIcon size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c96f5e] px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-md border border-[#2b2823] bg-[#1a1815]">
          <div className="flex items-center justify-between border-b border-[#2b2823] px-4 py-2.5">
            <h2 className="text-sm font-semibold">Notifications</h2>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="rounded px-2 py-1 text-xs text-[#8b8577] hover:bg-[#242019] hover:text-[#e9e6df]"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="rounded p-1 text-[#6f695e] hover:bg-[#242019]"
              >
                <XIcon size={14} />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-6" role="status" aria-label="Loading notifications">
                <span className="spinner" />
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#8b8577]">
                No notifications yet.
              </p>
            ) : (
              <ul>
                {items.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => handleNavigate(notification)}
                      className={cn(
                        'w-full px-4 py-3 text-left transition-colors hover:bg-[#242019]',
                        !notification.is_read && 'bg-[#26221b]'
                      )}
                    >
                      <span className="block text-sm font-medium text-[#f4f1ea]">
                        {notification.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#8b8577]">
                        {notification.message}
                      </span>
                      <span className="mt-1 block text-xs text-[#6f695e]">
                        {timeAgo(notification.created_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[#2b2823]">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="block px-4 py-2.5 text-center text-sm text-[#d9a441] hover:bg-[#242019]"
            >
              View all
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
