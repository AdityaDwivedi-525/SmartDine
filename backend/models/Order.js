import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { PAYMENT_STATUSES } from './Payment.js'

const { Schema } = mongoose

const ORDER_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  SERVED: 'SERVED',
  CANCELLED: 'CANCELLED',
})

function generateOrderNumber() {
  return `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

const orderItemSnapshotSchema = new Schema(
  {
    menuItemId: {
      type: Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: [true, 'menuItemId is required'],
    },
    variantId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    itemName: {
      type: String,
      required: [true, 'itemName snapshot is required'],
      trim: true,
      minlength: [1, 'itemName must be at least 1 character'],
      maxlength: [120, 'itemName cannot exceed 120 characters'],
    },
    portionName: {
      type: String,
      required: [true, 'portionName snapshot is required'],
      trim: true,
      minlength: [1, 'portionName must be at least 1 character'],
      maxlength: [50, 'portionName cannot exceed 50 characters'],
    },
    quantity: {
      type: Number,
      required: [true, 'quantity is required'],
      min: [1, 'quantity must be at least 1'],
      max: [100, 'quantity cannot exceed 100 per line item'],
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be an integer',
      },
    },
    unitPricePaise: {
      type: Number,
      required: [true, 'unitPricePaise snapshot is required'],
      min: [0, 'unitPricePaise cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'unitPricePaise must be an integer value in paise',
      },
    },
    lineTotalPaise: {
      type: Number,
      required: [true, 'lineTotalPaise snapshot is required'],
      min: [0, 'lineTotalPaise cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'lineTotalPaise must be an integer value in paise',
        },
        {
          validator(value) {
            if (
              !Number.isInteger(this.quantity) ||
              !Number.isInteger(this.unitPricePaise)
            ) {
              return true
            }
            return value === this.quantity * this.unitPricePaise
          },
          message: 'lineTotalPaise must equal quantity * unitPricePaise',
        },
      ],
    },
    specialInstructions: {
      type: String,
      trim: true,
      maxlength: [300, 'specialInstructions cannot exceed 300 characters'],
      default: '',
    },
  },
  { _id: true },
)

const orderSchema = new Schema(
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
    orderNumber: {
      type: String,
      required: [true, 'orderNumber is required'],
      trim: true,
      uppercase: true,
      minlength: [4, 'orderNumber must be at least 4 characters'],
      maxlength: [32, 'orderNumber cannot exceed 32 characters'],
      default: generateOrderNumber,
    },
    placedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    idempotencyKey: {
      type: String,
      required: [true, 'idempotencyKey is required to prevent duplicate orders'],
      trim: true,
      minlength: [8, 'idempotencyKey must be at least 8 characters'],
      maxlength: [128, 'idempotencyKey cannot exceed 128 characters'],
    },
    items: {
      type: [orderItemSnapshotSchema],
      required: [true, 'Order must contain at least one item'],
      validate: {
        validator: (items) => Array.isArray(items) && items.length >= 1,
        message: 'Order must contain at least one item',
      },
    },
    subtotalPaise: {
      type: Number,
      required: [true, 'subtotalPaise is required'],
      min: [0, 'subtotalPaise cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'subtotalPaise must be an integer value in paise',
        },
        {
          validator(value) {
            if (!Array.isArray(this.items) || this.items.length === 0) {
              return true
            }
            const allValid = this.items.every((item) =>
              Number.isInteger(item.lineTotalPaise),
            )
            if (!allValid) return true
            const expected = this.items.reduce(
              (sum, item) => sum + item.lineTotalPaise,
              0,
            )
            return value === expected
          },
          message: 'subtotalPaise must equal sum of item lineTotalPaise values',
        },
      ],
    },
    taxPaise: {
      type: Number,
      default: 0,
      min: [0, 'taxPaise cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'taxPaise must be an integer value in paise',
      },
    },
    discountPaise: {
      type: Number,
      default: 0,
      min: [0, 'discountPaise cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'discountPaise must be an integer value in paise',
      },
    },
    totalPaise: {
      type: Number,
      required: [true, 'totalPaise is required'],
      min: [0, 'totalPaise cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'totalPaise must be an integer value in paise',
        },
        {
          validator(value) {
            if (
              !Number.isInteger(this.subtotalPaise) ||
              !Number.isInteger(this.taxPaise) ||
              !Number.isInteger(this.discountPaise)
            ) {
              return true
            }
            return value === this.subtotalPaise + this.taxPaise - this.discountPaise
          },
          message:
            'totalPaise must equal subtotalPaise + taxPaise - discountPaise',
        },
      ],
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(ORDER_STATUSES),
      uppercase: true,
      trim: true,
      default: ORDER_STATUSES.PENDING,
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_STATUSES),
      uppercase: true,
      trim: true,
      default: PAYMENT_STATUSES.UNPAID,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'notes cannot exceed 500 characters'],
      default: '',
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [300, 'cancellationReason cannot exceed 300 characters'],
      default: '',
    },
    acceptedAt: { type: Date, default: null },
    preparingAt: { type: Date, default: null },
    readyAt: { type: Date, default: null },
    servedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    version: {
      type: Number,
      default: 1,
      min: [1, 'version must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'version must be an integer',
      },
    },
  },
  {
    timestamps: true,
  },
)

orderSchema.pre('validate', function syncOrderSnapshotsAndTimestamps() {
  if (Array.isArray(this.items)) {
    for (const item of this.items) {
      if (
        item.lineTotalPaise == null &&
        Number.isInteger(item.quantity) &&
        Number.isInteger(item.unitPricePaise)
      ) {
        item.lineTotalPaise = item.quantity * item.unitPricePaise
      }
    }

    if (
      this.subtotalPaise == null &&
      this.items.length > 0 &&
      this.items.every((item) => Number.isInteger(item.lineTotalPaise))
    ) {
      this.subtotalPaise = this.items.reduce(
        (sum, item) => sum + item.lineTotalPaise,
        0,
      )
    }
  }

  if (
    this.totalPaise == null &&
    Number.isInteger(this.subtotalPaise) &&
    Number.isInteger(this.taxPaise) &&
    Number.isInteger(this.discountPaise)
  ) {
    this.totalPaise = this.subtotalPaise + this.taxPaise - this.discountPaise
  }

  const now = new Date()
  if (this.status === ORDER_STATUSES.ACCEPTED && !this.acceptedAt) {
    this.acceptedAt = now
  } else if (this.status === ORDER_STATUSES.PREPARING && !this.preparingAt) {
    this.preparingAt = now
  } else if (this.status === ORDER_STATUSES.READY && !this.readyAt) {
    this.readyAt = now
  } else if (this.status === ORDER_STATUSES.SERVED && !this.servedAt) {
    this.servedAt = now
  } else if (this.status === ORDER_STATUSES.CANCELLED && !this.cancelledAt) {
    this.cancelledAt = now
  }
})

orderSchema.index(
  { restaurantId: 1, idempotencyKey: 1 },
  { unique: true, name: 'unique_order_idempotency_key' },
)
orderSchema.index(
  { restaurantId: 1, orderNumber: 1 },
  { unique: true, name: 'unique_order_number_per_restaurant' },
)
orderSchema.index(
  { restaurantId: 1, diningSessionId: 1, createdAt: 1 },
  { name: 'idx_order_restaurant_session_created' },
)
orderSchema.index(
  { restaurantId: 1, status: 1, createdAt: -1 },
  { name: 'idx_order_restaurant_status_created' },
)
orderSchema.index(
  { restaurantId: 1, tableId: 1, status: 1 },
  { name: 'idx_order_restaurant_table_status' },
)
orderSchema.index(
  { restaurantId: 1, paymentStatus: 1, createdAt: -1 },
  { name: 'idx_order_restaurant_payment_status' },
)

export { ORDER_STATUSES, generateOrderNumber }

const Order = mongoose.models.Order || mongoose.model('Order', orderSchema)

export default Order
