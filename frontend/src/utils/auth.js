export const USER_ROLES = Object.freeze({
  OWNER: 'OWNER',
  KITCHEN: 'KITCHEN',
  WAITER: 'WAITER',
})

export const ROLE_DASHBOARD_ROUTES = Object.freeze({
  [USER_ROLES.OWNER]: '/owner/dashboard',
  [USER_ROLES.KITCHEN]: '/kitchen/dashboard',
  [USER_ROLES.WAITER]: '/waiter/dashboard',
})

export const ROLE_LABELS = Object.freeze({
  [USER_ROLES.OWNER]: 'Restaurant Owner',
  [USER_ROLES.KITCHEN]: 'Kitchen Staff',
  [USER_ROLES.WAITER]: 'Waiter',
})

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function getDashboardRouteForRole(role) {
  return ROLE_DASHBOARD_ROUTES[role] || '/'
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function getPasswordChecks(password) {
  const value = String(password || '')
  return {
    minLength: value.length >= 8,
    hasLetter: /[A-Za-z]/.test(value),
    hasNumber: /\d/.test(value),
  }
}

export function isStrongPassword(password) {
  const checks = getPasswordChecks(password)
  return checks.minLength && checks.hasLetter && checks.hasNumber
}
