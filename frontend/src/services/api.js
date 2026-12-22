import axios from 'axios'

const CSRF_COOKIE_NAME = 'sd_csrf_token'
const CSRF_HEADER_NAME = 'x-csrf-token'
const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete'])

let memoryCsrfToken = null

export function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return null
  const prefix = `${name}=`
  const match = document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
  if (!match) return null
  return decodeURIComponent(match.slice(prefix.length))
}

export function getCsrfToken() {
  return readCookie(CSRF_COOKIE_NAME) || memoryCsrfToken
}

export function setCsrfToken(token) {
  memoryCsrfToken = token || null
}

export function clearCsrfToken() {
  memoryCsrfToken = null
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toLowerCase()
  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCsrfToken()
    if (csrfToken) {
      config.headers = config.headers || {}
      config.headers[CSRF_HEADER_NAME] = csrfToken
    }
  }
  return config
})

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) {
    return error.response.data.message
  }
  if (error?.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Please check that the backend is running.'
  }
  if (error?.message) {
    return error.message
  }
  return fallback
}

export function getFieldErrors(error) {
  const issues = error?.response?.data?.errors
  if (!Array.isArray(issues)) return {}
  return issues.reduce((acc, issue) => {
    if (issue?.path && issue?.message && !acc[issue.path]) {
      acc[issue.path] = issue.message
    }
    return acc
  }, {})
}

export default api
