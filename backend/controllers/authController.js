import bcrypt from 'bcrypt'
import { env } from '../config/env.js'
import Restaurant from '../models/Restaurant.js'
import User, { USER_ROLES } from '../models/User.js'
import {
  CSRF_COOKIE_NAME,
  clearAuthCookies,
  createHttpError,
  generateCsrfToken,
  getCsrfCookieOptions,
  sanitizeRestaurant,
  sanitizeUser,
  setAuthCookies,
  signAccessToken,
  slugify,
} from '../utils/auth.js'

let cachedDummyHash = null

async function getDummyHash() {
  if (!cachedDummyHash) {
    cachedDummyHash = await bcrypt.hash(
      'smartdine-dummy-password-for-timing',
      env.BCRYPT_SALT_ROUNDS,
    )
  }
  return cachedDummyHash
}

export function issueCsrfToken(_req, res) {
  const csrfToken = generateCsrfToken()
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions())
  res.status(200).json({
    success: true,
    csrfToken,
  })
}

export async function registerOwner(req, res, next) {
  let createdRestaurantId = null

  try {
    const { owner, restaurant: restaurantInput } = req.body
    const slug = restaurantInput.slug || slugify(restaurantInput.name)

    if (!slug) {
      return next(createHttpError(400, 'Unable to derive a valid restaurant slug'))
    }

    const existingRestaurant = await Restaurant.findOne({ slug }).lean()
    if (existingRestaurant) {
      return next(
        createHttpError(409, 'A restaurant with this slug already exists'),
      )
    }

    const restaurant = await Restaurant.create({
      name: restaurantInput.name,
      slug,
      email: restaurantInput.email || owner.email,
      phone: restaurantInput.phone,
      description: restaurantInput.description || '',
      currency: restaurantInput.currency || 'INR',
      timezone: restaurantInput.timezone || 'Asia/Kolkata',
      address: restaurantInput.address,
      isActive: true,
    })

    createdRestaurantId = restaurant._id

    const passwordHash = await bcrypt.hash(owner.password, env.BCRYPT_SALT_ROUNDS)

    // Hardcode OWNER role regardless of any client input.
    const user = await User.create({
      restaurantId: restaurant._id,
      name: owner.name,
      email: owner.email,
      phone: owner.phone,
      passwordHash,
      role: USER_ROLES.OWNER,
      isActive: true,
      lastLoginAt: new Date(),
    })

    createdRestaurantId = null

    const accessToken = signAccessToken(user)
    const csrfToken = generateCsrfToken()
    setAuthCookies(res, accessToken, csrfToken)

    return res.status(201).json({
      success: true,
      csrfToken,
      user: sanitizeUser(user),
      restaurant: sanitizeRestaurant(restaurant),
    })
  } catch (error) {
    if (createdRestaurantId) {
      await Restaurant.deleteOne({ _id: createdRestaurantId }).catch(() => {})
    }
    return next(error)
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, restaurantSlug } = req.body
    let user = null
    let restaurant = null

    if (restaurantSlug) {
      restaurant = await Restaurant.findOne({
        slug: restaurantSlug,
        isActive: true,
      })
        .select('name slug email phone currency timezone isActive')
        .lean()

      if (restaurant) {
        user = await User.findOne({
          restaurantId: restaurant._id,
          email,
          isActive: true,
        }).select('+passwordHash')
      }
    } else {
      const matches = await User.find({ email, isActive: true })
        .select('+passwordHash')
        .limit(2)

      if (matches.length > 1) {
        return next(
          createHttpError(
            409,
            'Multiple accounts found for this email. Please provide restaurantSlug.',
          ),
        )
      }

      user = matches[0] || null
      if (user) {
        restaurant = await Restaurant.findById(user.restaurantId)
          .select('name slug email phone currency timezone isActive')
          .lean()
      }
    }

    if (!user || !restaurant || !restaurant.isActive) {
      await bcrypt.compare(password, await getDummyHash())
      return next(createHttpError(401, 'Invalid email or password'))
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash)
    if (!passwordMatches) {
      return next(createHttpError(401, 'Invalid email or password'))
    }

    const now = new Date()
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now } })
    user.lastLoginAt = now

    const accessToken = signAccessToken(user)
    const csrfToken = generateCsrfToken()
    setAuthCookies(res, accessToken, csrfToken)

    return res.status(200).json({
      success: true,
      csrfToken,
      user: sanitizeUser(user),
      restaurant: sanitizeRestaurant(restaurant),
    })
  } catch (error) {
    return next(error)
  }
}

export function logout(_req, res) {
  clearAuthCookies(res)
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  })
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
    restaurant: req.restaurant,
  })
}

export async function createStaffAccount(req, res, next) {
  try {
    const { name, email, phone, password, role } = req.body

    // Strictly allow KITCHEN or WAITER only, always scoped to the owner's restaurantId.
    if (role !== USER_ROLES.KITCHEN && role !== USER_ROLES.WAITER) {
      return next(createHttpError(400, 'Staff role must be KITCHEN or WAITER'))
    }

    const existingUser = await User.findOne({
      restaurantId: req.user.restaurantId,
      email,
    }).lean()

    if (existingUser) {
      return next(
        createHttpError(
          409,
          'A user with this email already exists in your restaurant',
        ),
      )
    }

    const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS)

    const staff = await User.create({
      restaurantId: req.user.restaurantId,
      name,
      email,
      phone,
      passwordHash,
      role,
      isActive: true,
    })

    return res.status(201).json({
      success: true,
      user: sanitizeUser(staff),
    })
  } catch (error) {
    return next(error)
  }
}
