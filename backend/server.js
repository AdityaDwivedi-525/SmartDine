import app from './app.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'
import { env } from './config/env.js'

let server
let isShuttingDown = false

async function startServer() {
  if (env.MONGODB_URI) {
    try {
      await connectDatabase()
    } catch {
      // Safe error message already logged by connectDatabase().
      // Continue starting the server so health/readiness endpoints remain available.
    }
  } else {
    console.warn(
      'MONGODB_URI is not set in backend/.env. Starting without database connection.',
    )
  }

  server = app.listen(env.PORT, () => {
    console.log(
      `SmartDine backend listening on port ${env.PORT} (${env.NODE_ENV})`,
    )
  })
}

async function shutdown(signal) {
  if (isShuttingDown) return
  isShuttingDown = true

  console.log(`${signal} received. Shutting down gracefully...`)

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.')
    process.exit(1)
  }, 10000)
  forceExitTimer.unref()

  let exitCode = 0

  if (server) {
    await new Promise((resolve) => {
      server.close((err) => {
        if (err) {
          console.error('Error while closing server:', err.message)
          exitCode = 1
        }
        resolve()
      })
    })
  }

  await disconnectDatabase()
  clearTimeout(forceExitTimer)
  process.exit(exitCode)
}

process.on('SIGINT', () => {
  void shutdown('SIGINT')
})

process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})

void startServer()
