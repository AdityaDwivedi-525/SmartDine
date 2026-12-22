import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Store,
  User,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import FormInput from '../components/FormInput.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'
import { clearAuthError, registerOwner } from '../store/authSlice.js'
import {
  EMAIL_REGEX,
  SLUG_REGEX,
  getDashboardRouteForRole,
  getPasswordChecks,
  isStrongPassword,
  slugify,
} from '../utils/auth.js'

const INITIAL_FORM = {
  ownerName: '',
  ownerEmail: '',
  ownerPhone: '',
  password: '',
  confirmPassword: '',
  restaurantName: '',
  restaurantSlug: '',
  restaurantPhone: '',
  restaurantEmail: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
}

const BACKEND_FIELD_MAP = {
  'owner.name': 'ownerName',
  'owner.email': 'ownerEmail',
  'owner.phone': 'ownerPhone',
  'owner.password': 'password',
  'restaurant.name': 'restaurantName',
  'restaurant.slug': 'restaurantSlug',
  'restaurant.phone': 'restaurantPhone',
  'restaurant.email': 'restaurantEmail',
  'restaurant.address.line1': 'line1',
  'restaurant.address.line2': 'line2',
  'restaurant.address.city': 'city',
  'restaurant.address.state': 'state',
  'restaurant.address.postalCode': 'postalCode',
}

function RegisterOwnerPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { isLoading } = useSelector((state) => state.auth)

  const [form, setForm] = useState(INITIAL_FORM)
  const [slugTouched, setSlugTouched] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')

  useEffect(() => {
    dispatch(clearAuthError())
  }, [dispatch])

  const passwordChecks = getPasswordChecks(form.password)

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'restaurantName' && !slugTouched) {
        next.restaurantSlug = slugify(value)
      }
      return next
    })

    if (name === 'restaurantSlug') {
      setSlugTouched(true)
    }

    setErrors((prev) => ({
      ...prev,
      [name]: '',
      ...(name === 'restaurantName' && !slugTouched
        ? { restaurantSlug: '' }
        : {}),
    }))
    setFormError('')
  }

  const validate = () => {
    const nextErrors = {}
    const ownerName = form.ownerName.trim()
    const ownerEmail = form.ownerEmail.trim().toLowerCase()
    const ownerPhone = form.ownerPhone.trim()
    const restaurantName = form.restaurantName.trim()
    const restaurantSlug = form.restaurantSlug.trim().toLowerCase()
    const restaurantPhone = form.restaurantPhone.trim()
    const restaurantEmail = form.restaurantEmail.trim().toLowerCase()

    if (ownerName.length < 2) {
      nextErrors.ownerName = 'Full name must be at least 2 characters'
    }
    if (!EMAIL_REGEX.test(ownerEmail)) {
      nextErrors.ownerEmail = 'Enter a valid owner email address'
    }
    if (ownerPhone && (ownerPhone.length < 7 || ownerPhone.length > 20)) {
      nextErrors.ownerPhone = 'Phone number must be between 7 and 20 characters'
    }
    if (!isStrongPassword(form.password)) {
      nextErrors.password =
        'Use at least 8 characters with one letter and one number'
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match'
    }

    if (restaurantName.length < 2) {
      nextErrors.restaurantName = 'Restaurant name must be at least 2 characters'
    }
    if (restaurantSlug && !SLUG_REGEX.test(restaurantSlug)) {
      nextErrors.restaurantSlug =
        'Use only lowercase letters, numbers, and hyphens'
    }
    if (restaurantPhone.length < 7 || restaurantPhone.length > 20) {
      nextErrors.restaurantPhone =
        'Business phone must be between 7 and 20 characters'
    }
    if (restaurantEmail && !EMAIL_REGEX.test(restaurantEmail)) {
      nextErrors.restaurantEmail = 'Enter a valid business email address'
    }

    if (!form.line1.trim()) {
      nextErrors.line1 = 'Address line 1 is required'
    }
    if (!form.city.trim()) {
      nextErrors.city = 'City is required'
    }
    if (!form.state.trim()) {
      nextErrors.state = 'State is required'
    }
    if (!form.postalCode.trim()) {
      nextErrors.postalCode = 'Postal code is required'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return

    const owner = {
      name: form.ownerName.trim(),
      email: form.ownerEmail.trim().toLowerCase(),
      password: form.password,
    }
    if (form.ownerPhone.trim()) {
      owner.phone = form.ownerPhone.trim()
    }

    const address = {
      line1: form.line1.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: 'IN',
    }
    if (form.line2.trim()) {
      address.line2 = form.line2.trim()
    }

    const restaurant = {
      name: form.restaurantName.trim(),
      phone: form.restaurantPhone.trim(),
      address,
    }
    if (form.restaurantSlug.trim()) {
      restaurant.slug = form.restaurantSlug.trim().toLowerCase()
    }
    if (form.restaurantEmail.trim()) {
      restaurant.email = form.restaurantEmail.trim().toLowerCase()
    }

    try {
      const result = await dispatch(
        registerOwner({ owner, restaurant }),
      ).unwrap()
      toast.success(
        `${result.restaurant.name} registered! Welcome, ${result.user.name}.`,
      )
      navigate(getDashboardRouteForRole(result.user.role), { replace: true })
    } catch (err) {
      const message =
        err?.message || 'Unable to register your restaurant right now.'
      setFormError(message)

      if (err?.fieldErrors) {
        const mapped = {}
        for (const [path, msg] of Object.entries(err.fieldErrors)) {
          const localKey = BACKEND_FIELD_MAP[path]
          if (localKey) mapped[localKey] = msg
        }
        if (Object.keys(mapped).length > 0) {
          setErrors((prev) => ({ ...prev, ...mapped }))
        }
      }

      toast.error(message)
    }
  }

  return (
    <AuthLayout
      title="Register your restaurant"
      subtitle="Create your owner account and restaurant profile to get started on SmartDine."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-7">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {formError}
          </div>
        ) : null}

        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2.5">
            <User className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-800">
              Owner Account
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              id="reg-owner-name"
              name="ownerName"
              label="Full name"
              placeholder="Your full name"
              value={form.ownerName}
              onChange={handleChange}
              error={errors.ownerName}
              autoComplete="name"
              icon={User}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-owner-phone"
              name="ownerPhone"
              type="tel"
              label="Phone (optional)"
              placeholder="+91 98765 43210"
              value={form.ownerPhone}
              onChange={handleChange}
              error={errors.ownerPhone}
              autoComplete="tel"
              icon={Phone}
              disabled={isLoading}
            />
          </div>

          <FormInput
            id="reg-owner-email"
            name="ownerEmail"
            type="email"
            label="Owner email"
            placeholder="owner@restaurant.com"
            value={form.ownerEmail}
            onChange={handleChange}
            error={errors.ownerEmail}
            autoComplete="email"
            icon={Mail}
            required
            disabled={isLoading}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PasswordInput
              id="reg-password"
              name="password"
              label="Password"
              placeholder="Create a strong password"
              value={form.password}
              onChange={handleChange}
              error={errors.password}
              autoComplete="new-password"
              required
              disabled={isLoading}
            />

            <PasswordInput
              id="reg-confirm-password"
              name="confirmPassword"
              label="Confirm password"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              autoComplete="new-password"
              required
              disabled={isLoading}
            />
          </div>

          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
            {[
              { ok: passwordChecks.minLength, label: 'At least 8 characters' },
              { ok: passwordChecks.hasLetter, label: 'Contains a letter' },
              { ok: passwordChecks.hasNumber, label: 'Contains a number' },
            ].map(({ ok, label }) => (
              <li
                key={label}
                className={`inline-flex items-center gap-1.5 ${
                  ok ? 'text-emerald-700' : 'text-stone-500'
                }`}
              >
                {ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2.5">
            <Store className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-800">
              Restaurant Details
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              id="reg-restaurant-name"
              name="restaurantName"
              label="Restaurant name"
              placeholder="e.g. Spice House"
              value={form.restaurantName}
              onChange={handleChange}
              error={errors.restaurantName}
              autoComplete="organization"
              icon={Store}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-restaurant-slug"
              name="restaurantSlug"
              label="Restaurant slug"
              placeholder="spice-house"
              helperText="Unique URL identifier (lowercase, numbers, hyphens)."
              value={form.restaurantSlug}
              onChange={handleChange}
              error={errors.restaurantSlug}
              icon={Building2}
              disabled={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              id="reg-restaurant-phone"
              name="restaurantPhone"
              type="tel"
              label="Business phone"
              placeholder="+91 98765 43210"
              value={form.restaurantPhone}
              onChange={handleChange}
              error={errors.restaurantPhone}
              autoComplete="tel"
              icon={Phone}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-restaurant-email"
              name="restaurantEmail"
              type="email"
              label="Business email (optional)"
              placeholder="Defaults to owner email"
              value={form.restaurantEmail}
              onChange={handleChange}
              error={errors.restaurantEmail}
              icon={Mail}
              disabled={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              id="reg-line1"
              name="line1"
              label="Address line 1"
              placeholder="Street address"
              value={form.line1}
              onChange={handleChange}
              error={errors.line1}
              autoComplete="street-address"
              icon={MapPin}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-line2"
              name="line2"
              label="Address line 2 (optional)"
              placeholder="Suite, floor, or landmark"
              value={form.line2}
              onChange={handleChange}
              error={errors.line2}
              disabled={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormInput
              id="reg-city"
              name="city"
              label="City"
              placeholder="Bengaluru"
              value={form.city}
              onChange={handleChange}
              error={errors.city}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-state"
              name="state"
              label="State"
              placeholder="Karnataka"
              value={form.state}
              onChange={handleChange}
              error={errors.state}
              required
              disabled={isLoading}
            />

            <FormInput
              id="reg-postal"
              name="postalCode"
              label="Postal code"
              placeholder="560001"
              value={form.postalCode}
              onChange={handleChange}
              error={errors.postalCode}
              autoComplete="postal-code"
              required
              disabled={isLoading}
            />
          </div>
        </section>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Register Restaurant</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="border-t border-stone-200 pt-5 text-center text-sm text-stone-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-orange-600 transition hover:text-orange-700"
          >
            Sign in
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export default RegisterOwnerPage
