import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import mongoose from 'mongoose'

// Set deterministic test environment BEFORE importing app/env.
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret-key-with-more-than-32-characters-123456'
process.env.JWT_EXPIRES_IN = '1h'
process.env.BCRYPT_SALT_ROUNDS = '4'
process.env.AUTH_RATE_LIMIT_MAX = '50'
process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000'
process.env.CORS_ORIGIN = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
process.env.COOKIE_SAME_SITE = 'lax'

const { default: app } = await import('../app.js')
const { default: Restaurant } = await import('../models/Restaurant.js')
const { default: User } = await import('../models/User.js')
const { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } = await import(
  '../utils/auth.js'
)

// In-memory store backing mocked Mongoose methods so tests run offline without DB writes.
let restaurants = []
let users = []

function makeQuery(result) {
  const query = {
    select() {
      return query
    },
    limit(n) {
      return makeQuery(Array.isArray(result) ? result.slice(0, n) : result)
    },
    async lean() {
      return result
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected)
    },
  }
  return query
}

function matchFilter(doc, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '_id') return String(doc._id) === String(value)
    if (key === 'restaurantId') return String(doc.restaurantId) === String(value)
    return doc[key] === value
  })
}

function parseSetCookies(response) {
  const list = response.headers.getSetCookie?.() || []
  const jar = {}
  for (const raw of list) {
    const [pair, ...attrs] = raw.split(';').map((part) => part.trim())
    const eqIndex = pair.indexOf('=')
    if (eqIndex > 0) {
      const name = pair.slice(0, eqIndex)
      const value = pair.slice(eqIndex + 1)
      jar[name] = { value, raw, attrs: attrs.map((a) => a.toLowerCase()) }
    }
  }
  return jar
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .filter(([, entry]) => entry.value)
    .map(([name, entry]) => `${name}=${entry.value}`)
    .join('; ')
}

describe('Authentication API', () => {
  let server
  let baseUrl

  const originalMethods = {}

  before(async () => {
    originalMethods.restaurantFindOne = Restaurant.findOne
    originalMethods.restaurantFindById = Restaurant.findById
    originalMethods.restaurantCreate = Restaurant.create
    originalMethods.restaurantDeleteOne = Restaurant.deleteOne
    originalMethods.userFind = User.find
    originalMethods.userFindOne = User.findOne
    originalMethods.userFindById = User.findById
    originalMethods.userCreate = User.create
    originalMethods.userUpdateOne = User.updateOne

    Restaurant.findOne = (filter) =>
      makeQuery(restaurants.find((r) => matchFilter(r, filter)) || null)
    Restaurant.findById = (id) =>
      makeQuery(restaurants.find((r) => String(r._id) === String(id)) || null)
    Restaurant.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      restaurants.push(doc)
      return doc
    }
    Restaurant.deleteOne = async (filter) => {
      restaurants = restaurants.filter((r) => !matchFilter(r, filter))
      return { deletedCount: 1 }
    }

    User.find = (filter) => makeQuery(users.filter((u) => matchFilter(u, filter)))
    User.findOne = (filter) =>
      makeQuery(users.find((u) => matchFilter(u, filter)) || null)
    User.findById = (id) =>
      makeQuery(users.find((u) => String(u._id) === String(id)) || null)
    User.create = async (data) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        lastLoginAt: null,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      users.push(doc)
      return doc
    }
    User.updateOne = async (filter, update) => {
      const target = users.find((u) => matchFilter(u, filter))
      if (target && update?.$set) {
        Object.assign(target, update.$set)
      }
      return { modifiedCount: target ? 1 : 0 }
    }

    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const { port } = server.address()
    baseUrl = `http://127.0.0.1:${port}`
  })

  after(async () => {
    Restaurant.findOne = originalMethods.restaurantFindOne
    Restaurant.findById = originalMethods.restaurantFindById
    Restaurant.create = originalMethods.restaurantCreate
    Restaurant.deleteOne = originalMethods.restaurantDeleteOne
    User.find = originalMethods.userFind
    User.findOne = originalMethods.userFindOne
    User.findById = originalMethods.userFindById
    User.create = originalMethods.userCreate
    User.updateOne = originalMethods.userUpdateOne

    if (server) {
      await new Promise((resolve) => server.close(resolve))
    }
  })

  beforeEach(() => {
    restaurants = []
    users = []
  })

  async function registerSampleOwner(overrides = {}) {
    const payload = {
      owner: {
        name: 'Asha Rao',
        email: 'asha@spicehouse.in',
        phone: '+919876543210',
        password: 'Password123',
        ...(overrides.owner || {}),
      },
      restaurant: {
        name: 'Spice House',
        slug: 'spice-house',
        phone: '+919876543210',
        address: {
          line1: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560001',
        },
        ...(overrides.restaurant || {}),
      },
    }

    const res = await fetch(`${baseUrl}/api/auth/register-owner`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify(payload),
    })
    const body = await res.json()
    const cookies = parseSetCookies(res)
    return { res, body, cookies }
  }

  it('issues a readable CSRF token cookie from GET /api/auth/csrf', async () => {
    const res = await fetch(`${baseUrl}/api/auth/csrf`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.success, true)
    assert.ok(body.csrfToken.length >= 32)

    const cookies = parseSetCookies(res)
    assert.equal(cookies[CSRF_COOKIE_NAME].value, body.csrfToken)
    assert.ok(!cookies[CSRF_COOKIE_NAME].attrs.includes('httponly'))
  })

  it('registers an owner, sets HttpOnly JWT cookie, and hides passwordHash', async () => {
    const { res, body, cookies } = await registerSampleOwner()
    assert.equal(res.status, 201)
    assert.equal(body.success, true)
    assert.equal(body.user.role, 'OWNER')
    assert.equal(body.restaurant.slug, 'spice-house')
    assert.equal('passwordHash' in body.user, false)

    assert.ok(cookies[AUTH_COOKIE_NAME].value)
    assert.ok(cookies[AUTH_COOKIE_NAME].attrs.includes('httponly'))
    assert.ok(cookies[AUTH_COOKIE_NAME].attrs.includes('samesite=lax'))
    assert.ok(cookies[CSRF_COOKIE_NAME].value)
  })

  it('rejects arbitrary role injection during owner registration', async () => {
    const { res, body } = await registerSampleOwner({
      owner: { role: 'WAITER' },
    })
    assert.equal(res.status, 400)
    assert.equal(body.success, false)
    assert.equal(users.length, 0)
    assert.equal(restaurants.length, 0)
  })

  it('rejects duplicate restaurant slug and weak passwords', async () => {
    await registerSampleOwner()
    const dup = await registerSampleOwner({
      owner: { email: 'other@spicehouse.in' },
    })
    assert.equal(dup.res.status, 409)

    const weak = await registerSampleOwner({
      owner: { password: 'short' },
      restaurant: { slug: 'another-place' },
    })
    assert.equal(weak.res.status, 400)
  })

  it('supports login, rejects wrong password, and resolves ambiguous emails via restaurantSlug', async () => {
    await registerSampleOwner({
      owner: { email: 'shared@example.com' },
      restaurant: { name: 'Place One', slug: 'place-one' },
    })
    await registerSampleOwner({
      owner: { email: 'shared@example.com' },
      restaurant: { name: 'Place Two', slug: 'place-two' },
    })

    const ambiguous = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: 'shared@example.com',
        password: 'Password123',
      }),
    })
    assert.equal(ambiguous.status, 409)

    const ok = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: 'shared@example.com',
        password: 'Password123',
        restaurantSlug: 'place-two',
      }),
    })
    assert.equal(ok.status, 200)
    const okBody = await ok.json()
    assert.equal(okBody.restaurant.slug, 'place-two')
    assert.ok(okBody.user.lastLoginAt)

    const badPass = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: 'shared@example.com',
        password: 'WrongPassword1',
        restaurantSlug: 'place-two',
      }),
    })
    assert.equal(badPass.status, 401)
  })

  it('protects GET /api/auth/me and invalidates deactivated users', async () => {
    const unauth = await fetch(`${baseUrl}/api/auth/me`)
    assert.equal(unauth.status, 401)

    const tampered = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=invalid.jwt.token` },
    })
    assert.equal(tampered.status, 401)

    const { cookies, body: regBody } = await registerSampleOwner()
    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeader(cookies) },
    })
    assert.equal(me.status, 200)
    const meBody = await me.json()
    assert.equal(meBody.user.id, regBody.user.id)
    assert.equal('passwordHash' in meBody.user, false)

    // Deactivate user and confirm session is rejected immediately.
    users[0].isActive = false
    const deactivated = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeader(cookies) },
    })
    assert.equal(deactivated.status, 401)
  })

  it('enforces CSRF, owner role, and tenant isolation on POST /api/auth/staff', async () => {
    const { body: ownerBody, cookies: ownerCookies } = await registerSampleOwner()

    // Missing CSRF token
    const noCsrf = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(ownerCookies),
      },
      body: JSON.stringify({
        name: 'Chef Kumar',
        email: 'chef@spicehouse.in',
        password: 'Password123',
        role: 'KITCHEN',
      }),
    })
    assert.equal(noCsrf.status, 403)

    // Owner cannot create another OWNER through staff endpoint
    const badRole = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(ownerCookies),
        [CSRF_HEADER_NAME]: ownerCookies[CSRF_COOKIE_NAME].value,
      },
      body: JSON.stringify({
        name: 'Fake Owner',
        email: 'fake@spicehouse.in',
        password: 'Password123',
        role: 'OWNER',
      }),
    })
    assert.equal(badRole.status, 400)

    // Owner cannot spoof restaurantId in request body
    const spoofTenant = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(ownerCookies),
        [CSRF_HEADER_NAME]: ownerCookies[CSRF_COOKIE_NAME].value,
      },
      body: JSON.stringify({
        name: 'Waiter One',
        email: 'waiter@spicehouse.in',
        password: 'Password123',
        role: 'WAITER',
        restaurantId: String(new mongoose.Types.ObjectId()),
      }),
    })
    assert.equal(spoofTenant.status, 400)

    // Valid KITCHEN creation
    const kitchenRes = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(ownerCookies),
        [CSRF_HEADER_NAME]: ownerCookies[CSRF_COOKIE_NAME].value,
      },
      body: JSON.stringify({
        name: 'Chef Kumar',
        email: 'chef@spicehouse.in',
        password: 'Password123',
        role: 'KITCHEN',
      }),
    })
    assert.equal(kitchenRes.status, 201)
    const kitchenBody = await kitchenRes.json()
    assert.equal(kitchenBody.user.role, 'KITCHEN')
    assert.equal(kitchenBody.user.restaurantId, ownerBody.user.restaurantId)
    assert.equal('passwordHash' in kitchenBody.user, false)

    // Duplicate email within same restaurant
    const dupStaff = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(ownerCookies),
        [CSRF_HEADER_NAME]: ownerCookies[CSRF_COOKIE_NAME].value,
      },
      body: JSON.stringify({
        name: 'Chef Two',
        email: 'chef@spicehouse.in',
        password: 'Password123',
        role: 'WAITER',
      }),
    })
    assert.equal(dupStaff.status, 409)

    // Staff login succeeds, but staff cannot create other staff accounts (403)
    const staffLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        email: 'chef@spicehouse.in',
        password: 'Password123',
      }),
    })
    assert.equal(staffLogin.status, 200)
    const staffCookies = parseSetCookies(staffLogin)

    const forbidden = await fetch(`${baseUrl}/api/auth/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(staffCookies),
        [CSRF_HEADER_NAME]: staffCookies[CSRF_COOKIE_NAME].value,
      },
      body: JSON.stringify({
        name: 'Waiter Two',
        email: 'waiter2@spicehouse.in',
        password: 'Password123',
        role: 'WAITER',
      }),
    })
    assert.equal(forbidden.status, 403)
  })

  it('requires CSRF and clears cookies on POST /api/auth/logout', async () => {
    const { cookies } = await registerSampleOwner()

    const denied = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader(cookies) },
    })
    assert.equal(denied.status, 403)

    const ok = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader(cookies),
        [CSRF_HEADER_NAME]: cookies[CSRF_COOKIE_NAME].value,
      },
    })
    assert.equal(ok.status, 200)
    const cleared = parseSetCookies(ok)
    assert.equal(cleared[AUTH_COOKIE_NAME].value, '')
    assert.equal(cleared[CSRF_COOKIE_NAME].value, '')
  })
})
