import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-key-with-more-than-32-characters-654321'
process.env.BCRYPT_SALT_ROUNDS = '4'
process.env.AUTH_RATE_LIMIT_MAX = '3'
process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000'
process.env.CORS_ORIGIN = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'

const { default: app } = await import('../app.js')
const { default: User } = await import('../models/User.js')

describe('Auth Login Rate Limiting', () => {
  let server
  let baseUrl
  let originalFind

  before(async () => {
    originalFind = User.find
    User.find = () => {
      const q = {
        select: () => q,
        limit: () => q,
        then: (resolve, reject) => Promise.resolve([]).then(resolve, reject),
      }
      return q
    }

    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  after(async () => {
    User.find = originalFind
    if (server) {
      await new Promise((resolve) => server.close(resolve))
    }
  })

  it('returns 429 after exceeding configured failed login attempts', async () => {
    const statuses = []
    for (let i = 0; i < 4; i += 1) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          email: 'nobody@spicehouse.in',
          password: 'WrongPassword1',
        }),
      })
      statuses.push(res.status)
    }

    assert.deepEqual(statuses, [401, 401, 401, 429])
  })

  it('rejects login from disallowed Origin with 403', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({
        email: 'nobody@spicehouse.in',
        password: 'WrongPassword1',
      }),
    })
    assert.equal(res.status, 403)
  })
})
