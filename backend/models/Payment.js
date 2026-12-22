import mongoose from 'mongoose'

const { Schema } = mongoose

const PAYMENT_STATUSES = Object.freeze({
  UNPAID: 'UNPAID',
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
})

const PAYMENT_METHODS = Object.freeze({
  CASH: 'CASH',
  UPI: 'UPI',
  CARD: 'CARD',
  WALLET: 'WALLET',
  ONLINE: 'ONLINE',
})

const paymentSchema = new Schema(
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
    orderIds: {
      type: [
        {
          type: Schema.Types.ObjectId,
          ref: 'Order',
        },
      ],
      default: [],
    },
    amountPaise: {
      type: Number,
      required: [true, 'amountPaise is required'],
      min: [0, 'amountPaise cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer value in paise',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: ['INR'],
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    method: {
      type: String,
      required: [true, 'Payment method is required'],
      enum: Object.values(PAYMENT_METHODS),
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_STATUSES),
      uppercase: true,
      trim: true,
      default: PAYMENT_STATUSES.PENDING,
    },
    provider: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [60, 'Provider name cannot exceed 60 characters'],
      default: '',
    },
    idempotencyKey: {
      type: String,
      required: [true, 'idempotencyKey is required to prevent duplicate payments'],
      trim: true,
      minlength: [8, 'idempotencyKey must be at least 8 characters'],
      maxlength: [128, 'idempotencyKey cannot exceed 128 characters'],
    },
    providerOrderId: {
      type: String,
      trim: true,
      maxlength: [120, 'providerOrderId cannot exceed 120 characters'],
    },
    providerPaymentId: {
      type: String,
      trim: true,
      maxlength: [120, 'providerPaymentId cannot exceed 120 characters'],
    },
    transactionReference: {
      type: String,
      trim: true,
      maxlength: [120, 'transactionReference cannot exceed 120 characters'],
      default: '',
    },
    paidBy: {
      type: String,
      trim: true,
      maxlength: [120, 'paidBy cannot exceed 120 characters'],
      default: '',
    },
    processedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: [300, 'failureReason cannot exceed 300 characters'],
      default: '',
    },
    refundedAmountPaise: {
      type: Number,
      default: 0,
      min: [0, 'refundedAmountPaise cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'refundedAmountPaise must be an integer value in paise',
        },
        {
          validator(value) {
            return (
              typeof this.amountPaise !== 'number' || value <= this.amountPaise
            )
          },
          message: 'refundedAmountPaise cannot exceed amountPaise',
        },
      ],
    },
    refundReason: {
      type: String,
      trim: true,
      maxlength: [300, 'refundReason cannot exceed 300 characters'],
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    failedAt: {
      type: Date,
      default: null,
    },
    refundedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
)

paymentSchema.pre('validate', function syncPaymentTimestamps() {
  if (this.status === PAYMENT_STATUSES.PAID && !this.paidAt) {
    this.paidAt = new Date()
  }
  if (this.status === PAYMENT_STATUSES.FAILED && !this.failedAt) {
    this.failedAt = new Date()
  }
  if (this.status === PAYMENT_STATUSES.REFUNDED && !this.refundedAt) {
    this.refundedAt = new Date()
  }
})

paymentSchema.index(
  { restaurantId: 1, idempotencyKey: 1 },
  { unique: true, name: 'unique_payment_idempotency_key' },
)
paymentSchema.index(
  { restaurantId: 1, providerOrderId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerOrderId: { $type: 'string' } },
    name: 'unique_payment_provider_order_id',
  },
)
paymentSchema.index(
  { restaurantId: 1, providerPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerPaymentId: { $type: 'string' } },
    name: 'unique_payment_provider_payment_id',
  },
)
paymentSchema.index(
  { restaurantId: 1, diningSessionId: 1, status: 1, createdAt: -1 },
  { name: 'idx_payment_restaurant_session_status' },
)
paymentSchema.index(
  { restaurantId: 1, tableId: 1, status: 1 },
  { name: 'idx_payment_restaurant_table_status' },
)
paymentSchema.index(
  { restaurantId: 1, status: 1, createdAt: -1 },
  { name: 'idx_payment_restaurant_status_created' },
)

export { PAYMENT_METHODS, PAYMENT_STATUSES }

const Payment =
  mongoose.models.Payment || mongoose.model('Payment', paymentSchema)

export default Payment
