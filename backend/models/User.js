import mongoose from 'mongoose'

const { Schema } = mongoose

const USER_ROLES = Object.freeze({
  OWNER: 'OWNER',
  KITCHEN: 'KITCHEN',
  WAITER: 'WAITER',
})

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function stripSensitiveFields(_doc, ret) {
  delete ret.passwordHash
  return ret
}

const userSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
      minlength: [7, 'Phone number must be at least 7 characters'],
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
    },
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      select: false,
    },
    role: {
      type: String,
      required: [true, 'User role is required'],
      enum: Object.values(USER_ROLES),
      uppercase: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripSensitiveFields },
    toObject: { transform: stripSensitiveFields },
  },
)

userSchema.index(
  { restaurantId: 1, email: 1 },
  { unique: true, name: 'unique_user_email_per_restaurant' },
)
userSchema.index(
  { restaurantId: 1, role: 1, isActive: 1 },
  { name: 'idx_user_restaurant_role_active' },
)

export { USER_ROLES }

const User = mongoose.models.User || mongoose.model('User', userSchema)

export default User
