import mongoose from 'mongoose'

const { Schema } = mongoose

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const categorySchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [1, 'Category name must be at least 1 character'],
      maxlength: [80, 'Category name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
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
      maxlength: [300, 'Description cannot exceed 300 characters'],
      default: '',
    },
    displayOrder: {
      type: Number,
      default: 0,
      min: [0, 'displayOrder cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'displayOrder must be an integer',
      },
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

categorySchema.index(
  { restaurantId: 1, slug: 1 },
  { unique: true, name: 'unique_category_slug_per_restaurant' },
)
categorySchema.index(
  { restaurantId: 1, name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
    name: 'unique_category_name_per_restaurant',
  },
)
categorySchema.index(
  { restaurantId: 1, isActive: 1, displayOrder: 1 },
  { name: 'idx_category_restaurant_active_order' },
)

const Category =
  mongoose.models.Category || mongoose.model('Category', categorySchema)

export default Category
