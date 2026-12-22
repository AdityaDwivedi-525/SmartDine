import { ArrowRight, Building2, Loader2, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import FormInput from '../components/FormInput.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'
import { clearAuthError, loginUser } from '../store/authSlice.js'
import {
  EMAIL_REGEX,
  SLUG_REGEX,
  getDashboardRouteForRole,
} from '../utils/auth.js'

function LoginPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { isLoading } = useSelector((state) => state.auth)

  const [form, setForm] = useState({
    email: '',
    password: '',
    restaurantSlug: '',
  })
  const [showSlugField, setShowSlugField] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  useEffect(() => {
    dispatch(clearAuthError())
  }, [dispatch])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
    setFormError('')
  }

  const validate = () => {
    const nextErrors = {}
    const email = form.email.trim().toLowerCase()
    const slug = form.restaurantSlug.trim().toLowerCase()

    if (!email) {
      nextErrors.email = 'Email address is required'
    } else if (!EMAIL_REGEX.test(email)) {
      nextErrors.email = 'Enter a valid email address'
    }

    if (!form.password) {
      nextErrors.password = 'Password is required'
    }

    if (slug && !SLUG_REGEX.test(slug)) {
      nextErrors.restaurantSlug =
        'Use only lowercase letters, numbers, and hyphens'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return

    const payload = {
      email: form.email.trim().toLowerCase(),
      password: form.password,
    }
    const slug = form.restaurantSlug.trim().toLowerCase()
    if (slug) {
      payload.restaurantSlug = slug
    }

    try {
      const result = await dispatch(loginUser(payload)).unwrap()
      toast.success(`Welcome back, ${result.user.name}!`)

      const defaultRoute = getDashboardRouteForRole(result.user.role)
      const fromPath = location.state?.from?.pathname
      const target =
        fromPath && fromPath.startsWith(`/${result.user.role.toLowerCase()}`)
          ? fromPath
          : defaultRoute

      navigate(target, { replace: true })
    } catch (err) {
      const message = err?.message || 'Unable to sign in. Please try again.'
      setFormError(message)
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...err.fieldErrors }))
      }
      if (err?.status === 409) {
        setShowSlugField(true)
      }
      toast.error(message)
    }
  }

  return (
    <AuthLayout
      title="Sign in to SmartDine"
      subtitle="Access your owner, kitchen, or waiter workspace with your restaurant account."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {formError}
          </div>
        ) : null}

        <FormInput
          id="login-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="you@restaurant.com"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
          autoComplete="email"
          icon={Mail}
          required
          disabled={isLoading}
        />

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
          autoComplete="current-password"
          required
          disabled={isLoading}
        />

        <div>
          {!showSlugField ? (
            <button
              type="button"
              onClick={() => setShowSlugField(true)}
              className="cursor-pointer text-xs font-medium text-orange-600 transition hover:text-orange-700"
            >
              Use the same email at multiple restaurants? Add restaurant slug
            </button>
          ) : (
            <FormInput
              id="login-slug"
              name="restaurantSlug"
              type="text"
              label="Restaurant slug"
              placeholder="e.g. spice-house"
              helperText="Optional unless your email is registered at more than one restaurant."
              value={form.restaurantSlug}
              onChange={handleChange}
              error={errors.restaurantSlug}
              autoComplete="organization"
              icon={Building2}
              disabled={isLoading}
            />
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="border-t border-stone-200 pt-5 text-center text-sm text-stone-600">
          Setting up a new restaurant?{' '}
          <Link
            to="/register"
            className="font-semibold text-orange-600 transition hover:text-orange-700"
          >
            Create an owner account
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default LoginPage
