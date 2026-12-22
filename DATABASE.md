# SmartDine Database Schema Documentation

This document describes the Mongoose data models defined under `backend/models/`. All schemas enable `timestamps: true` (`createdAt`, `updatedAt`).

> Note: `backend/config/db.js` connects with `autoIndex: false` and `autoCreate: false`. Indexes documented below should be synced explicitly during controlled deployment/migration steps.

---

## Multi-Tenant Data Isolation

SmartDine isolates tenant data strictly by `restaurantId`:

- Every restaurant-owned collection (`User`, `Table`, `Category`, `MenuItem`, `DiningSession`, `Order`, `OrderChange`, `Payment`, `Notification`, `Feedback`) stores a **required** `restaurantId` (`ObjectId` referencing `Restaurant`).
- Compound indexes lead with `restaurantId` so queries filter efficiently within a single tenant without redundant single-field indexes.
- Unique constraints (user emails, table numbers, category slugs/names, menu item names per category, session codes, active table sessions, order numbers, idempotency keys, provider payment IDs, notification dedupe keys, feedback per session) are scoped by `restaurantId`.
- `Table.qrToken` is globally unique so scanning a QR code unambiguously resolves the exact table and its owning `restaurantId`.
- **Service-layer invariants**: Before creating or updating documents with cross-collection references, services must verify ownership matches the active `restaurantId`:
  - `MenuItem.categoryId` → `category.restaurantId === menuItem.restaurantId`
  - `DiningSession.tableId` → `table.restaurantId === session.restaurantId`
  - `DiningSession.assignedWaiterId` / `openedBy` / `closedBy` → `user.restaurantId === session.restaurantId`
  - `Order.tableId`, `Order.diningSessionId`, `Order.items[].menuItemId`, `Order.placedBy` → match `order.restaurantId` (and `order.tableId === session.tableId`)
  - `OrderChange.orderId`, `OrderChange.diningSessionId`, `OrderChange.tableId`, `OrderChange.requestedBy`/`reviewedBy` → match `orderChange.restaurantId`
  - `Payment.tableId`, `Payment.diningSessionId`, `Payment.orderIds[]`, `Payment.processedBy` → match `payment.restaurantId`
  - `Notification` / `Feedback` references (`tableId`, `diningSessionId`, `orderId`, `recipientUserId`) → match document `restaurantId`
- Every read, update, and delete query for tenant-owned data must include `restaurantId` in the filter.

---

## Entity Relationships

```mermaid
erDiagram
    RESTAURANT ||--o{ USER : employs
    RESTAURANT ||--o{ TABLE : owns
    RESTAURANT ||--o{ CATEGORY : defines
    RESTAURANT ||--o{ MENU_ITEM : offers
    RESTAURANT ||--o{ DINING_SESSION : hosts
    CATEGORY ||--o{ MENU_ITEM : groups
    TABLE ||--o{ DINING_SESSION : tracks
    USER ||--o{ DINING_SESSION : assigned_to
    DINING_SESSION ||--o{ ORDER : contains
    ORDER ||--o{ ORDER_CHANGE : logs
    DINING_SESSION ||--o{ PAYMENT : settled_by
    DINING_SESSION ||--o{ NOTIFICATION : triggers
    DINING_SESSION ||--o| FEEDBACK : receives
    ORDER }o--o{ PAYMENT : paid_by
    ORDER ||--o{ NOTIFICATION : alerts
```

---

## Collections

### 1. `Restaurant` (`backend/models/Restaurant.js`)

Stores business profile and operational details for each restaurant tenant.

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `name` | String | Yes | — | Trimmed, 2–120 chars |
| `slug` | String | Yes | — | Lowercase, trimmed, URL-safe (`a-z`, `0-9`, `-`) |
| `description` | String | No | `""` | Trimmed, max 500 chars |
| `cuisineTypes` | String[] | No | `[]` | Trimmed entries, max 40 chars each |
| `email` | String | Yes | — | Lowercase, trimmed, valid email format |
| `phone` | String | Yes | — | Trimmed, 7–20 chars |
| `address` | Subdocument | Yes | — | `_id: false` — `line1`, `line2`, `city`, `state`, `postalCode`, `country` (default `"IN"`) |
| `gstNumber` | String | No | — | Uppercase, 15-char alphanumeric if provided |
| `fssaiLicense` | String | No | — | Trimmed, max 30 chars |
| `currency` | String | Yes | `"INR"` | Enum: `INR` |
| `timezone` | String | Yes | `"Asia/Kolkata"` | Trimmed |
| `openingHours` | Subdocument[] | No | `[]` | `_id: false` — `{ day, openTime, closeTime, isClosed }`; unique days, 24h `HH:MM` format |
| `logoUrl` | String | No | — | Trimmed, max 500 chars |
| `isActive` | Boolean | No | `true` | Soft activation flag |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_restaurant_slug`: `{ slug: 1 }` (**unique**)
- `idx_restaurant_active`: `{ isActive: 1 }`

---

### 2. `User` (`backend/models/User.js`)

Stores restaurant staff and owner accounts.

- Exported constant: `USER_ROLES` = `{ OWNER: "OWNER", KITCHEN: "KITCHEN", WAITER: "WAITER" }`

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `name` | String | Yes | — | Trimmed, 2–100 chars |
| `email` | String | Yes | — | Lowercase, trimmed, valid email format |
| `phone` | String | No | — | Trimmed, 7–20 chars |
| `passwordHash` | String | Yes | — | `select: false`; also stripped in `toJSON` / `toObject` transforms |
| `role` | String | Yes | — | Enum: `OWNER`, `KITCHEN`, `WAITER` |
| `isActive` | Boolean | No | `true` | Enables disabling staff accounts without deletion |
| `lastLoginAt` | Date | No | `null` | Last successful login timestamp |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_user_email_per_restaurant`: `{ restaurantId: 1, email: 1 }` (**unique**)
- `idx_user_restaurant_role_active`: `{ restaurantId: 1, role: 1, isActive: 1 }`

---

### 3. `Table` (`backend/models/Table.js`)

Stores physical dining tables and QR tokens used for table-specific ordering.

- Exported constants/helpers: `TABLE_STATUSES` (`AVAILABLE`, `OCCUPIED`, `RESERVED`, `OUT_OF_SERVICE`), `generateQrToken()` (24 random bytes encoded as URL-safe `base64url`, 32 chars)

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableNumber` | String | Yes | — | Uppercase, trimmed, 1–20 chars (e.g., `T1`, `A-12`) |
| `label` | String | No | `""` | Trimmed, max 60 chars (e.g., `Window Booth`) |
| `section` | String | No | `"Main"` | Trimmed, max 60 chars |
| `capacity` | Number | Yes | — | Integer, 1–50 |
| `qrToken` | String | Yes | `generateQrToken()` | Cryptographically random URL-safe token, min 16 chars |
| `qrTokenRotatedAt` | Date | No | `Date.now` | Tracks last QR token regeneration |
| `status` | String | Yes | `"AVAILABLE"` | Enum: `AVAILABLE`, `OCCUPIED`, `RESERVED`, `OUT_OF_SERVICE` |
| `isActive` | Boolean | No | `true` | Enables retiring tables safely |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_table_number_per_restaurant`: `{ restaurantId: 1, tableNumber: 1 }` (**unique**)
- `unique_table_qr_token`: `{ qrToken: 1 }` (**unique**)
- `idx_table_restaurant_status_active`: `{ restaurantId: 1, status: 1, isActive: 1 }`

---

### 4. `Category` (`backend/models/Category.js`)

Organizes menu items within a restaurant.

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `name` | String | Yes | — | Trimmed, 1–80 chars |
| `slug` | String | Yes | — | Lowercase, trimmed, URL-safe (`a-z`, `0-9`, `-`) |
| `description` | String | No | `""` | Trimmed, max 300 chars |
| `displayOrder` | Number | No | `0` | Non-negative integer |
| `isActive` | Boolean | No | `true` | Controls menu visibility |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_category_slug_per_restaurant`: `{ restaurantId: 1, slug: 1 }` (**unique**)
- `unique_category_name_per_restaurant`: `{ restaurantId: 1, name: 1 }` (**unique**, collation `{ locale: "en", strength: 2 }` for case-insensitive uniqueness)
- `idx_category_restaurant_active_order`: `{ restaurantId: 1, isActive: 1, displayOrder: 1 }`

---

### 5. `MenuItem` (`backend/models/MenuItem.js`)

Stores dishes and drinks with one or more portion variants priced in **integer paise** (e.g., ₹249.50 → `24950`) to avoid floating-point rounding errors.

- Exported constants: `DIETARY_TYPES` (`VEG`, `NON_VEG`, `VEGAN`, `EGG`), `SPICE_LEVELS` (`NONE`, `MILD`, `MEDIUM`, `HOT`, `EXTRA_HOT`)

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `categoryId` | ObjectId → `Category` | Yes | — | Must belong to the same `restaurantId` |
| `name` | String | Yes | — | Trimmed, 1–120 chars |
| `description` | String | No | `""` | Trimmed, max 600 chars |
| `imageUrl` | String | No | — | Trimmed, max 500 chars |
| `dietaryType` | String | Yes | `"VEG"` | Enum: `VEG`, `NON_VEG`, `VEGAN`, `EGG` |
| `spiceLevel` | String | No | `"NONE"` | Enum: `NONE`, `MILD`, `MEDIUM`, `HOT`, `EXTRA_HOT` |
| `allergens` | String[] | No | `[]` | Trimmed entries, max 40 chars each |
| `tags` | String[] | No | `[]` | Lowercase trimmed entries, max 30 chars each |
| `variants` | Subdocument[] | Yes | — | At least 1 variant; unique case-insensitive `name`; at most 1 `isDefault: true` (first variant auto-marked default if none specified) |
| `preparationTimeMinutes` | Number | No | `15` | Integer, 0–240 |
| `isAvailable` | Boolean | No | `true` | Item-level availability |
| `isFeatured` | Boolean | No | `false` | Highlight flag |
| `displayOrder` | Number | No | `0` | Non-negative integer |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Portion Variant Subdocument (`_id: true`)**

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `name` | String | Yes | — | Trimmed, 1–50 chars (e.g., `Half`, `Full`, `Regular`, `Large`) |
| `pricePaise` | Number | Yes | — | Non-negative **integer** in paise |
| `servingSize` | String | No | `""` | Trimmed, max 50 chars (e.g., `300 ml`, `2 pcs`) |
| `sku` | String | No | — | Uppercase, trimmed, max 40 chars |
| `isAvailable` | Boolean | No | `true` | Variant-level availability |
| `isDefault` | Boolean | No | `false` | Default selected portion |

**Indexes**

- `unique_menu_item_name_per_category`: `{ restaurantId: 1, categoryId: 1, name: 1 }` (**unique**, collation `{ locale: "en", strength: 2 }`)
- `idx_menu_item_restaurant_category_order`: `{ restaurantId: 1, categoryId: 1, isAvailable: 1, displayOrder: 1 }`
- `idx_menu_item_restaurant_dietary`: `{ restaurantId: 1, dietaryType: 1, isAvailable: 1 }`

---

### 6. `DiningSession` (`backend/models/DiningSession.js`)

Tracks each table visit from seating/QR scan until billing completion or cancellation.

- Exported constants/helpers:
  - `SESSION_STATUSES`: `ACTIVE`, `BILL_REQUESTED`, `CLOSED`, `CANCELLED`
  - `ACTIVE_SESSION_STATUSES`: `["ACTIVE", "BILL_REQUESTED"]`
  - `generateSessionCode()`: 6 random bytes encoded as 12-char uppercase hex

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | Yes | — | Must belong to the same `restaurantId` |
| `assignedWaiterId` | ObjectId → `User` | No | `null` | Optional waiter assigned to the visit |
| `sessionCode` | String | Yes | `generateSessionCode()` | Uppercase, trimmed, 4–32 chars |
| `guestCount` | Number | Yes | — | Integer, 1–50 |
| `status` | String | Yes | `"ACTIVE"` | Enum: `ACTIVE`, `BILL_REQUESTED`, `CLOSED`, `CANCELLED` |
| `openedBy` | ObjectId → `User` | No | `null` | `null` when opened directly by a guest via QR |
| `closedBy` | ObjectId → `User` | No | `null` | Staff member who closed/cancelled the session |
| `openedAt` | Date | Yes | `Date.now` | Visit start time |
| `billRequestedAt` | Date | No | `null` | Auto-populated on validation when `status` is `BILL_REQUESTED` |
| `closedAt` | Date | No | `null` | Auto-populated when `CLOSED`/`CANCELLED`; must be `>= openedAt` |
| `notes` | String | No | `""` | Trimmed, max 300 chars |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_session_code_per_restaurant`: `{ restaurantId: 1, sessionCode: 1 }` (**unique**)
- `unique_active_session_per_table`: `{ restaurantId: 1, tableId: 1 }` (**unique partial index** where `status ∈ ["ACTIVE", "BILL_REQUESTED"]`) — allows full historical visit tracking while guaranteeing at most one open session per table
- `idx_session_restaurant_status_opened`: `{ restaurantId: 1, status: 1, openedAt: -1 }`
- `idx_session_restaurant_waiter_status`: `{ restaurantId: 1, assignedWaiterId: 1, status: 1 }`

---

### 7. `Order` (`backend/models/Order.js`)

Stores one or more orders placed during a `DiningSession`, preserving immutable item, portion, quantity, and integer-paise price snapshots.

- Exported constants/helpers:
  - `ORDER_STATUSES`: `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `CANCELLED`
  - `PAYMENT_STATUSES` (reused from `Payment.js`): `UNPAID`, `PENDING`, `PAID`, `FAILED`, `REFUNDED`
  - `generateOrderNumber()`: `ORD-` + 4 random bytes in uppercase hex

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | Yes | — | Table where the order was placed |
| `diningSessionId` | ObjectId → `DiningSession` | Yes | — | Non-unique; supports multiple orders per visit |
| `orderNumber` | String | Yes | `generateOrderNumber()` | Uppercase, trimmed, 4–32 chars |
| `placedBy` | ObjectId → `User` | No | `null` | `null` for guest QR orders |
| `idempotencyKey` | String | Yes | — | 8–128 chars; **duplicate order prevention** |
| `items` | Subdocument[] | Yes | — | At least 1 snapshot item (`_id: true`) |
| `subtotalPaise` | Number | Yes | Auto-computed | Non-negative integer; equals sum of `items[].lineTotalPaise` |
| `taxPaise` | Number | No | `0` | Non-negative integer |
| `discountPaise` | Number | No | `0` | Non-negative integer |
| `totalPaise` | Number | Yes | Auto-computed | Non-negative integer; equals `subtotalPaise + taxPaise - discountPaise` |
| `status` | String | Yes | `"PENDING"` | Enum: `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `CANCELLED` |
| `paymentStatus` | String | Yes | `"UNPAID"` | Enum: `UNPAID`, `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `notes` | String | No | `""` | Trimmed, max 500 chars |
| `cancellationReason` | String | No | `""` | Trimmed, max 300 chars |
| `acceptedAt` / `preparingAt` / `readyAt` / `servedAt` / `cancelledAt` | Date | No | `null` | Auto-populated when entering the corresponding status |
| `version` | Number | No | `1` | Integer `>= 1`, incremented alongside `OrderChange` |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Order Item Snapshot Subdocument (`_id: true`)**

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `menuItemId` | ObjectId → `MenuItem` | Yes | — | Source menu item reference |
| `variantId` | ObjectId | No | `null` | Source `MenuItem.variants[]._id` snapshot |
| `itemName` | String | Yes | — | Trimmed, 1–120 chars (snapshot at order time) |
| `portionName` | String | Yes | — | Trimmed, 1–50 chars (snapshot at order time) |
| `quantity` | Number | Yes | — | Integer, 1–100 |
| `unitPricePaise` | Number | Yes | — | Non-negative **integer** snapshot in paise |
| `lineTotalPaise` | Number | Yes | Auto-computed | Non-negative integer; equals `quantity * unitPricePaise` |
| `specialInstructions` | String | No | `""` | Trimmed, max 300 chars |

**Indexes**

- `unique_order_idempotency_key`: `{ restaurantId: 1, idempotencyKey: 1 }` (**unique**) — prevents duplicate orders on retries
- `unique_order_number_per_restaurant`: `{ restaurantId: 1, orderNumber: 1 }` (**unique**)
- `idx_order_restaurant_session_created`: `{ restaurantId: 1, diningSessionId: 1, createdAt: 1 }`
- `idx_order_restaurant_status_created`: `{ restaurantId: 1, status: 1, createdAt: -1 }`
- `idx_order_restaurant_table_status`: `{ restaurantId: 1, tableId: 1, status: 1 }`
- `idx_order_restaurant_payment_status`: `{ restaurantId: 1, paymentStatus: 1, createdAt: -1 }`

---

### 8. `OrderChange` (`backend/models/OrderChange.js`)

Tracks modification requests and audit history for existing orders.

- Exported constants:
  - `ORDER_CHANGE_TYPES`: `ITEM_ADDED`, `ITEM_REMOVED`, `QUANTITY_UPDATED`, `NOTE_UPDATED`, `ORDER_CANCELLED`, `STATUS_CHANGED`
  - `ORDER_CHANGE_STATUSES`: `PENDING`, `APPROVED`, `REJECTED`, `APPLIED`

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | Yes | — | Table reference |
| `diningSessionId` | ObjectId → `DiningSession` | Yes | — | Visit reference |
| `orderId` | ObjectId → `Order` | Yes | — | Modified order |
| `changeType` | String | Yes | — | Enum of `ORDER_CHANGE_TYPES` |
| `status` | String | Yes | `"PENDING"` | Enum of `ORDER_CHANGE_STATUSES` |
| `requestedBy` / `reviewedBy` | ObjectId → `User` | No | `null` | Staff actors (`null` for guest request) |
| `idempotencyKey` | String | No | — | Optional 8–128 char deduplication key |
| `reason` | String | No | `""` | Trimmed, max 300 chars |
| `previousOrderVersion` / `newOrderVersion` | Number | No | `null` | Positive integers when recorded |
| `previousState` / `newState` | Mixed | No | `null` | Before/after snapshots |
| `priceDeltaPaise` | Number | No | `0` | Signed integer paise delta |
| `reviewedAt` / `appliedAt` | Date | No | `null` | Auto-populated for `APPROVED`/`REJECTED` and `APPLIED` |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `idx_order_change_restaurant_order_created`: `{ restaurantId: 1, orderId: 1, createdAt: -1 }`
- `idx_order_change_restaurant_session_created`: `{ restaurantId: 1, diningSessionId: 1, createdAt: -1 }`
- `idx_order_change_restaurant_table_status`: `{ restaurantId: 1, tableId: 1, status: 1 }`
- `unique_order_change_idempotency_key`: `{ restaurantId: 1, idempotencyKey: 1 }` (**unique partial index** where `idempotencyKey` is a string)

---

### 9. `Payment` (`backend/models/Payment.js`)

Records payment attempts, settlements, failures, and refunds in integer paise.

- Exported constants:
  - `PAYMENT_STATUSES`: `UNPAID`, `PENDING`, `PAID`, `FAILED`, `REFUNDED`
  - `PAYMENT_METHODS`: `CASH`, `UPI`, `CARD`, `WALLET`, `ONLINE`

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | Yes | — | Table reference |
| `diningSessionId` | ObjectId → `DiningSession` | Yes | — | Visit reference |
| `orderIds` | ObjectId[] → `Order` | No | `[]` | Single, multiple, or full-session order settlement |
| `amountPaise` | Number | Yes | — | Non-negative **integer** in paise |
| `currency` | String | Yes | `"INR"` | Enum: `INR` |
| `method` | String | Yes | — | Enum: `CASH`, `UPI`, `CARD`, `WALLET`, `ONLINE` |
| `status` | String | Yes | `"PENDING"` | Enum: `UNPAID`, `PENDING`, `PAID`, `FAILED`, `REFUNDED` |
| `provider` | String | No | `""` | Uppercase gateway/source label (e.g., `RAZORPAY`, `MANUAL`) |
| `idempotencyKey` | String | Yes | — | 8–128 chars; **duplicate payment prevention** |
| `providerOrderId` | String | No | — | Optional gateway order ID (partial unique) |
| `providerPaymentId` | String | No | — | Optional gateway payment/webhook ID (partial unique) |
| `transactionReference` | String | No | `""` | Optional UTR/receipt reference |
| `paidBy` | String | No | `""` | Optional payer label |
| `processedBy` | ObjectId → `User` | No | `null` | Staff who confirmed manual/cash payment |
| `failureReason` | String | No | `""` | Trimmed, max 300 chars |
| `refundedAmountPaise` | Number | No | `0` | Integer `0 <= refundedAmountPaise <= amountPaise` |
| `refundReason` | String | No | `""` | Trimmed, max 300 chars |
| `paidAt` / `failedAt` / `refundedAt` | Date | No | `null` | Auto-populated when entering the corresponding status |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_payment_idempotency_key`: `{ restaurantId: 1, idempotencyKey: 1 }` (**unique**)
- `unique_payment_provider_order_id`: `{ restaurantId: 1, providerOrderId: 1 }` (**unique partial**, `$type: "string"`)
- `unique_payment_provider_payment_id`: `{ restaurantId: 1, providerPaymentId: 1 }` (**unique partial**, `$type: "string"`)
- `idx_payment_restaurant_session_status`: `{ restaurantId: 1, diningSessionId: 1, status: 1, createdAt: -1 }`
- `idx_payment_restaurant_table_status`: `{ restaurantId: 1, tableId: 1, status: 1 }`
- `idx_payment_restaurant_status_created`: `{ restaurantId: 1, status: 1, createdAt: -1 }`

---

### 10. `Notification` (`backend/models/Notification.js`)

Stores operational alerts targeted to a specific user or staff/guest role.

- Exported constants:
  - `NOTIFICATION_TYPES`: `ORDER_PLACED`, `ORDER_UPDATED`, `ORDER_READY`, `ORDER_CANCELLED`, `BILL_REQUESTED`, `PAYMENT_RECEIVED`, `PAYMENT_FAILED`, `WAITER_CALLED`, `FEEDBACK_RECEIVED`
  - `NOTIFICATION_TARGET_ROLES`: `OWNER`, `KITCHEN`, `WAITER`, `GUEST` (or `null`)

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | No | `null` | Optional table context |
| `diningSessionId` | ObjectId → `DiningSession` | No | `null` | Optional visit context |
| `orderId` | ObjectId → `Order` | No | `null` | Optional order context |
| `recipientUserId` | ObjectId → `User` | No | `null` | Specific recipient |
| `targetRole` | String | No | `null` | Enum: `OWNER`, `KITCHEN`, `WAITER`, `GUEST`, or `null` |
| `type` | String | Yes | — | Enum of `NOTIFICATION_TYPES` |
| `title` | String | Yes | — | Trimmed, 1–120 chars |
| `message` | String | Yes | — | Trimmed, 1–500 chars |
| `dedupeKey` | String | No | — | Optional deduplication key (partial unique) |
| `isRead` | Boolean | No | `false` | Read status |
| `readAt` | Date | No | `null` | Auto-populated when `isRead` is `true` |
| `metadata` | Mixed | No | `{}` | Lightweight extra context |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `idx_notification_restaurant_recipient_read`: `{ restaurantId: 1, recipientUserId: 1, isRead: 1, createdAt: -1 }`
- `idx_notification_restaurant_role_read`: `{ restaurantId: 1, targetRole: 1, isRead: 1, createdAt: -1 }`
- `idx_notification_restaurant_session_created`: `{ restaurantId: 1, diningSessionId: 1, createdAt: -1 }`
- `idx_notification_restaurant_table_created`: `{ restaurantId: 1, tableId: 1, createdAt: -1 }`
- `unique_notification_dedupe_key`: `{ restaurantId: 1, dedupeKey: 1 }` (**unique partial**, `$type: "string"`)

---

### 11. `Feedback` (`backend/models/Feedback.js`)

Stores one guest feedback submission per dining session.

| Field | Type | Required | Default | Validation / Notes |
| --- | --- | --- | --- | --- |
| `restaurantId` | ObjectId → `Restaurant` | Yes | — | Tenant scope |
| `tableId` | ObjectId → `Table` | Yes | — | Table reference |
| `diningSessionId` | ObjectId → `DiningSession` | Yes | — | Visit reference (unique per restaurant) |
| `orderId` | ObjectId → `Order` | No | `null` | Optional order reference |
| `overallRating` | Number | Yes | — | Integer, 1–5 |
| `foodRating` / `serviceRating` / `ambienceRating` | Number | No | `null` | Optional integers, 1–5 |
| `comment` | String | No | `""` | Trimmed, max 1000 chars |
| `guestName` | String | No | `""` | Trimmed, max 100 chars |
| `isAnonymous` | Boolean | No | `true` | Privacy flag |
| `createdAt` / `updatedAt` | Date | Auto | — | Mongoose timestamps |

**Indexes**

- `unique_feedback_per_session`: `{ restaurantId: 1, diningSessionId: 1 }` (**unique**) — prevents duplicate feedback per visit
- `idx_feedback_restaurant_table_created`: `{ restaurantId: 1, tableId: 1, createdAt: -1 }`
- `idx_feedback_restaurant_rating_created`: `{ restaurantId: 1, overallRating: 1, createdAt: -1 }`
- `idx_feedback_restaurant_created`: `{ restaurantId: 1, createdAt: -1 }`
