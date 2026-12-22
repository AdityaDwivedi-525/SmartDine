import crypto from 'node:crypto'
import { env } from '../config/env.js'
import Restaurant from '../models/Restaurant.js'
import User from '../models/User.js'
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  createHttpError,
  sanitizeRestaurant,
  sanitizeUser,
  verifyAccessToken,
} from '../utils/auth.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function isAllowedOrigin(origin) {
  if (!origin) return true
  return env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)
}

function safeTokenEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false
  }
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) {
    return false
  }
  return crypto.timingSafeEqual(bufA, bufB)
}

export function verifyOrigin(req, _res, next) {
  const origin = req.get('origin')
  if (!isAllowedOrigin(origin)) {
    return next(createHttpError(403, 'Origin not allowed'))
  }
  return next()
}

export function verifyCsrf(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next()
  }

  const origin = req.get('origin')
  if (!isAllowedOrigin(origin)) {
    return next(createHttpError(403, 'Origin not allowed'))
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME]
  const headerToken = req.get(CSRF_HEADER_NAME)

  if (!safeTokenEquals(cookieToken, headerToken)) {
    return next(createHttpError(403, 'Invalid or missing CSRF token'))
  }

  return next()
}

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME]

    if (!token) {
      return next(createHttpError(401, 'Authentication required'))
    }

    let payload
    try {
      payload = verifyAccessToken(token)
    } catch {
      return next(createHttpError(401, 'Invalid or expired session'))
    }

    if (!payload?.sub || !payload?.restaurantId || !payload?.role) {
      return next(createHttpError(401, 'Invalid session payload'))
    }

    const user = await User.findById(payload.sub)
      .select('restaurantId name email phone role isActive lastLoginAt createdAt updatedAt')
      .lean()

    if (
      !user ||
      !user.isActive ||
      String(user.restaurantId) !== String(payload.restaurantId) ||
      user.role !== payload.role
    ) {
      return next(createHttpError(401, 'Invalid or inactive user session'))
    }

    const restaurant = await Restaurant.findById(user.restaurantId)
      .select('name slug email phone currency timezone isActive')
      .lean()

    if (!restaurant || !restaurant.isActive) {
      return next(createHttpError(401, 'Restaurant account is inactive'))
    }

    req.user = sanitizeUser(user)
    req.restaurantId = String(user.restaurantId)
    req.restaurant = sanitizeRestaurant(restaurant)

    return next()
  } catch (error) {
    return next(error)
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(createHttpError(401, 'Authentication required'))
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(createHttpError(403, 'Forbidden: insufficient permissions'))
    }

    return next()
  }
}
