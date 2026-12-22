# SmartDine API Routes

All API routes are prefixed with `/api` and return JSON responses.

## Security Model

- **Authentication**: JWT (`HS256`, issuer `smartdine-api`) stored in an HTTP-only cookie (`sd_access_token`).
- **Cookie settings**: `HttpOnly: true` for the auth cookie, `SameSite: lax` (configurable via `COOKIE_SAME_SITE`), `Secure: true` in production (configurable via `COOKIE_SECURE`), `Path: /`, `Max-Age` matched to `JWT_EXPIRES_IN`.
- **CSRF protection**: Double-submit cookie pattern. State-changing routes protected by `verifyCsrf` require the `x-csrf-token` header to match the readable `sd_csrf_token` cookie (checked with `crypto.timingSafeEqual`) plus an allowed `Origin` header when present.
- **Rate limiting**: Dedicated limiter on login and registration endpoints (`AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MS`; login limiter skips successful logins).
- **Role authorization**: `OWNER`, `KITCHEN`, and `WAITER`. Public registration always forces `OWNER`; staff creation only permits `KITCHEN` or `WAITER` within the owner's `restaurantId`.

---

## Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server liveness check (includes current `database` state). |
| `GET` | `/api/health/db` | Public | Database readiness check (`200` when connected and ping succeeds, `503` otherwise). |

---

## Authentication (`/api/auth`)

### `GET /api/auth/csrf`
Issues or refreshes the CSRF token cookie (`sd_csrf_token`).

- **Auth**: Public
- **Response (`200`)**:
  ```json
  { "success": true, "csrfToken": "<random-token>" }
  ```

### `POST /api/auth/register-owner`
Registers a new restaurant and its initial `OWNER` account. Rejects unknown fields (including any client-supplied `role` or `restaurantId`).

- **Auth**: Public
- **Protection**: Origin check, registration rate limit, strict Zod validation
- **Body**:
  ```json
  {
    "owner": {
      "name": "Asha Rao",
      "email": "asha@spicehouse.in",
      "phone": "+919876543210",
      "password": "Password123"
    },
    "restaurant": {
      "name": "Spice House",
      "slug": "spice-house",
      "phone": "+919876543210",
      "address": {
        "line1": "12 MG Road",
        "city": "Bengaluru",
        "state": "Karnataka",
        "postalCode": "560001"
      }
    }
  }
  ```
- **Responses**:
  - `201`: Sets `sd_access_token` + `sd_csrf_token` cookies; returns `{ success, csrfToken, user, restaurant }`.
  - `400`: Validation error (weak password, invalid/disallowed fields).
  - `409`: Restaurant slug already exists.
  - `429`: Too many registration requests.

### `POST /api/auth/login`
Authenticates an `OWNER`, `KITCHEN`, or `WAITER` account.

- **Auth**: Public
- **Protection**: Origin check, login rate limit (failed attempts only), strict Zod validation, timing-safe dummy comparison on missing users
- **Body**:
  ```json
  {
    "email": "asha@spicehouse.in",
    "password": "Password123",
    "restaurantSlug": "spice-house"
  }
  ```
  `restaurantSlug` is optional unless the same email exists in more than one restaurant.
- **Responses**:
  - `200`: Sets `sd_access_token` + `sd_csrf_token` cookies; returns `{ success, csrfToken, user, restaurant }`.
  - `401`: Invalid email or password.
  - `409`: Multiple restaurants match the email (`restaurantSlug` required).
  - `429`: Too many failed login attempts.

### `POST /api/auth/logout`
Clears `sd_access_token` and `sd_csrf_token` cookies.

- **Auth**: Cookie cleanup (safe even if JWT is expired)
- **Protection**: CSRF (`x-csrf-token` header matching `sd_csrf_token` cookie + Origin check)
- **Responses**:
  - `200`: `{ success: true, message: "Logged out successfully" }`
  - `403`: Missing/invalid CSRF token or disallowed origin.

### `GET /api/auth/me`
Returns the currently authenticated user and restaurant summary (without `passwordHash`).

- **Auth**: `requireAuth` (HTTP-only `sd_access_token` cookie; validates active user, role, `restaurantId`, and active restaurant)
- **Responses**:
  - `200`: `{ success: true, user, restaurant }`
  - `401`: Missing, invalid, expired, or deactivated session.

### `POST /api/auth/staff`
Creates a `KITCHEN` or `WAITER` staff account strictly scoped to the authenticated owner's `restaurantId`.

- **Auth**: `requireAuth` + `requireRole("OWNER")`
- **Protection**: CSRF (`x-csrf-token` + Origin check), strict Zod validation (rejects `role: "OWNER"` and client-supplied `restaurantId`)
- **Body**:
  ```json
  {
    "name": "Chef Kumar",
    "email": "chef@spicehouse.in",
    "phone": "+919876543211",
    "password": "Password123",
    "role": "KITCHEN"
  }
  ```
- **Responses**:
  - `201`: `{ success: true, user }`
  - `400`: Validation error (disallowed role or unexpected fields).
  - `401`: Unauthenticated.
  - `403`: Invalid/missing CSRF token or caller is not an `OWNER`.
  - `409`: Staff email already exists in the owner's restaurant.
