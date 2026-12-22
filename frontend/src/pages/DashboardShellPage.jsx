import { Building2, Loader2, LogOut, ShieldCheck, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import BrandMark from '../components/BrandMark.jsx'
import { logoutUser } from '../store/authSlice.js'
import { ROLE_LABELS } from '../utils/auth.js'

function DashboardShellPage({ title, description }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user, restaurant, isLoggingOut } = useSelector((state) => state.auth)

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser()).unwrap()
      toast.success('Signed out successfully.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err?.message || 'Unable to sign out right now.')
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <header className="border-b border-stone-800 bg-stone-900 text-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandMark tone="light" />

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-orange-500/30 bg-orange-500/15 px-3 py-1 text-xs font-medium text-orange-300 sm:inline-flex">
              {ROLE_LABELS[user?.role] || user?.role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-orange-500 hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4 text-orange-400" aria-hidden="true" />
              )}
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Authenticated Workspace
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-stone-600">{description}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                  Signed In As
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-stone-900">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-stone-600">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-orange-400">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                  Restaurant
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-stone-900">
                  {restaurant?.name}
                </p>
                <p className="truncate text-xs text-stone-600">
                  Slug: {restaurant?.slug}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default DashboardShellPage
