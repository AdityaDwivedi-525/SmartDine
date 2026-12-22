import { ChefHat, ShieldCheck, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandMark from '../components/BrandMark.jsx'

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Secure role-based access',
    description:
      'Dedicated sign-in workflows for owners, kitchen staff, and waiters.',
  },
  {
    icon: ChefHat,
    title: 'Kitchen & floor ready',
    description:
      'Keep your dining room, tables, and kitchen aligned from one platform.',
  },
  {
    icon: Smartphone,
    title: 'Built for every screen',
    description:
      'Responsive experience across phones, tablets, and front-desk displays.',
  },
]

function AuthLayout({
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-md',
}) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-stone-50 lg:grid-cols-12">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-stone-900 p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-orange-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-orange-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <Link to="/" className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-500 rounded-xl">
            <BrandMark tone="light" />
          </Link>
        </div>

        <div className="relative z-10 my-12 space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-300">
              Smart Restaurant Operations
            </span>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
              Run your dining room with calm precision.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-stone-300">
              Manage your restaurant team, menus, and service workflows with
              isolated, cookie-secured accounts built for daily hospitality.
            </p>
          </div>

          <ul className="space-y-5">
            {FEATURES.map(({ icon: Icon, title: itemTitle, description }) => (
              <li key={itemTitle} className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-orange-400">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {itemTitle}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-stone-500">
          Protected with HTTP-only session cookies and CSRF verification.
        </p>
      </aside>

      <main className="flex flex-col lg:col-span-7">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 lg:hidden">
          <Link to="/">
            <BrandMark tone="dark" />
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
          <div className={`w-full ${maxWidthClass}`}>
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-2 text-sm text-stone-600">{subtitle}</p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default AuthLayout
