import { getDatabaseStatus, pingDatabase } from '../config/db.js'
import { env } from '../config/env.js'

export function getHealth(_req, res) {
  const database = getDatabaseStatus()

  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'smartdine-backend',
    environment: env.NODE_ENV,
    database: database.state,
    timestamp: new Date().toISOString(),
    uptime: Number(process.uptime().toFixed(2)),
  })
}

export async function getDatabaseReadiness(_req, res) {
  const status = getDatabaseStatus()
  const reachable = status.connected ? await pingDatabase() : false
  const ready = status.connected && reachable

  res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? 'ready' : 'not_ready',
    database: {
      configured: status.configured,
      connected: status.connected,
      reachable,
      state: status.state,
    },
    timestamp: new Date().toISOString(),
  })
}
