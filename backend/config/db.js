import mongoose from 'mongoose'
import { env } from './env.js'

const CONNECTION_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

let listenersRegistered = false

function sanitizeError(error) {
  const name = error?.name || 'DatabaseError'
  const rawMessage =
    typeof error?.message === 'string'
      ? error.message
      : 'Unknown database error'

  const message = rawMessage
    .replace(/mongodb(\+srv)?:\/\/[^\s"'<>]+/gi, '[REDACTED_URI]')
    .replace(/\/\/[^/\s:@]+:[^/\s@]+@/g, '//[REDACTED]@')

  return { name, message }
}

function registerConnectionListeners() {
  if (listenersRegistered) return
  listenersRegistered = true

  mongoose.connection.on('connected', () => {
    console.log('MongoDB connected')
  })

  mongoose.connection.on('disconnected', () => {
    console.log('MongoDB disconnected')
  })

  mongoose.connection.on('error', (error) => {
    const safe = sanitizeError(error)
    console.error(`MongoDB connection error (${safe.name}): ${safe.message}`)
  })
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState
  return {
    configured: Boolean(env.MONGODB_URI),
    connected: readyState === 1,
    state: CONNECTION_STATES[readyState] || 'unknown',
  }
}

export async function pingDatabase() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false
  }

  try {
    await mongoose.connection.db.admin().ping()
    return true
  } catch (error) {
    const safe = sanitizeError(error)
    console.error(`MongoDB ping failed (${safe.name}): ${safe.message}`)
    return false
  }
}

export async function connectDatabase() {
  if (!env.MONGODB_URI) {
    console.warn(
      'MONGODB_URI is not configured in backend/.env. Skipping database connection.',
    )
    return false
  }

  registerConnectionListeners()

  if (mongoose.connection.readyState === 1) {
    return true
  }

  const options = {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    autoIndex: false,
    autoCreate: false,
  }

  if (env.MONGODB_DB_NAME) {
    options.dbName = env.MONGODB_DB_NAME
  }

  try {
    await mongoose.connect(env.MONGODB_URI, options)
    return true
  } catch (error) {
    const safe = sanitizeError(error)
    console.error(`Failed to connect to MongoDB (${safe.name}): ${safe.message}`)
    const safeError = new Error('Database connection failed')
    safeError.name = safe.name
    throw safeError
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return
  }

  try {
    await mongoose.disconnect()
  } catch (error) {
    const safe = sanitizeError(error)
    console.error(
      `Failed to disconnect from MongoDB (${safe.name}): ${safe.message}`,
    )
  }
}
