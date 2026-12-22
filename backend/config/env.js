import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config({ quiet: true })

const mongoUriSchema = z
  .string()
  .trim()
  .refine(
    (value) =>
      value.startsWith('mongodb://') || value.startsWith('mongodb+srv://'),
    {
      message: 'must start with mongodb:// or mongodb+srv://',
    },
  )

const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true') return true
    if (normalized === 'false') return false
    if (normalized === '') return undefined
  }
  return value
}, z.boolean().optional())

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
  COOKIE_SECURE: booleanFromEnv,
  COOKIE_SAME_SITE: z
    .preprocess(
      (value) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value,
      z.enum(['lax', 'strict', 'none']).default('lax'),
    ),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  MONGODB_URI: z.preprocess(emptyToUndefined, mongoUriSchema.optional()),
  MONGODB_DB_NAME: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).optional(),
  ),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const invalidKeys = [
    ...new Set(
      parsed.error.issues.map((issue) => issue.path.join('.') || 'env'),
    ),
  ]
  console.error(
    `Invalid environment configuration for: ${invalidKeys.join(', ')}`,
  )
  process.exit(1)
}

const cookieSecure =
  parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production'

if (parsed.data.COOKIE_SAME_SITE === 'none' && !cookieSecure) {
  console.error(
    'Invalid environment configuration for: COOKIE_SECURE (must be true when COOKIE_SAME_SITE=none)',
  )
  process.exit(1)
}

const corsOrigins = parsed.data.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

export const env = {
  NODE_ENV: parsed.data.NODE_ENV,
  PORT: parsed.data.PORT,
  corsOrigins,
  RATE_LIMIT_WINDOW_MS: parsed.data.RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX: parsed.data.RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MS: parsed.data.AUTH_RATE_LIMIT_WINDOW_MS,
  AUTH_RATE_LIMIT_MAX: parsed.data.AUTH_RATE_LIMIT_MAX,
  JWT_SECRET: parsed.data.JWT_SECRET,
  JWT_EXPIRES_IN: parsed.data.JWT_EXPIRES_IN,
  COOKIE_SECURE: cookieSecure,
  COOKIE_SAME_SITE: parsed.data.COOKIE_SAME_SITE,
  BCRYPT_SALT_ROUNDS: parsed.data.BCRYPT_SALT_ROUNDS,
  MONGODB_URI: parsed.data.MONGODB_URI,
  MONGODB_DB_NAME: parsed.data.MONGODB_DB_NAME,
}
