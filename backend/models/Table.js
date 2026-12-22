import crypto from 'node:crypto'
import mongoose from 'mongoose'

const { Schema } = mongoose

const TABLE_STATUSES = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  OCCUPIED: 'OCCUPIED',
  RESERVED: 'RESERVED',
  OUT_OF_SERVICE: 'OUT_OF_SERVICE',
})

function generateQrToken() {
  return crypto.randomBytes(24).toString('base64url')
}

const tableSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    tableNumber: {
      type: String,
      required: [true, 'Table number is required'],
      trim: true,
      uppercase: true,
      minlength: [1, 'Table number must be at least 1 character'],
      maxlength: [20, 'Table number cannot exceed 20 characters'],
    },
    label: {
      type: String,
      trim: true,
      maxlength: [60, 'Label cannot exceed 60 characters'],
      default: '',
    },
    section: {
      type: String,
      trim: true,
      maxlength: [60, 'Section cannot exceed 60 characters'],
      default: 'Main',
    },
    capacity: {
      type: Number,
      required: [true, 'Table capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [50, 'Capacity cannot exceed 50'],
      validate: {
        validator: Number.isInteger,
        message: 'Capacity must be an integer',
      },
    },
    qrToken: {
      type: String,
      required: [true, 'QR token is required'],
      trim: true,
      minlength: [16, 'QR token must be at least 16 characters'],
      default: generateQrToken,
    },
    qrTokenRotatedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(TABLE_STATUSES),
      uppercase: true,
      trim: true,
      default: TABLE_STATUSES.AVAILABLE,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
)

tableSchema.index(
  { restaurantId: 1, tableNumber: 1 },
  { unique: true, name: 'unique_table_number_per_restaurant' },
)
tableSchema.index({ qrToken: 1 }, { unique: true, name: 'unique_table_qr_token' })
tableSchema.index(
  { restaurantId: 1, status: 1, isActive: 1 },
  { name: 'idx_table_restaurant_status_active' },
)

export { TABLE_STATUSES, generateQrToken }

const Table = mongoose.models.Table || mongoose.model('Table', tableSchema)

export default Table
