import { z } from 'zod'
import { USER_ROLES } from '../models/User.js'

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    'Password must contain at least one letter and one number',
  )

const addressSchema = z
  .object({
    line1: z.string().trim().min(1, 'Address line 1 is required').max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(1, 'City is required').max(100),
    state: z.string().trim().min(1, 'State is required').max(100),
    postalCode: z.string().trim().min(1, 'Postal code is required').max(20),
    country: z.string().trim().length(2).toUpperCase().optional(),
  })
  .strict()

export const registerOwnerSchema = z
  .object({
    owner: z
      .object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().toLowerCase().email('Invalid email address'),
        phone: z.string().trim().min(7).max(20).optional(),
        password: passwordSchema,
      })
      .strict(),
    restaurant: z
      .object({
        name: z.string().trim().min(2).max(120),
        slug: z
          .string()
          .trim()
          .toLowerCase()
          .regex(
            SLUG_REGEX,
            'Slug may contain only lowercase letters, numbers, and hyphens',
          )
          .optional(),
        email: z.string().trim().toLowerCase().email().optional(),
        phone: z.string().trim().min(7).max(20),
        description: z.string().trim().max(500).optional(),
        currency: z.enum(['INR']).optional(),
        timezone: z.string().trim().min(1).max(60).optional(),
        address: addressSchema,
      })
      .strict(),
  })
  .strict()

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    password: z.string().min(1, 'Password is required').max(128),
    restaurantSlug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(SLUG_REGEX, 'Invalid restaurant slug')
      .optional(),
  })
  .strict()

export const createStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    phone: z.string().trim().min(7).max(20).optional(),
    password: passwordSchema,
    role: z.enum([USER_ROLES.KITCHEN, USER_ROLES.WAITER], {
      message: 'Staff role must be KITCHEN or WAITER',
    }),
  })
  .strict()
