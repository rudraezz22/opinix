'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/Auth/AuthProvider'

const demoDilemmas = [
  {
    question:
      'Would you rather build a life that feels wild and unforgettable or steady and deeply safe?',
    options: [
      'Wild and unforgettable. I want stories, risk, and motion',
      'Steady and safe. I want comfort, clarity, and control',
    ],
    reads: [
      'Adventure-first energy. You move with curiosity and momentum.',
      'Calm, stable energy. You build strong foundations before you leap.',
    ],
  },
  {
    question: 'When conflict shows up, do you address it immediately or wait until emotions settle?',
    options: [
      'Say it now. Transparency beats tension',
      'Wait it out. Clarity comes after the heat fades',
    ],
    reads: [
      'Direct style. You trust people who say what they mean.',
      'Measured style. You protect connection by choosing timing.',
    ],
  },
  {
    question: 'Which kind of connection feels more magnetic to you?',
    options: [
      'Deep chemistry. The spark matters most',
      'Shared values. The alignment matters most',
    ],
    reads: [
      'You follow pull, rhythm, and instinct.',
      'You are drawn to intentional, long-term compatibility.',
    ],
  },
] as const

const steps = [
  {
    title: 'Answer sharp dilemmas',
    description:
      'Short scenarios with real tension. No right answers, just honest ones.',
  },
  {
    title: 'Build your personality profile',
    description:
      'Every answer feeds traits like risk tolerance, directness, and social independence.',
  },
  {
    title: 'Meet people who click',
    description:
      'Compatibility matches surface people who think like you, or argue with you well.',
  },
]

export default function Home() {
  const { user } = useAuth()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)

  const currentDilemma = demoDilemmas[currentIndex]
  const isLast = currentIndex === demoDilemmas.length - 1

  function handleAnswer(index: number) {
    setSelectedAnswer(index)
  }

  function handleNext() {
    if (!isLast) {
      setCurrentIndex((prev) => prev + 1)
      setSelectedAnswer(null)
    }
  }

  function handleRestart() {
    setCurrentIndex(0)
    setSelectedAnswer(null)
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-[#2b2823]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-6">
          <span className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#d9a441] font-display text-base font-bold text-[#1a1408]">
              O
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">Opinix</span>
          </span>

          {user ? (
            <Link href="/feed" className="btn-primary !px-4 !py-2 text-sm">
              Open feed
            </Link>
          ) : (
            <nav aria-label="Account" className="flex items-center gap-3">
              <Link href="/auth/login" className="btn-secondary !px-4 !py-2 text-sm">
                Sign in
              </Link>
              <Link href="/auth/register" className="btn-primary hidden !px-4 !py-2 text-sm sm:inline-flex">
                Join free
              </Link>
            </nav>
          )}
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-14 md:grid-cols-2 md:px-6 md:pt-20">
          <div>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight md:text-5xl">
              People are defined by their choices. Start reading them.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#8b8577]">
              Opinix is a social network built around dilemmas instead of selfies. Answer sharp
              questions, develop a personality profile, and match with people whose minds actually
              interest you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link href="/dashboard" className="btn-primary !px-6 !py-3">
                  Go to dashboard
                </Link>
              ) : (
                <Link href="/auth/register" className="btn-primary !px-6 !py-3">
                  Create your account
                </Link>
              )}
              <a href="#how-it-works" className="btn-secondary !px-6 !py-3">
                How it works
              </a>
            </div>
          </div>

          {/* Interactive demo */}
          <section className="card p-6 md:p-8" aria-label="Try a sample dilemma">
            <p className="text-xs font-medium uppercase tracking-wide text-[#8b8577]">
              Sample dilemma {currentIndex + 1} of {demoDilemmas.length}
            </p>

            <h2 className="mt-3 font-display text-lg font-semibold leading-snug">
              {currentDilemma.question}
            </h2>

            <div className="mt-5 space-y-2.5" role="group" aria-label={currentDilemma.question}>
              {currentDilemma.options.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleAnswer(index)}
                  disabled={selectedAnswer !== null}
                  aria-pressed={selectedAnswer === index}
                  className={`w-full rounded-md border p-3.5 text-left text-sm transition-colors ${
                    selectedAnswer === index
                      ? 'border-[#d9a441] bg-[#26221b]'
                      : selectedAnswer !== null
                        ? 'cursor-not-allowed border-[#2b2823] text-[#6f695e]'
                        : 'border-[#3a352d] hover:border-[#55503f]'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            <div aria-live="polite" className="mt-5 min-h-[72px]">
              {selectedAnswer !== null && (
                <div className="rounded-md border border-[#3a352d] bg-[#14120f] p-4">
                  <p className="text-sm leading-relaxed text-[#e9e6df]">
                    {currentDilemma.reads[selectedAnswer]}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!isLast ? (
                      <button type="button" onClick={handleNext} className="btn-primary !px-4 !py-1.5 text-xs">
                        Next question
                      </button>
                    ) : (
                      <>
                        <Link href="/auth/register" className="btn-primary !px-4 !py-1.5 text-xs">
                          Get your real profile
                        </Link>
                        <button
                          type="button"
                          onClick={handleRestart}
                          className="btn-secondary !px-4 !py-1.5 text-xs"
                        >
                          Restart demo
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            <p className="mt-2 text-xs text-[#6f695e]">
              This is a static sample. Your real profile is computed from every answer you give.
            </p>
          </section>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="border-t border-[#2b2823]">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
            <h2 className="font-display text-2xl font-bold">How Opinix works</h2>
            <ol className="mt-8 grid list-none gap-6 md:grid-cols-3 md:gap-8">
              {steps.map((step, index) => (
                <li key={step.title} className="border-t-2 border-[#3a352d] pt-5">
                  <span className="font-display text-sm font-semibold text-[#d9a441]" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#8b8577]">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        {!user && (
          <section className="border-t border-[#2b2823] bg-[#161411]">
            <div className="mx-auto max-w-6xl px-4 py-16 text-center md:px-6">
              <h2 className="font-display text-2xl font-bold">
                Your next favorite conversation starts with a choice.
              </h2>
              <div className="mt-6 flex justify-center">
                <Link href="/auth/register" className="btn-primary !px-8 !py-3">
                  Create your account
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#2b2823]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-[#6f695e] sm:flex-row md:px-6">
          <p>Opinix</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/terms" className="hover:text-[#b5aea1]">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-[#b5aea1]">
              Privacy Policy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
