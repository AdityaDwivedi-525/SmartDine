import mongoose from 'mongoose'

const { Schema } = mongoose

const DAYS_OF_WEEK = Object.freeze([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
])

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/
const GST_REGEX = /^[0-9A-Z]{15}$/

const addressSchema = new Schema(
  {
    line1: {
      type: String,
      required: [true, 'Address line 1 is required'],
      trim: true,
      maxlength: [200, 'Address line 1 cannot exceed 200 characters'],
    },
    line2: {
      type: String,
      trim: true,
      maxlength: [200, 'Address line 2 cannot exceed 200 characters'],
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [100, 'City cannot exceed 100 characters'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [100, 'State cannot exceed 100 characters'],
    },
    postalCode: {
      type: String,
      required: [true, 'Postal code is required'],
      trim: true,
      maxlength: [20, 'Postal code cannot exceed 20 characters'],
    },
    country: {
      type: String,
      required: [true, 'Country code is required'],
      trim: true,
      uppercase: true,
      minlength: [2, 'Country code must be at least 2 characters'],
      maxlength: [2, 'Country code must be a 2-letter ISO code'],
      default: 'IN',
    },
  },
  { _id: false },
)

const openingHourSchema = new Schema(
  {
    day: {
      type: String,
      required: true,
      enum: DAYS_OF_WEEK,
      uppercase: true,
      trim: true,
    },
    openTime: {
      type: String,
      trim: true,
      match: [TIME_24H_REGEX, 'openTime must use 24-hour HH:MM format'],
    },
    closeTime: {
      type: String,
      trim: true,
      match: [TIME_24H_REGEX, 'closeTime must use 24-hour HH:MM format'],
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
)

const restaurantSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
      minlength: [2, 'Restaurant name must be at least 2 characters'],
      maxlength: [120, 'Restaurant name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Restaurant slug is required'],
      trim: true,
      lowercase: true,
      match: [
        SLUG_REGEX,
        'Slug may contain only lowercase letters, numbers, and hyphens',
      ],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    cuisineTypes: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: [40, 'Cuisine type cannot exceed 40 characters'],
        },
      ],
      default: [],
    },
    email: {
      type: String,
      required: [true, 'Business email is required'],
      trim: true,
      lowercase: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Business phone number is required'],
      trim: true,
      minlength: [7, 'Phone number must be at least 7 characters'],
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
    },
    address: {
      type: addressSchema,
      required: [true, 'Business address is required'],
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      validate: {
        validator: (value) => !value || GST_REGEX.test(value),
        message: 'GST number must be a 15-character alphanumeric identifier',
      },
    },
    fssaiLicense: {
      type: String,
      trim: true,
      maxlength: [30, 'FSSAI license cannot exceed 30 characters'],
    },
    currency: {
      type: String,
      required: true,
      enum: ['INR'],
      default: 'INR',
      uppercase: true,
    },
    timezone: {
      type: String,
      required: true,
      trim: true,
      default: 'Asia/Kolkata',
    },
    openingHours: {
      type: [openingHourSchema],
      default: [],
      validate: {
        validator(hours) {
          const days = hours.map((entry) => entry.day)
          return new Set(days).size === days.length
        },
        message: 'Opening hours cannot contain duplicate days',
      },
    },
    logoUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Logo URL cannot exceed 500 characters'],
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

restaurantSchema.index({ slug: 1 }, { unique: true, name: 'unique_restaurant_slug' })
restaurantSchema.index({ isActive: 1 }, { name: 'idx_restaurant_active' })

export { DAYS_OF_WEEK }

const Restaurant =
  mongoose.models.Restaurant || mongoose.model('Restaurant', restaurantSchema)

export default Restaurant
