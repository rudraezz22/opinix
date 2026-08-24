interface CompatibilityScoreProps {
  score: number
  size?: 'sm' | 'md' | 'lg'
}

export function CompatibilityScore({ score, size = 'md' }: CompatibilityScoreProps) {
  const sizeClass = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
  }[size]

  return (
    <p className={`font-display font-semibold text-[#d9a441] ${sizeClass}`}>
      {score}%
    </p>
  )
}
