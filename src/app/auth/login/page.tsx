'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/components/Auth/AuthProvider'

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signIn } = useAuth()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const { error: signInError } = await signIn(email, password)
      if (signInError) {
        setError(
          signInError.toLowerCase().includes('invalid login') ||
            signInError.toLowerCase().includes('incorrect')
            ? 'Incorrect email or password.'
            : signInError
        )
        return
      }
      const redirect = searchParams.get('redirect')
      router.push(redirect && redirect.startsWith('/') ? redirect : '/feed')
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="card space-y-6 p-8">
          <div className="text-center">
            <span
              aria-hidden="true"
              className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-[#d9a441] font-display text-lg font-bold text-[#1a1408]"
            >
              O
            </span>
            <h1 className="font-display text-xl font-semibold">Welcome back</h1>
            <p className="mt-1 text-sm text-[#8b8577]">Sign in to continue to Opinix</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <p role="alert" className="rounded-md border border-[#7c3329] bg-[#2a1714] px-3 py-2.5 text-sm text-[#e8a89c]">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="login-email" className="label-field">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label-field">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="Your password"
                required
              />
            </div>

            <button type="submit" disabled={isLoading} className="btn-primary w-full !py-3">
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="text-center text-sm text-[#8b8577]">
            Do not have an account?{' '}
            <Link href="/auth/register" className="font-medium text-[#d9a441] hover:underline">
              Create one
            </Link>
          </p>

          <p className="text-center text-xs text-[#6f695e]">
            By signing in you agree to our{' '}
            <Link href="/terms" className="underline hover:text-[#b5aea1]">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline hover:text-[#b5aea1]">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
