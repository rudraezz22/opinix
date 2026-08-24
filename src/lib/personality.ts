// Lightweight keyword-based personality analysis. Each dilemma response nudges
// a set of trait scores which are persisted in the personality_traits table.

export const PERSONALITY_TRAITS = {
  analytical: { name: 'Analytical' },
  emotional: { name: 'Emotional' },
  riskTolerance: { name: 'Risk Taker' },
  socialIndependence: { name: 'Independent' },
  practicality: { name: 'Practical' },
  creativity: { name: 'Creative' },
} as const

export type PersonalityTraitKey = keyof typeof PERSONALITY_TRAITS

export interface DilemmaAnalysis {
  traits: Partial<Record<PersonalityTraitKey, number>>
  confidence: number
}

const SIGNALS: { keywords: string[]; trait: PersonalityTraitKey; weight: number }[] = [
  {
    keywords: ['logic', 'analy', 'data', 'plan', 'reason', 'think', 'strategy', 'evidence'],
    trait: 'analytical',
    weight: 1,
  },
  {
    keywords: ['feel', 'heart', 'love', 'emotion', 'empath', 'care', 'intuition'],
    trait: 'emotional',
    weight: 1,
  },
  {
    keywords: ['risk', 'adventure', 'bold', 'jump', 'gamble', 'wild', 'spontan', 'unknown'],
    trait: 'riskTolerance',
    weight: 1,
  },
  {
    keywords: ['alone', 'independent', 'myself', 'solo', 'freedom', 'own path'],
    trait: 'socialIndependence',
    weight: 1,
  },
  {
    keywords: ['practical', 'stable', 'safe', 'steady', 'security', 'routine', 'reliable'],
    trait: 'practicality',
    weight: 1,
  },
  {
    keywords: ['create', 'art', 'imagin', 'design', 'story', 'music', 'idea', 'dream'],
    trait: 'creativity',
    weight: 1,
  },
]

/**
 * Produces a rough trait signal for a dilemma answer based on the wording of
 * the chosen option. Confidence grows with the amount of matching signal so
 * early answers move scores more conservatively.
 */
export function analyzeResponse(
  question: string,
  choiceIndex: number,
  choices: string[]
): DilemmaAnalysis {
  void question

  const selected = choices[choiceIndex]?.toLowerCase() ?? ''
  const unselected = choices.filter((_, index) => index !== choiceIndex).join(' ').toLowerCase()

  const traits: Partial<Record<PersonalityTraitKey, number>> = {}
  let totalSignal = 0

  for (const signal of SIGNALS) {
    const matchesSelected = signal.keywords.filter((keyword) => selected.includes(keyword))
    const matchesOther = signal.keywords.filter((keyword) => unselected.includes(keyword))

    if (matchesSelected.length > matchesOther.length) {
      traits[signal.trait] = Math.min(1, 0.4 + signal.weight * 0.2)
      totalSignal += 1
    }
  }

  // No strong textual signal: record a mild neutral nudge toward whichever
  // position the user picked (early vs late options often map to risk).
  if (totalSignal === 0) {
    const lean = choices.length > 1 ? choiceIndex / (choices.length - 1) : 0.5
    traits.riskTolerance = 0.3 + lean * 0.3
    return { traits, confidence: 0.3 }
  }

  return { traits, confidence: 0.6 + Math.min(0.3, totalSignal * 0.1) }
}
