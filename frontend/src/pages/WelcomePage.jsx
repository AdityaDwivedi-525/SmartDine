import { ArrowRight, Layers, Smartphone, Sparkles, Zap } from 'lucide-react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { getDashboardRouteForRole } from '../utils/auth.js'

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Fast Foundation',
    description: 'Powered by Vite and React for instant feedback and quick builds.',
  },
  {
    icon: Smartphone,
    title: 'Responsive by Default',
    description: 'Designed to adapt cleanly across mobile, tablet, and desktop screens.',
  },
  {
    icon: Layers,
    title: 'Ready to Build',
    description: 'Configured with routing, Redux Toolkit state, Axios, and toast alerts.',
  },
]

function WelcomePage() {
  const appName = useSelector((state) => state.app.appName)
  const { isAuthenticated, user } = useSelector((state) => state.auth)

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-600 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
          <span>Smart Dining Platform</span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">
          Welcome to <span className="text-orange-600">{appName}</span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
          A clean, modern platform crafted for seamless restaurant operations,
          secure staff access, and effortless hospitality.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {isAuthenticated && user ? (
            <Link
              to={getDashboardRouteForRole(user.role)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:w-auto"
            >
              <span>Go to Workspace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:w-auto"
              >
                <span>Register Restaurant</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-900 shadow-xs transition hover:border-stone-400 hover:bg-stone-100 sm:w-auto"
              >
                <span>Sign In</span>
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="mt-16 grid w-full grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs transition hover:border-stone-300"
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-stone-900">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {description}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default WelcomePage
