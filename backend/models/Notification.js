import mongoose from 'mongoose'

const { Schema } = mongoose

const NOTIFICATION_TYPES = Object.freeze({
  ORDER_PLACED: 'ORDER_PLACED',
  ORDER_UPDATED: 'ORDER_UPDATED',
  ORDER_READY: 'ORDER_READY',
  ORDER_CANCELLED: 'ORDER_CANCELLED',
  BILL_REQUESTED: 'BILL_REQUESTED',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  WAITER_CALLED: 'WAITER_CALLED',
  FEEDBACK_RECEIVED: 'FEEDBACK_RECEIVED',
})

const NOTIFICATION_TARGET_ROLES = Object.freeze([
  'OWNER',
  'KITCHEN',
  'WAITER',
  'GUEST',
])

const notificationSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    tableId: {
      type: Schema.Types.ObjectId,
      ref: 'Table',
      default: null,
    },
    diningSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'DiningSession',
      default: null,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    targetRole: {
      type: String,
      enum: {
        values: [...NOTIFICATION_TARGET_ROLES, null],
        message: 'targetRole must be OWNER, KITCHEN, WAITER, GUEST, or null',
      },
      uppercase: true,
      trim: true,
      default: null,
    },
    type: {
      type: String,
      required: [true, 'Notification type is required'],
      enum: Object.values(NOTIFICATION_TYPES),
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      minlength: [1, 'Title must be at least 1 character'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
      minlength: [1, 'Message must be at least 1 character'],
      maxlength: [500, 'Message cannot exceed 500 characters'],
    },
    dedupeKey: {
      type: String,
      trim: true,
      maxlength: [160, 'dedupeKey cannot exceed 160 characters'],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  },
)

notificationSchema.pre('validate', function syncReadTimestamp() {
  if (this.isRead && !this.readAt) {
    this.readAt = new Date()
  }
})

notificationSchema.index(
  { restaurantId: 1, recipientUserId: 1, isRead: 1, createdAt: -1 },
  { name: 'idx_notification_restaurant_recipient_read' },
)
notificationSchema.index(
  { restaurantId: 1, targetRole: 1, isRead: 1, createdAt: -1 },
  { name: 'idx_notification_restaurant_role_read' },
)
notificationSchema.index(
  { restaurantId: 1, diningSessionId: 1, createdAt: -1 },
  { name: 'idx_notification_restaurant_session_created' },
)
notificationSchema.index(
  { restaurantId: 1, tableId: 1, createdAt: -1 },
  { name: 'idx_notification_restaurant_table_created' },
)
notificationSchema.index(
  { restaurantId: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: 'string' } },
    name: 'unique_notification_dedupe_key',
  },
)

export { NOTIFICATION_TARGET_ROLES, NOTIFICATION_TYPES }

const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema)

export default Notification
