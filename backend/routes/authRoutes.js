import { Router } from 'express'
import {
  createStaffAccount,
  getCurrentUser,
  issueCsrfToken,
  login,
  logout,
  registerOwner,
} from '../controllers/authController.js'
import {
  requireAuth,
  requireRole,
  verifyCsrf,
  verifyOrigin,
} from '../middleware/auth.js'
import {
  loginRateLimiter,
  registerRateLimiter,
} from '../middleware/rateLimiters.js'
import { validateBody } from '../middleware/validate.js'
import { USER_ROLES } from '../models/User.js'
import {
  createStaffSchema,
  loginSchema,
  registerOwnerSchema,
} from '../utils/authSchemas.js'

const router = Router()

router.get('/csrf', issueCsrfToken)

router.post(
  '/register-owner',
  verifyOrigin,
  registerRateLimiter,
  validateBody(registerOwnerSchema),
  registerOwner,
)

router.post(
  '/login',
  verifyOrigin,
  loginRateLimiter,
  validateBody(loginSchema),
  login,
)

router.post('/logout', verifyCsrf, logout)

router.get('/me', requireAuth, getCurrentUser)

router.post(
  '/staff',
  requireAuth,
  verifyCsrf,
  requireRole(USER_ROLES.OWNER),
  validateBody(createStaffSchema),
  createStaffAccount,
)

export default router
