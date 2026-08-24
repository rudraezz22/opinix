'use client'

import { ReactNode } from 'react'
import { BottomNav, BrandMark, SidebarNav } from './Navigation'

interface AppLayoutProps {
  children: ReactNode
  title?: string
  subtitle?: string
  headerAction?: ReactNode
}

export function AppLayout({ children, title, subtitle, headerAction }: AppLayoutProps) {
  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:px-6 md:pt-6 lg:pb-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-6 space-y-6">
              <BrandMark />
              <SidebarNav />
              <div className="border-t border-[#2b2823] pt-4">
                <p className="px-1 text-xs leading-relaxed text-[#6f695e]">
                  <a href="/terms" className="underline hover:text-[#b5aea1]">Terms</a>
                  {' · '}
                  <a href="/privacy" className="underline hover:text-[#b5aea1]">Privacy</a>
                </p>
              </div>
            </div>
          </aside>

          <main className="min-w-0 space-y-6">
            {/* Compact mobile header */}
            <header className="flex items-center justify-between border-b border-[#2b2823] pb-3 lg:hidden">
              <BrandMark />
              {headerAction}
            </header>

            {(title || subtitle) && (
              <div className="hidden items-end justify-between gap-4 lg:flex">
                <div>
                  {title && <h1 className="text-xl font-semibold">{title}</h1>}
                  {subtitle && <p className="mt-0.5 text-sm text-[#8b8577]">{subtitle}</p>}
                </div>
                {headerAction}
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
  )
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card p-5">
          <div className="flex items-center gap-3">
            <div className="skeleton h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-32" />
              <div className="skeleton h-3 w-20" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card p-6 text-center">
      <p className="text-sm text-[#c96f5e]">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="card p-10 text-center">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-[#8b8577]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}
