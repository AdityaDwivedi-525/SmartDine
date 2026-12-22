import { Loader2 } from 'lucide-react'

function LoadingScreen({ label = 'Checking your session...' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 text-stone-700">
      <Loader2
        className="h-8 w-8 animate-spin text-orange-600"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </div>
  )
}

export default LoadingScreen
