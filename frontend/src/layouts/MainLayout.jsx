import { useSelector } from 'react-redux'
import { Link, Outlet } from 'react-router-dom'
import BrandMark from '../components/BrandMark.jsx'
import { getDashboardRouteForRole } from '../utils/auth.js'

const CURRENT_YEAR = new Date().getFullYear()

function MainLayout() {
  const { isAuthenticated, user } = useSelector((state) => state.auth)

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandMark />
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated && user ? (
              <Link
                to={getDashboardRouteForRole(user.role)}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 sm:text-sm"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 hover:text-stone-900 sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-orange-700 sm:text-sm"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-stone-500 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; {CURRENT_YEAR} SmartDine. All rights reserved.</p>
          <p>React &bull; Vite &bull; Tailwind CSS</p>
        </div>
      </footer>
    </div>
  )
}

export default MainLayout
