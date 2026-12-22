import mongoose from 'mongoose'

const { Schema } = mongoose

const ORDER_CHANGE_TYPES = Object.freeze({
  ITEM_ADDED: 'ITEM_ADDED',
  ITEM_REMOVED: 'ITEM_REMOVED',
  QUANTITY_UPDATED: 'QUANTITY_UPDATED',
  NOTE_UPDATED: 'NOTE_UPDATED',
  ORDER_CANCELLED: 'ORDER_CANCELLED',
  STATUS_CHANGED: 'STATUS_CHANGED',
})

const ORDER_CHANGE_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  APPLIED: 'APPLIED',
})

const orderChangeSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    tableId: {
      type: Schema.Types.ObjectId,
      ref: 'Table',
      required: [true, 'tableId is required'],
    },
    diningSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'DiningSession',
      required: [true, 'diningSessionId is required'],
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'orderId is required'],
    },
    changeType: {
      type: String,
      required: [true, 'changeType is required'],
      enum: Object.values(ORDER_CHANGE_TYPES),
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(ORDER_CHANGE_STATUSES),
      uppercase: true,
      trim: true,
      default: ORDER_CHANGE_STATUSES.PENDING,
    },
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      minlength: [8, 'idempotencyKey must be at least 8 characters'],
      maxlength: [128, 'idempotencyKey cannot exceed 128 characters'],
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [300, 'reason cannot exceed 300 characters'],
      default: '',
    },
    previousOrderVersion: {
      type: Number,
      default: null,
      min: [1, 'previousOrderVersion must be at least 1'],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'previousOrderVersion must be an integer',
      },
    },
    newOrderVersion: {
      type: Number,
      default: null,
      min: [1, 'newOrderVersion must be at least 1'],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'newOrderVersion must be an integer',
      },
    },
    previousState: {
      type: Schema.Types.Mixed,
      default: null,
    },
    newState: {
      type: Schema.Types.Mixed,
      default: null,
    },
    priceDeltaPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'priceDeltaPaise must be an integer value in paise',
      },
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    appliedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
)

orderChangeSchema.pre('validate', function syncOrderChangeTimestamps() {
  if (
    (this.status === ORDER_CHANGE_STATUSES.APPROVED ||
      this.status === ORDER_CHANGE_STATUSES.REJECTED) &&
    !this.reviewedAt
  ) {
    this.reviewedAt = new Date()
  }

  if (this.status === ORDER_CHANGE_STATUSES.APPLIED && !this.appliedAt) {
    this.appliedAt = new Date()
  }
})

orderChangeSchema.index(
  { restaurantId: 1, orderId: 1, createdAt: -1 },
  { name: 'idx_order_change_restaurant_order_created' },
)
orderChangeSchema.index(
  { restaurantId: 1, diningSessionId: 1, createdAt: -1 },
  { name: 'idx_order_change_restaurant_session_created' },
)
orderChangeSchema.index(
  { restaurantId: 1, tableId: 1, status: 1 },
  { name: 'idx_order_change_restaurant_table_status' },
)
orderChangeSchema.index(
  { restaurantId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'unique_order_change_idempotency_key',
  },
)

export { ORDER_CHANGE_STATUSES, ORDER_CHANGE_TYPES }

const OrderChange =
  mongoose.models.OrderChange ||
  mongoose.model('OrderChange', orderChangeSchema)

export default OrderChange
