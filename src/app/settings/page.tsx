'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AppLayout, ErrorState } from '@/components/AppLayout'
import { ProfileCustomizer } from '@/components/ProfileCustomizer'
import { useAuth } from '@/components/Auth/AuthProvider'
import { CameraIcon, TrashIcon } from '@/components/icons'

interface SettingsProfile {
  id: string
  username: string
  created_at: string
  profiles: {
    display_name: string | null
    bio: string | null
    avatar_url: string | null
    theme: string
    primary_color: string
    font_family: string
    profile_effect: string
    is_public: boolean
    show_compatibility: boolean
    allow_dms: boolean
  }
}

interface BlockedUser {
  id: string
  blocked?: { id: string; username: string } | { id: string; username: string }[]
}

function first<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value
}

export default function SettingsPage() {
  const { user, signOut, refreshProfile } = useAuth()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [profile, setProfile] = useState<SettingsProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [usernameValue, setUsernameValue] = useState('')
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([])
  const [deleteConfirm, setDeleteConfirm] = useState('')

  useEffect(() => {
    async function load() {
      if (!user) return
      try {
        const res = await fetch('/api/users/me')
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.error)

        const me = data.data as SettingsProfile
        setProfile(me)
        setDisplayName(me.profiles?.display_name ?? '')
        setBio(me.profiles?.bio ?? '')
        setUsernameValue(me.username ?? '')

        const blockedRes = await fetch('/api/blocks')
        const blockedData = await blockedRes.json()
        if (blockedRes.ok && blockedData.success) {
          setBlockedUsers(blockedData.data.blockedUsers)
        }
      } catch {
        setLoadError('Could not load your settings. Check your connection and try again.')
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [user])

  function flash(type: 'success' | 'error', text: string) {
    setMessage({ type, text })
    window.setTimeout(() => setMessage(null), 3500)
  }

  async function saveProfile(updates: Record<string, unknown>) {
    try {
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save')

      setProfile(data.data)
      flash('success', 'Changes saved')
      await refreshProfile()
    } catch (error) {
      flash(
        'error',
        error instanceof Error && !['Failed to fetch'].includes(error.message)
          ? error.message
          : 'Could not save changes. Please try again.'
      )
    }
  }

  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      flash('error', 'Image must be under 5MB')
      return
    }

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('bucket', 'avatars')

      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed')

      await saveProfile({ avatar_url: data.data.url })
    } catch (error) {
      flash(
        'error',
        error instanceof Error ? error.message : 'Image upload failed. Please try again.'
      )
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleUnblock(userId: string) {
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      setBlockedUsers((prev) =>
        prev.filter((b) => first(b.blocked ?? [])?.id !== userId)
      )
      flash('success', 'User unblocked')
    } catch {
      flash('error', 'Could not unblock this user. Please try again.')
    }
  }

  async function handleDeleteAccount() {
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: deleteConfirm }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Deletion failed')
      await signOut()
      router.push('/')
    } catch (error) {
      flash(
        'error',
        error instanceof Error && error.message !== 'Type DELETE to confirm account deletion'
          ? error.message
          : 'Type DELETE to confirm account deletion'
      )
    }
  }

  async function handleSignOut() {
    await signOut()
    router.push('/')
  }

  if (isLoading || !user) {
    return (
      <AppLayout title="Settings">
        <div className="flex justify-center py-16" role="status" aria-label="Loading settings">
          <span className="spinner h-8 w-8" />
        </div>
      </AppLayout>
    )
  }

  if (loadError || !profile) {
    return (
      <AppLayout title="Settings">
        <ErrorState message={loadError ?? 'Settings unavailable'} onRetry={() => router.refresh()} />
      </AppLayout>
    )
  }

  const p = profile.profiles

  return (
    <AppLayout title="Settings" subtitle="Manage your account and preferences">
      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`rounded-md border px-4 py-3 text-sm ${
            message.type === 'error'
              ? 'border-[#7c3329] bg-[#2a1714] text-[#e8a89c]'
              : 'border-[#3f5233] bg-[#1a2116] text-[#a8c69a]'
          }`}
        >
          {message.text}
        </div>
      )}

      <section className="card space-y-4 p-6" aria-label="Profile photo">
        <h2 className="font-display text-base font-semibold">Profile photo</h2>
        <div className="flex items-center gap-4">
          <span className="relative inline-block">
            {p.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.avatar_url}
                alt="Your current avatar"
                width={80}
                height={80}
                className="h-20 w-20 rounded-full border border-[#2b2823] object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-full bg-[#26221b] font-display text-2xl font-semibold text-[#d9a441]"
              >
                {(p.display_name?.[0] || profile.username[0] || '?').toUpperCase()}
              </span>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              aria-label="Change profile photo"
              className="absolute -bottom-1 -right-1 rounded-full border border-[#2b2823] bg-[#26221b] p-2 text-[#d9a441]"
            >
              {isUploading ? <span className="spinner h-3.5 w-3.5" /> : <CameraIcon size={14} />}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{p.display_name || profile.username}</p>
            <p className="text-sm text-[#8b8577]">@{profile.username}</p>
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6" aria-label="Basic information">
        <h2 className="font-display text-base font-semibold">Basic information</h2>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void saveProfile({
              display_name: displayName,
              bio,
              ...(usernameValue !== profile.username ? { username: usernameValue } : {}),
            })
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="settings-username" className="label-field">
              Username
            </label>
            <input
              id="settings-username"
              value={usernameValue}
              onChange={(e) => setUsernameValue(e.target.value.toLowerCase())}
              className="input-field"
              maxLength={30}
            />
            <p className="mt-1 text-xs text-[#6f695e]">
              Lowercase letters, numbers and underscores only.
            </p>
          </div>

          <div>
            <label htmlFor="settings-display-name" className="label-field">
              Display name
            </label>
            <input
              id="settings-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="input-field"
              maxLength={50}
            />
          </div>

          <div>
            <label htmlFor="settings-bio" className="label-field">
              Bio
            </label>
            <textarea
              id="settings-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="input-field resize-none"
              rows={3}
              maxLength={300}
              placeholder="Tell people about yourself..."
            />
            <p className="mt-1 text-xs text-[#6f695e]">{bio.length}/300</p>
          </div>

          <button type="submit" className="btn-primary">
            Save changes
          </button>
        </form>
      </section>

      <section className="card p-6" aria-label="Appearance and privacy">
        <h2 className="mb-6 font-display text-base font-semibold">Appearance and privacy</h2>
        <ProfileCustomizer profile={p} onUpdate={(updates) => void saveProfile(updates)} />
      </section>

      {blockedUsers.length > 0 && (
        <section className="card space-y-3 p-6" aria-label="Blocked accounts">
          <h2 className="font-display text-base font-semibold">Blocked accounts</h2>
          <ul className="space-y-2">
            {blockedUsers.map((entry) => {
              const blocked = first(entry.blocked ?? [])
              if (!blocked) return null
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-[#2b2823] px-4 py-2.5"
                >
                  <span className="text-sm">@{blocked.username}</span>
                  <button
                    type="button"
                    onClick={() => handleUnblock(blocked.id)}
                    className="btn-secondary !px-3 !py-1 text-xs"
                  >
                    Unblock
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="card space-y-4 p-6" aria-label="Account controls">
        <h2 className="font-display text-base font-semibold">Account</h2>
        <p className="text-sm text-[#8b8577]">Signed in as {user.email}</p>

        <div className="flex flex-wrap gap-3">
          <Link href="/terms" className="btn-secondary !px-4 !py-1.5 text-xs">
            Terms of Service
          </Link>
          <Link href="/privacy" className="btn-secondary !px-4 !py-1.5 text-xs">
            Privacy Policy
          </Link>
          <button type="button" onClick={handleSignOut} className="btn-secondary !px-4 !py-1.5 text-xs">
            Sign out
          </button>
        </div>

        <div className="rounded-md border border-[#7c3329] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#e8a89c]">
            <TrashIcon size={16} /> Delete account
          </h3>
          <p className="mt-1 text-sm text-[#8b8577]">
            This permanently removes your profile, posts, comments, likes and follows. It cannot be
            undone.
          </p>
          <label htmlFor="delete-confirm" className="label-field mt-3">
            Type DELETE to confirm
          </label>
          <input
            id="delete-confirm"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            className="input-field max-w-xs"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={handleDeleteAccount}
            disabled={deleteConfirm !== 'DELETE'}
            className="btn-danger mt-3"
          >
            Permanently delete my account
          </button>
        </div>
      </section>
    </AppLayout>
  )
}
