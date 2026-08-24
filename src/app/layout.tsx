import './globals.css'
import type { Metadata } from 'next'
import { Public_Sans, Sora } from 'next/font/google'
import { AuthProvider } from '@/components/Auth/AuthProvider'

const bodyFont = Public_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

const displayFont = Sora({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Opinix — Connect Through Choices',
  description:
    'Answer sharp dilemmas, build a personality profile, and find people who think like you or argue with you.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${displayFont.variable}`}>
        <AuthProvider>
          <div className="min-h-screen bg-[#121110]">{children}</div>
        </AuthProvider>
      </body>
    </html>
  )
}
