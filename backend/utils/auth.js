import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export const AUTH_COOKIE_NAME = 'sd_access_token'
export const CSRF_COOKIE_NAME = 'sd_csrf_token'
export const CSRF_HEADER_NAME = 'x-csrf-token'
export const JWT_ISSUER = 'smartdine-api'

const DURATION_UNITS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
}

export function parseDurationToMs(duration) {
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    return duration * 1000
  }

  if (typeof duration !== 'string') {
    return DURATION_UNITS_MS.d
  }

  const trimmed = duration.trim()
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000
  }

  const match = /^(\d+)([smhd])$/i.exec(trimmed)
  if (!match) {
    return DURATION_UNITS_MS.d
  }

  const value = Number(match[1])
  const unit = match[2].toLowerCase()
  return value * DURATION_UNITS_MS[unit]
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id ?? user.id),
      restaurantId: String(user.restaurantId),
      role: user.role,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      expiresIn: env.JWT_EXPIRES_IN,
    },
  )
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
  })
}

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: parseDurationToMs(env.JWT_EXPIRES_IN),
  }
}

export function getCsrfCookieOptions() {
  return {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: parseDurationToMs(env.JWT_EXPIRES_IN),
  }
}

export function setAuthCookies(res, accessToken, csrfToken) {
  res.cookie(AUTH_COOKIE_NAME, accessToken, getAuthCookieOptions())
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions())
}

export function clearAuthCookies(res) {
  const baseOptions = {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  }
  res.clearCookie(AUTH_COOKIE_NAME, { ...baseOptions, httpOnly: true })
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseOptions, httpOnly: false })
}

export function sanitizeUser(user) {
  return {
    id: String(user._id ?? user.id),
    restaurantId: String(user.restaurantId),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  }
}

export function sanitizeRestaurant(restaurant) {
  return {
    id: String(restaurant._id ?? restaurant.id),
    name: restaurant.name,
    slug: restaurant.slug,
    email: restaurant.email ?? null,
    phone: restaurant.phone ?? null,
    currency: restaurant.currency ?? 'INR',
    timezone: restaurant.timezone ?? 'Asia/Kolkata',
    isActive: restaurant.isActive,
  }
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}
