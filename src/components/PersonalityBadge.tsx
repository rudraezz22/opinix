interface PersonalityBadgeProps {
  trait: string
}

export function PersonalityBadge({ trait }: PersonalityBadgeProps) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#3a352d] bg-[#14120f] px-3 py-1 text-xs font-medium text-[#b5aea1]">
      {trait}
    </span>
  )
}
