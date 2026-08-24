'use client'

import { useEffect, useRef, useState } from 'react'

interface DilemmaStats {
  totalVotes: number
  choiceVotes: number[]
}

interface Dilemma {
  id: string
  question: string
  choices: string[]
  stats: DilemmaStats
}

interface DilemmaCardProps {
  dilemma: Dilemma
  onChoiceSelect: (choice: number | null) => void
  selectedChoice: number | null
}

export function DilemmaCard({ dilemma, onChoiceSelect, selectedChoice }: DilemmaCardProps) {
  const [showResults, setShowResults] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  function handleChoice(choiceIndex: number) {
    onChoiceSelect(choiceIndex)
    timerRef.current = setTimeout(() => setShowResults(true), 400)
  }

  function getPercentage(votes: number) {
    if (dilemma.stats.totalVotes === 0) return 0
    return Math.round((votes / dilemma.stats.totalVotes) * 100)
  }

  const answered = selectedChoice !== null

  return (
    <section className="card w-full max-w-xl p-6" aria-label="Dilemma">
      <div className="space-y-4">
        <h3 className="text-center font-display text-lg font-semibold leading-snug text-[#f4f1ea] md:text-xl">
          {dilemma.question}
        </h3>
        {dilemma.stats.totalVotes > 0 && (
          <p className="text-center text-sm text-[#8b8577]">
            {dilemma.stats.totalVotes.toLocaleString()}{' '}
            {dilemma.stats.totalVotes === 1 ? 'person has' : 'people have'} answered
          </p>
        )}

        <div className="space-y-2.5" role="group" aria-label={dilemma.question}>
          {dilemma.choices.map((choice, index) => {
            const isSelected = selectedChoice === index
            const percentage = getPercentage(dilemma.stats.choiceVotes[index])
            const revealed = showResults && answered

            return (
              <button
                key={`${dilemma.id}-${index}`}
                type="button"
                onClick={() => !answered && handleChoice(index)}
                disabled={answered}
                aria-pressed={isSelected}
                className={`relative w-full overflow-hidden rounded-md border p-3.5 text-left transition-colors ${
                  isSelected
                    ? 'border-[#d9a441] bg-[#26221b] text-[#f4f1ea]'
                    : answered
                      ? 'cursor-not-allowed border-[#2b2823] bg-[#14120f] text-[#6f695e]'
                      : 'border-[#3a352d] bg-[#14120f] text-[#e9e6df]'
                }`}
              >
                <span className="relative z-10 block">
                  <span className="block text-sm font-medium md:text-[15px]">{choice}</span>
                  {revealed && (
                    <span className="mt-0.5 block text-xs opacity-70">{percentage}% chose this</span>
                  )}
                </span>

                {revealed && (
                  <span
                    aria-hidden="true"
                    style={{ width: `${percentage}%` }}
                    className="absolute inset-y-0 left-0 bg-[#d9a441]/10 transition-[width] duration-700 ease-out"
                  />
                )}
              </button>
            )
          })}
        </div>

        <div aria-live="polite">
          {answered && showResults && (
            <p className="text-center text-sm text-[#8b8577]">
              {getPercentage(dilemma.stats.choiceVotes[selectedChoice]) < 50
                ? 'That is a rare take.'
                : 'You are in the majority on this one.'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
