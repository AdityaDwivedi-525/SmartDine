import { UtensilsCrossed } from 'lucide-react'

function BrandMark({ tone = 'dark' }) {
  const isLight = tone === 'light'

  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
        <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
      </div>
      <span
        className={`text-lg font-semibold tracking-tight ${
          isLight ? 'text-white' : 'text-stone-900'
        }`}
      >
        SmartDine
      </span>
    </div>
  )
}

export default BrandMark
