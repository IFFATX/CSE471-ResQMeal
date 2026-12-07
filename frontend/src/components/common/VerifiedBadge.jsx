import { BadgeCheck } from 'lucide-react'

// Small "Verified" badge shown next to approved accounts
function VerifiedBadge({ size = 'sm' }) {
  const isLarge = size === 'lg'

  return (
    <span
      title="Verified by ResQMeal admin"
      className={`
        inline-flex items-center gap-1 rounded-full font-semibold shrink-0
        bg-[#E3F1FB] text-[#1D6FB8] dark:bg-[#1B3445] dark:text-[#8CC8F2]
        ${isLarge ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs'}
      `}
    >
      <BadgeCheck size={isLarge ? 16 : 13} aria-hidden="true" />
      Verified
    </span>
  )
}

export default VerifiedBadge
