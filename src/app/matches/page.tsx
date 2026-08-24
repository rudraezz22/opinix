'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/Auth/AuthProvider'
import { createClient } from '@/lib/supabase/client'
import { AppLayout, EmptyState, ErrorState, SkeletonList } from '@/components/AppLayout'
import { CompatibilityScore } from '@/components/CompatibilityScore'
import { cn } from '@/lib/utils'

interface MatchProfile {
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  is_public: boolean | null
}

interface MatchUser {
  id: string
  username: string
  profiles: MatchProfile[] | MatchProfile | null
}

interface CompatibilityMatch {
  id: string
  score: number
  match_type: string
  user_a_id: string
  user_b_id: string
  user_a: MatchUser | MatchUser[]
  user_b: MatchUser | MatchUser[]
}

interface AnsweredDilemma {
  id: string
  question: string
  choices: string[]
}

interface Challenge {
  id: string
  status: string
  sender_response: number | null
  receiver_response: number | null
  created_at: string
  sender: { id: string; username: string }
  receiver: { id: string; username: string }
  dilemma: { id: string; question: string; choices: string[] }
}

function first<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value
}

export default function MatchesPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [matches, setMatches] = useState<CompatibilityMatch[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [answeredDilemmas, setAnsweredDilemmas] = useState<AnsweredDilemma[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')
  const [sendTarget, setSendTarget] = useState<MatchUser | null>(null)
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [sendError, setSendError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!user) return
    setIsLoading(true)
    setLoadError(null)

    const supabase = createClient()

    try {
      const [scoresRes, challengesRes, responsesRes] = await Promise.all([
        supabase
          .from('compatibility_scores')
          .select(`
            id, score, match_type, user_a_id, user_b_id,
            user_a:users!compatibility_scores_user_a_id_fkey (
              id, username,
              profiles (display_name, bio, avatar_url, is_public)
            ),
            user_b:users!compatibility_scores_user_b_id_fkey (
              id, username,
              profiles (display_name, bio, avatar_url, is_public)
            )
          `)
          .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
          .order('score', { ascending: false }),
        fetch('/api/mutual-dilemmas').then((res) => res.json()),
        supabase
          .from('responses')
          .select('dilemma:dilemmas (id, question, choices)')
          .eq('user_id', user.id),
      ])

      if (scoresRes.error) throw scoresRes.error

      // Only show public profiles.
      const visible =
        (scoresRes.data as CompatibilityMatch[])?.filter((match) => {
          const other = match.user_a_id === user.id ? match.user_b : match.user_a
          return Boolean(first(first(other)?.profiles ?? null)?.is_public)
        }) ?? []

      setMatches(visible)

      if (challengesRes.success) setChallenges(challengesRes.data)

      setAnsweredDilemmas(
        ((responsesRes.data ?? []) as { dilemma: AnsweredDilemma | AnsweredDilemma[] | null }[])
          .map((row) => (Array.isArray(row.dilemma) ? row.dilemma[0] : row.dilemma))
          .filter((dilemma): dilemma is AnsweredDilemma => Boolean(dilemma))
      )
    } catch {
      setLoadError('Could not load your matches. Check your connection and try again.')
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      router.push('/auth/login')
      return
    }
    void loadData()
  }, [user, router, loadData])

  function getMatchTypeLabel(matchType: string) {
    switch (matchType) {
      case 'Highly Similar':
        return 'Very compatible'
      case 'Opposite Energy':
        return 'Opposite energy'
      case 'Debate Match':
        return 'Great debates'
      case 'Emotional Match':
        return 'Emotional match'
      default:
        return 'Compatible'
    }
  }

  async function handleSendChallenge(dilemmaId: string) {
    if (!sendTarget) return
    setSendStatus('sending')
    setSendError(null)

    try {
      const res = await fetch('/api/mutual-dilemmas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: sendTarget.username, dilemmaId }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to send')
      setSendStatus('sent')
    } catch (error) {
      setSendError(
        error instanceof Error && error.message !== 'Failed to fetch'
          ? error.message
          : 'Could not send this challenge. Please try again.'
      )
      setSendStatus('idle')
    }
  }

  async function handleChallengeAction(challengeId: string, action: string, choiceIndex?: number) {
    try {
      const res = await fetch('/api/mutual-dilemmas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: challengeId, action, choiceIndex }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)
      await loadData()
    } catch {
      setLoadError('Action failed. Please try again.')
    }
  }

  const filteredMatches = matches.filter((match) => {
    if (filter === 'high') return match.score >= 0.7
    if (filter === 'medium') return match.score >= 0.4 && match.score < 0.7
    if (filter === 'low') return match.score < 0.4
    return true
  })

  const incomingChallenges = challenges.filter(
    (c) => c.receiver.id === user?.id && ['pending', 'accepted'].includes(c.status)
  )

  if (!user) return null

  return (
    <AppLayout title="Matches" subtitle="People who think like you, or differently">
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadData} />
      ) : (
        <>
          {incomingChallenges.length > 0 && (
            <section aria-label="Incoming dilemma challenges" className="space-y-3">
              <h2 className="font-display text-lg font-semibold">Dilemma challenges</h2>
              {incomingChallenges.map((challenge) => (
                <article key={challenge.id} className="card p-5">
                  <p className="text-sm text-[#8b8577]">
                    From{' '}
                    <Link
                      href={`/profile/${challenge.sender.username}`}
                      className="text-[#d9a441]"
                    >
                      @{challenge.sender.username}
                    </Link>{' '}
                    · {challenge.status === 'pending' ? 'waiting for you' : 'you accepted'}
                  </p>
                  <h3 className="mt-2 font-display text-base font-semibold text-[#f4f1ea]">
                    {challenge.dilemma.question}
                  </h3>

                  {challenge.receiver_response !== null || challenge.status === 'completed' ? (
                    <div className="mt-3 space-y-1 text-sm text-[#8b8577]">
                      <p>
                        You chose:{' '}
                        <span className="text-[#e9e6df]">
                          {challenge.dilemma.choices[challenge.receiver_response ?? 0]}
                        </span>
                      </p>
                      {challenge.sender_response !== null && (
                        <p>
                          They chose:{' '}
                          <span className="text-[#e9e6df]">
                            {challenge.dilemma.choices[challenge.sender_response]}
                          </span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="mt-3 space-y-2" role="group" aria-label="Choose an answer">
                        {challenge.dilemma.choices.map((choice, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() =>
                              handleChallengeAction(
                                challenge.id,
                                challenge.status === 'pending' ? 'accept' : 'respond',
                                index
                              )
                            }
                            className="w-full rounded-md border border-[#3a352d] bg-[#14120f] p-3 text-left text-sm hover:border-[#55503f]"
                          >
                            {choice}
                          </button>
                        ))}
                      </div>
                      {challenge.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleChallengeAction(challenge.id, 'decline')}
                          className="btn-secondary mt-3 !px-4 !py-1.5 text-xs"
                        >
                          Decline
                        </button>
                      )}
                    </>
                  )}
                </article>
              ))}
            </section>
          )}

          <div role="group" aria-label="Filter by compatibility" className="flex flex-wrap gap-2">
            {(['all', 'high', 'medium', 'low'] as const).map((filterType) => (
              <button
                key={filterType}
                type="button"
                onClick={() => setFilter(filterType)}
                aria-pressed={filter === filterType}
                className={cn(
                  'rounded-md border px-4 py-1.5 text-sm font-medium transition-colors',
                  filter === filterType
                    ? 'border-[#d9a441] bg-[#26221b] text-[#f4f1ea]'
                    : 'border-[#3a352d] text-[#8b8577] hover:text-[#e9e6df]'
                )}
              >
                {filterType === 'all'
                  ? 'All'
                  : filterType === 'high'
                    ? 'High match'
                    : filterType === 'medium'
                      ? 'Medium match'
                      : 'Low match'}
              </button>
            ))}
          </div>

          {filteredMatches.length > 0 ? (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredMatches.map((match) => {
                const other = first(match.user_a_id === user.id ? match.user_b : match.user_a)
                const profile = first(first(other)?.profiles ?? null)
                if (!other || !profile) return null

                return (
                  <li key={match.id} className="card flex flex-col p-5">
                    <div className="mb-3 flex items-center gap-3">
                      {profile?.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={profile.avatar_url}
                          alt=""
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-full border border-[#2b2823] object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#26221b] font-display text-sm font-semibold text-[#d9a441]"
                        >
                          {(profile?.display_name?.[0] || other.username[0] || '?').toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-display font-semibold text-[#f4f1ea]">
                          {profile?.display_name || other.username}
                        </h3>
                        <p className="truncate text-xs text-[#8b8577]">@{other.username}</p>
                      </div>
                      <CompatibilityScore score={Math.round(match.score * 100)} size="sm" />
                    </div>

                    <p className="text-xs text-[#8b8577]">{getMatchTypeLabel(match.match_type)}</p>

                    <div
                      className="mt-2 h-1 overflow-hidden rounded-full bg-[#242019]"
                      role="img"
                      aria-label={`Compatibility ${Math.round(match.score * 100)} percent`}
                    >
                      <div
                        className="h-full bg-[#d9a441]"
                        style={{ width: `${Math.round(match.score * 100)}%` }}
                      />
                    </div>

                    {profile?.bio && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#8b8577]">
                        {profile.bio}
                      </p>
                    )}

                    <div className="mt-auto flex gap-2 pt-4">
                      <button
                        type="button"
                        disabled={answeredDilemmas.length === 0}
                        onClick={() => {
                          setSendTarget(other)
                          setSendStatus('idle')
                          setSendError(null)
                        }}
                        className="btn-primary flex-1 !px-3 !py-2 text-xs"
                      >
                        Send dilemma
                      </button>
                      <Link
                        href={`/profile/${other.username}`}
                        className="btn-secondary flex-1 !px-3 !py-2 text-center text-xs"
                      >
                        View profile
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              title="No matches yet"
              description="Answer more dilemmas and your compatibility matches will appear here."
              action={
                <Link href="/dashboard" className="btn-primary">
                  Go to dilemmas
                </Link>
              }
            />
          )}
        </>
      )}

      {sendTarget && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={`Send a dilemma to ${sendTarget.username}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSendTarget(null)
          }}
        >
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-lg border border-[#2b2823] bg-[#1a1815] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display font-semibold">
                Challenge @{sendTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setSendTarget(null)}
                aria-label="Close dialog"
                className="rounded p-1 text-[#6f695e] hover:bg-[#242019]"
              >
                ✕
              </button>
            </div>

            {sendStatus === 'sent' ? (
              <p className="py-6 text-center text-sm text-[#8b8577]">
                Challenge sent. They will see it on their Matches page.
              </p>
            ) : answeredDilemmas.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#8b8577]">
                Answer some dilemmas first so you can share one.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#8b8577]">
                  Pick one of the dilemmas you have already answered:
                </p>
                {answeredDilemmas.slice(0, 10).map((dilemma) => (
                  <button
                    key={dilemma.id}
                    type="button"
                    disabled={sendStatus === 'sending'}
                    onClick={() => handleSendChallenge(dilemma.id)}
                    className="w-full rounded-md border border-[#3a352d] bg-[#14120f] p-3 text-left text-sm hover:border-[#55503f] disabled:opacity-50"
                  >
                    {dilemma.question}
                  </button>
                ))}
                {sendError && (
                  <p role="alert" className="text-sm text-[#c96f5e]">
                    {sendError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  )
}
