'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/components/Auth/AuthProvider'
import {
  CompassIcon,
  GridIcon,
  UserIcon,
  UsersIcon,
  BellIcon,
  SettingsIcon,
  LogoutIcon,
} from '@/components/icons'
import { cn } from '@/lib/utils'

export const NAV_ITEMS = [
  { href: '/feed', label: 'Feed', Icon: CompassIcon },
  { href: '/dashboard', label: 'Dilemmas', Icon: GridIcon },
  { href: '/matches', label: 'Matches', Icon: UsersIcon },
] as const

export function useNavigationItems() {
  const { user, profile } = useAuth()
  const username = profile?.username || user?.user_metadata?.username

  return [
    ...NAV_ITEMS,
    { href: username ? `/profile/${username}` : '/profile', label: 'Profile', Icon: UserIcon },
    { href: '/notifications', label: 'Notifications', Icon: BellIcon },
    { href: '/settings', label: 'Settings', Icon: SettingsIcon },
  ]
}

export function BrandMark() {
  return (
    <Link
      href="/feed"
      className="flex items-center gap-2.5 px-1 py-1"
      aria-label="Opinix home"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#d9a441] font-display text-base font-bold text-[#1a1408]">
        O
      </span>
      <span className="font-display text-lg font-semibold tracking-tight text-[#f4f1ea]">
        Opinix
      </span>
    </Link>
  )
}

export function SidebarNav() {
  const pathname = usePathname()
  const items = useNavigationItems()

  return (
    <nav aria-label="Main navigation" className="space-y-1">
      {items.map(({ href, label, Icon }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`)
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn('nav-item', isActive && 'nav-item-active')}
          >
            <Icon size={18} />
            <span>{label}</span>
          </Link>
        )
      })}
      <SignOutItem />
    </nav>
  )
}

export function BottomNav() {
  const pathname = usePathname()
  const { user, profile, signOut } = useAuth()
  if (!user) return null

  const username = profile?.username || user?.user_metadata?.username
  const items = [
    { href: '/feed', label: 'Feed', Icon: CompassIcon },
    { href: '/dashboard', label: 'Dilemmas', Icon: GridIcon },
    { href: '/matches', label: 'Matches', Icon: UsersIcon },
    { href: username ? `/profile/${username}` : '/profile', label: 'Profile', Icon: UserIcon },
    { href: '/notifications', label: 'Alerts', Icon: BellIcon },
    { href: '/settings', label: 'Settings', Icon: SettingsIcon },
  ]

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#2b2823] bg-[#161411]/95 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto flex max-w-lg">
          {items.map(({ href, label, Icon }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium',
                  isActive ? 'text-[#d9a441]' : 'text-[#8b8577]'
                )}
              >
                <Icon size={20} />
                <span>{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
      {/* Spacer so page content is not hidden behind the fixed bar */}
      <div className="h-16 lg:hidden" />
    </>
  )
}

export function SignOutItem({ onNavigate }: { onNavigate?: () => void }) {
  const { signOut } = useAuth()
  const router = useRouter()

  async function handleSignOut() {
    await signOut()
    onNavigate?.()
    router.push('/')
  }

  return (
    <button type="button" onClick={handleSignOut} className="nav-item w-full text-left">
      <LogoutIcon size={18} />
      <span>Sign out</span>
    </button>
  )
}
