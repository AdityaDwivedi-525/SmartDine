import api, { clearCsrfToken, getCsrfToken, setCsrfToken } from './api.js'

export async function fetchCsrfToken() {
  const { data } = await api.get('/auth/csrf')
  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken)
  }
  return data?.csrfToken || null
}

export async function registerOwnerRequest(payload) {
  const { data } = await api.post('/auth/register-owner', payload)
  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken)
  }
  return data
}

export async function loginRequest(payload) {
  const { data } = await api.post('/auth/login', payload)
  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken)
  }
  return data
}

export async function getCurrentUserRequest() {
  const { data } = await api.get('/auth/me')
  return data
}

export async function logoutRequest() {
  if (!getCsrfToken()) {
    await fetchCsrfToken()
  }
  const { data } = await api.post('/auth/logout')
  clearCsrfToken()
  return data
}
