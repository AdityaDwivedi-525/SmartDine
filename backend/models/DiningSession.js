import crypto from 'node:crypto'
import mongoose from 'mongoose'

const { Schema } = mongoose

const SESSION_STATUSES = Object.freeze({
  ACTIVE: 'ACTIVE',
  BILL_REQUESTED: 'BILL_REQUESTED',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
})

const ACTIVE_SESSION_STATUSES = Object.freeze([
  SESSION_STATUSES.ACTIVE,
  SESSION_STATUSES.BILL_REQUESTED,
])

function generateSessionCode() {
  return crypto.randomBytes(6).toString('hex').toUpperCase()
}

const diningSessionSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    // Service layer must ensure table.restaurantId equals this restaurantId.
    tableId: {
      type: Schema.Types.ObjectId,
      ref: 'Table',
      required: [true, 'tableId is required'],
    },
    assignedWaiterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sessionCode: {
      type: String,
      required: [true, 'Session code is required'],
      trim: true,
      uppercase: true,
      minlength: [4, 'Session code must be at least 4 characters'],
      maxlength: [32, 'Session code cannot exceed 32 characters'],
      default: generateSessionCode,
    },
    guestCount: {
      type: Number,
      required: [true, 'Guest count is required'],
      min: [1, 'Guest count must be at least 1'],
      max: [50, 'Guest count cannot exceed 50'],
      validate: {
        validator: Number.isInteger,
        message: 'Guest count must be an integer',
      },
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(SESSION_STATUSES),
      uppercase: true,
      trim: true,
      default: SESSION_STATUSES.ACTIVE,
    },
    openedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    closedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    openedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    billRequestedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          return !value || !this.openedAt || value >= this.openedAt
        },
        message: 'closedAt cannot be earlier than openedAt',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  },
)

diningSessionSchema.pre('validate', function syncLifecycleTimestamps() {
  if (
    this.status === SESSION_STATUSES.BILL_REQUESTED &&
    !this.billRequestedAt
  ) {
    this.billRequestedAt = new Date()
  }

  if (
    (this.status === SESSION_STATUSES.CLOSED ||
      this.status === SESSION_STATUSES.CANCELLED) &&
    !this.closedAt
  ) {
    this.closedAt = new Date()
  }
})

diningSessionSchema.index(
  { restaurantId: 1, sessionCode: 1 },
  { unique: true, name: 'unique_session_code_per_restaurant' },
)
diningSessionSchema.index(
  { restaurantId: 1, tableId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_SESSION_STATUSES },
    },
    name: 'unique_active_session_per_table',
  },
)
diningSessionSchema.index(
  { restaurantId: 1, status: 1, openedAt: -1 },
  { name: 'idx_session_restaurant_status_opened' },
)
diningSessionSchema.index(
  { restaurantId: 1, assignedWaiterId: 1, status: 1 },
  { name: 'idx_session_restaurant_waiter_status' },
)

export { ACTIVE_SESSION_STATUSES, SESSION_STATUSES, generateSessionCode }

const DiningSession =
  mongoose.models.DiningSession ||
  mongoose.model('DiningSession', diningSessionSchema)

export default DiningSession
