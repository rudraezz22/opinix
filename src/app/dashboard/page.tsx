'use client'

import { useCallback, useEffect, useState } from 'react'
import { DilemmaCard } from '@/components/DilemmaCard'
import { PersonalityBadge } from '@/components/PersonalityBadge'
import { CompatibilityScore } from '@/components/CompatibilityScore'
import { NotificationBell } from '@/components/NotificationSystem'
import { AppLayout, EmptyState, SkeletonList } from '@/components/AppLayout'
import { useAuth } from '@/components/Auth/AuthProvider'
import { createClient } from '@/lib/supabase/client'

interface Dilemma {
  id: string
  question: string
  choices: string[]
  stats: { totalVotes: number; choiceVotes: number[] }
}

interface PersonalityTrait {
  id: string
  trait: string
  score: number
  confidence: number
}

export default function DashboardPage() {
  const { user, profile } = useAuth()
  const [dilemmas, setDilemmas] = useState<Dilemma[]>([])
  const [personalityTraits, setPersonalityTraits] = useState<PersonalityTrait[]>([])
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentDilemmaIndex, setCurrentDilemmaIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [responseError, setResponseError] = useState<string | null>(null)
  const [avgCompatibility, setAvgCompatibility] = useState(0)

  const fetchData = useCallback(async () => {
    if (!user) return

    try {
      const [compatRes, traitsRes] = await Promise.all([
        fetch('/api/dilemmas?limit=10'),
        createClient()
          .from('personality_traits')
          .select('*')
          .eq('user_id', user.id)
          .order('score', { ascending: false }),
      ])

      const dilemmasData = await compatRes.json()
      if (compatRes.ok && dilemmasData.success) {
        setDilemmas(dilemmasData.data.dilemmas)
        setCurrentDilemmaIndex((prev) => (prev < dilemmasData.data.dilemmas.length ? prev : 0))
      }

      if (traitsRes.data) setPersonalityTraits(traitsRes.data)
      setLoadError(null)
    } catch {
      setLoadError('Could not load your dashboard. Check your connection and try again.')
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    async function loadCompat() {
      if (!user) return
      const { data } = await createClient()
        .from('compatibility_scores')
        .select('score')
        .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)

      if (data && data.length > 0) {
        const avg = data.reduce((sum, c) => sum + Number(c.score), 0) / data.length
        setAvgCompatibility(Math.round(avg * 100))
      }
    }
    void loadCompat()
  }, [user])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleDilemmaResponse = async (choiceIndex: number | null) => {
    const dilemma = dilemmas[currentDilemmaIndex]
    if (!dilemma || !user || choiceIndex === null || isSubmitting) return

    setSelectedChoice(choiceIndex)
    setIsSubmitting(true)
    setResponseError(null)

    try {
      const res = await fetch(`/api/dilemmas/${dilemma.id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choiceIndex }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save response')

      if (data.data.stats) {
        setDilemmas((prev) =>
          prev.map((d, i) =>
            i === currentDilemmaIndex
              ? {
                  ...d,
                  stats: {
                    totalVotes: data.data.stats.totalVotes,
                    choiceVotes: data.data.stats.choiceVotes,
                  },
                }
              : d
          )
        )
        // Reload personality traits in the background.
        const { data: traitsData } = await createClient()
          .from('personality_traits')
          .select('*')
          .eq('user_id', user.id)
          .order('score', { ascending: false })
        if (traitsData) setPersonalityTraits(traitsData)
      }
    } catch {
      setSelectedChoice(null)
      setResponseError(
        'Could not save your answer. You may have already responded to this dilemma.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  function nextDilemma() {
    if (currentDilemmaIndex < dilemmas.length - 1) {
      setCurrentDilemmaIndex((prev) => prev + 1)
      setSelectedChoice(null)
    }
  }

  if (isLoading || !user) {
    return (
      <AppLayout title="Dashboard">
        <SkeletonList rows={2} />
      </AppLayout>
    )
  }

  const currentDilemma = dilemmas[currentDilemmaIndex]
  const displayName = profile?.display_name || profile?.username || 'there'

  return (
    <AppLayout
      title={`Welcome back, ${displayName}`}
      subtitle="Discover your personality through dilemmas"
      headerAction={<NotificationBell />}
    >
      {loadError ? (
        <EmptyState title="Something went wrong" description={loadError} />
      ) : currentDilemma ? (
        <div>
          <p className="mb-3 text-center text-sm text-[#8b8577]" aria-live="polite">
            Dilemma {currentDilemmaIndex + 1} of {dilemmas.length}
          </p>
          <div className="flex flex-col items-center gap-4">
            <DilemmaCard
              key={`${currentDilemma.id}-${currentDilemmaIndex}`}
              dilemma={currentDilemma}
              onChoiceSelect={handleDilemmaResponse}
              selectedChoice={selectedChoice}
            />

            {selectedChoice !== null && (
              <button type="button" onClick={nextDilemma} className="btn-primary">
                {currentDilemmaIndex < dilemmas.length - 1 ? 'Next dilemma' : 'Done for now'}
              </button>
            )}
            {responseError && (
              <p role="alert" className="text-sm text-[#c96f5e]">
                {responseError}
              </p>
            )}
          </div>
        </div>
      ) : (
        <EmptyState
          title="No dilemmas available"
          description="There are no open dilemmas right now. Create one to get things started."
          action={
            <a href="/feed" className="btn-secondary">
              Go to feed
            </a>
          }
        />
      )}

      <section className="card p-6" aria-label="Your personality traits">
        <h2 className="mb-4 font-display text-lg font-semibold">Your personality traits</h2>
        <div className="space-y-3">
          {personalityTraits.length > 0 ? (
            personalityTraits.slice(0, 5).map((trait) => (
              <div key={trait.id} className="flex items-center justify-between">
                <PersonalityBadge trait={trait.trait} />
                <div className="flex items-center gap-2">
                  <div
                    className="h-1.5 w-28 overflow-hidden rounded-full bg-[#242019]"
                    role="img"
                    aria-label={`${trait.trait}: ${Math.round(trait.score * 100)} percent`}
                  >
                    <div
                      className="h-full bg-[#d9a441]"
                      style={{ width: `${Math.min(100, trait.score * 100)}%` }}
                    />
                  </div>
                  <span className="text-sm text-[#8b8577]">{Math.round(trait.score * 100)}%</span>
                </div>
              </div>
            ))
          ) : (
            <p className="py-4 text-center text-sm text-[#8b8577]">
              Answer dilemmas above to discover your personality traits.
            </p>
          )}
        </div>
      </section>

      <dl className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-5 text-center">
          <dd className="font-display text-2xl font-semibold">{dilemmas.length}</dd>
          <dt className="mt-1 text-sm text-[#8b8577]">Open dilemmas</dt>
        </div>
        <div className="card p-5 text-center">
          <dd className="font-display text-2xl font-semibold">{personalityTraits.length}</dd>
          <dt className="mt-1 text-sm text-[#8b8577]">Traits discovered</dt>
        </div>
        <div className="card p-5 text-center">
          <dd>
            <CompatibilityScore score={avgCompatibility} size="md" />
          </dd>
          <dt className="mt-1 text-sm text-[#8b8577]">Avg compatibility</dt>
        </div>
      </dl>
    </AppLayout>
  )
}
