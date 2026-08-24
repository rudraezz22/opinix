'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/components/Auth/AuthProvider'

export default function RegisterPage() {
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const { signUp } = useAuth()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setIsLoading(true)
    try {
      const { error: signUpError } = await signUp(email, password, username)

      if (signUpError) {
        if (signUpError === 'CONFIRM_EMAIL') {
          router.push(`/auth/login?registered=1`)
          return
        }
        setError(signUpError)
        return
      }
      router.push('/feed')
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
            <h1 className="font-display text-xl font-semibold">Create your account</h1>
            <p className="mt-1 text-sm text-[#8b8577]">
              Answer dilemmas, build a profile, find your people.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <p role="alert" className="rounded-md border border-[#7c3329] bg-[#2a1714] px-3 py-2.5 text-sm text-[#e8a89c]">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="register-email" className="label-field">
                Email
              </label>
              <input
                id="register-email"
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
              <label htmlFor="register-username" className="label-field">
                Username
              </label>
              <input
                id="register-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                className="input-field"
                placeholder="lowercase_letters_only"
                minLength={3}
                maxLength={30}
                pattern="[a-z0-9_]{3,30}"
                required
                aria-describedby="register-username-hint"
              />
              <p id="register-username-hint" className="mt-1 text-xs text-[#6f695e]">
                3 to 30 characters. Lowercase letters, numbers and underscores.
              </p>
            </div>

            <div>
              <label htmlFor="register-password" className="label-field">
                Password
              </label>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>

            <div>
              <label htmlFor="register-confirm-password" className="label-field">
                Confirm password
              </label>
              <input
                id="register-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
                placeholder="Repeat your password"
                required
              />
            </div>

            <button type="submit" disabled={isLoading} className="btn-primary w-full !py-3">
              {isLoading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="text-center text-sm text-[#8b8577]">
            Already have an account?{' '}
            <Link href="/auth/login" className="font-medium text-[#d9a441] hover:underline">
              Sign in
            </Link>
          </p>

          <p className="text-center text-xs text-[#6f695e]">
            By creating an account you agree to our{' '}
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
