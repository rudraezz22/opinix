'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AppLayout, EmptyState, SkeletonList } from '@/components/AppLayout'
import { SearchIcon, ShieldIcon } from '@/components/icons'
import { cn, timeAgo } from '@/lib/utils'

interface AdminStats {
  totalUsers: number
  totalPosts: number
  totalComments: number
  openReports: number
  totalReports: number
  newUsersThisWeek: number
  suspendedUsers: number
}

interface AdminReport {
  id: string
  target_type: string
  target_id: string
  reason: string
  details: string | null
  status: string
  created_at: string
  content_preview: string | null
  reporter?: { id: string; username: string } | { id: string; username: string }[]
}

interface AdminUser {
  id: string
  username: string
  created_at: string
  is_admin: boolean
  is_suspended: boolean
}

function first<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value
}

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [reports, setReports] = useState<AdminReport[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  const loadAll = useCallback(async (search = '') => {
    setIsLoading(true)
    try {
      const [statsRes, reportsRes, usersRes] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/admin/reports?limit=30'),
        fetch(`/api/admin/users?limit=30${search ? `&q=${encodeURIComponent(search)}` : ''}`),
      ])

      if (statsRes.status === 401 || statsRes.status === 403) {
        setDenied(true)
        return
      }

      const [statsData, reportsData, usersData] = await Promise.all([
        statsRes.json(),
        reportsRes.json(),
        usersRes.json(),
      ])

      if (statsData.success) setStats(statsData.data.stats)
      if (reportsData.success) setReports(reportsData.data.reports)
      if (usersData.success) setUsers(usersData.data.users)
      setDenied(false)
    } catch {
      setActionMessage('Failed to load admin data.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleReportAction(reportId: string, action: 'resolve' | 'dismiss', removeContent = false) {
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportId, action, removeContent }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setReports((prev) =>
        prev.map((report) =>
          report.id === reportId
            ? { ...report, status: action === 'resolve' ? 'resolved' : 'dismissed' }
            : report
        )
      )
      setActionMessage(action === 'resolve' ? 'Report resolved.' : 'Report dismissed.')
    } catch {
      setActionMessage('Action failed.')
    }
  }

  async function handleUserSuspend(user: AdminUser) {
    const action = user.is_suspended ? 'unsuspend' : 'suspend'
    if (
      action === 'suspend' &&
      !window.confirm(`Suspend @${user.username}? They will be signed out and unable to sign in.`)
    ) {
      return
    }
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, action }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setUsers((prev) =>
        prev.map((entry) =>
          entry.id === user.id ? { ...entry, is_suspended: data.data.suspended } : entry
        )
      )
      setActionMessage(`@${user.username} ${data.data.suspended ? 'suspended' : 'reinstated'}.`)
    } catch {
      setActionMessage('Action failed.')
    }
  }

  if (isLoading && !stats && !denied) {
    return (
      <AppLayout title="Admin">
        <SkeletonList rows={3} />
      </AppLayout>
    )
  }

  if (denied) {
    return (
      <AppLayout title="Admin">
        <EmptyState
          title="Access denied"
          description="Your account does not have moderator access."
          action={
            <Link href="/feed" className="btn-secondary">
              Back to feed
            </Link>
          }
        />
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Moderation" subtitle="Platform health and reported content" headerAction={<ShieldIcon size={20} />}>
      {actionMessage && (
        <p role="status" className="rounded-md border border-[#3f5233] bg-[#1a2116] px-4 py-2.5 text-sm text-[#a8c69a]">
          {actionMessage}
        </p>
      )}

      {stats && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Total users', stats.totalUsers],
            ['New this week', stats.newUsersThisWeek],
            ['Posts', stats.totalPosts],
            ['Comments', stats.totalComments],
            ['Open reports', stats.openReports],
            ['Total reports', stats.totalReports],
            ['Suspended users', stats.suspendedUsers],
          ].map(([label, value]) => (
            <div key={String(label)} className="card p-4 text-center">
              <dd className="font-display text-xl font-semibold">{Number(value).toLocaleString()}</dd>
              <dt className="mt-0.5 text-xs text-[#8b8577]">{label}</dt>
            </div>
          ))}
        </dl>
      )}

      <section aria-label="Open reports">
        <h2 className="mb-3 font-display text-base font-semibold">Reports</h2>
        {reports.filter((r) => r.status === 'open').length === 0 ? (
          <p className="card p-6 text-center text-sm text-[#8b8577]">No open reports.</p>
        ) : (
          <ul className="space-y-2">
            {reports
              .filter((r) => r.status === 'open')
              .map((report) => {
                const reporter = first(report.reporter ?? [])
                return (
                  <li key={report.id} className="card p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#8b8577]">
                      <span className="rounded border border-[#3a352d] px-1.5 py-0.5 uppercase tracking-wide">
                        {report.target_type}
                      </span>
                      <span>{report.reason}</span>
                      <span>·</span>
                      <span>by @{reporter?.username ?? 'unknown'}</span>
                      <span>·</span>
                      <span>{timeAgo(report.created_at)}</span>
                    </div>

                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-sm">
                      {report.content_preview}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReportAction(report.id, 'resolve', true)}
                        className="btn-danger !px-3 !py-1 text-xs"
                      >
                        Resolve and remove content
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(report.id, 'resolve')}
                        className="btn-secondary !px-3 !py-1 text-xs"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(report.id, 'dismiss')}
                        className="btn-secondary !px-3 !py-1 text-xs"
                      >
                        Dismiss
                      </button>
                    </div>
                  </li>
                )
              })}
          </ul>
        )}
      </section>

      <section aria-label="User management">
        <h2 className="mb-3 font-display text-base font-semibold">Users</h2>

        <div className="relative mb-3 max-w-sm">
          <label htmlFor="admin-user-search" className="sr-only">
            Search users by username
          </label>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6f695e]">
            <SearchIcon size={16} />
          </span>
          <input
            id="admin-user-search"
            type="search"
            value={userQuery}
            onChange={(event) => {
              setUserQuery(event.target.value)
              void loadAll(event.target.value.trim())
            }}
            placeholder="Filter by username"
            className="input-field !pl-9"
          />
        </div>

        <ul className="card divide-y divide-[#2b2823]">
          {users.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-sm">
                  <Link href={`/profile/${entry.username}`} className="font-medium hover:underline">
                    @{entry.username}
                  </Link>
                  {entry.is_admin && (
                    <span className="rounded border border-[#3a352d] px-1 py-0.5 text-[10px] uppercase text-[#8b8577]">
                      admin
                    </span>
                  )}
                  <span
                    className={cn(
                      'rounded px-1 py-0.5 text-[10px] uppercase',
                      entry.is_suspended
                        ? 'bg-[#2a1714] text-[#e8a89c]'
                        : 'text-transparent'
                    )}
                  >
                    {entry.is_suspended ? 'suspended' : '.'}
                  </span>
                </p>
                <p className="text-xs text-[#6f695e]">Joined {timeAgo(entry.created_at)}</p>
              </div>
              <button
                type="button"
                onClick={() => handleUserSuspend(entry)}
                disabled={entry.is_admin}
                className={cn(
                  '!px-3 !py-1 text-xs',
                  entry.is_suspended ? 'btn-secondary' : 'btn-danger',
                  entry.is_admin && 'cursor-not-allowed opacity-40'
                )}
              >
                {entry.is_suspended ? 'Unsuspend' : 'Suspend'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </AppLayout>
  )
}
