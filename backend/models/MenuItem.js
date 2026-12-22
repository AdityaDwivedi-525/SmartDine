import mongoose from 'mongoose'

const { Schema } = mongoose

const DIETARY_TYPES = Object.freeze(['VEG', 'NON_VEG', 'VEGAN', 'EGG'])
const SPICE_LEVELS = Object.freeze([
  'NONE',
  'MILD',
  'MEDIUM',
  'HOT',
  'EXTRA_HOT',
])

const portionVariantSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Portion variant name is required'],
      trim: true,
      minlength: [1, 'Variant name must be at least 1 character'],
      maxlength: [50, 'Variant name cannot exceed 50 characters'],
    },
    pricePaise: {
      type: Number,
      required: [true, 'Variant price in integer paise is required'],
      min: [0, 'pricePaise cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'pricePaise must be an integer value in paise',
      },
    },
    servingSize: {
      type: String,
      trim: true,
      maxlength: [50, 'Serving size cannot exceed 50 characters'],
      default: '',
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [40, 'SKU cannot exceed 40 characters'],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true },
)

const menuItemSchema = new Schema(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'restaurantId is required for data isolation'],
    },
    // Service layer must ensure category.restaurantId equals this restaurantId.
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'categoryId is required'],
    },
    name: {
      type: String,
      required: [true, 'Menu item name is required'],
      trim: true,
      minlength: [1, 'Menu item name must be at least 1 character'],
      maxlength: [120, 'Menu item name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [600, 'Description cannot exceed 600 characters'],
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Image URL cannot exceed 500 characters'],
    },
    dietaryType: {
      type: String,
      required: true,
      enum: DIETARY_TYPES,
      uppercase: true,
      trim: true,
      default: 'VEG',
    },
    spiceLevel: {
      type: String,
      enum: SPICE_LEVELS,
      uppercase: true,
      trim: true,
      default: 'NONE',
    },
    allergens: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: [40, 'Allergen label cannot exceed 40 characters'],
        },
      ],
      default: [],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          maxlength: [30, 'Tag cannot exceed 30 characters'],
        },
      ],
      default: [],
    },
    variants: {
      type: [portionVariantSchema],
      required: [true, 'At least one portion variant is required'],
      validate: [
        {
          validator: (variants) =>
            Array.isArray(variants) && variants.length >= 1,
          message: 'Menu item must have at least one portion variant',
        },
        {
          validator(variants) {
            const names = variants.map((variant) =>
              String(variant.name || '').trim().toLowerCase(),
            )
            return new Set(names).size === names.length
          },
          message: 'Portion variant names must be unique within a menu item',
        },
        {
          validator(variants) {
            return (
              variants.filter((variant) => variant.isDefault === true).length <= 1
            )
          },
          message: 'Only one portion variant can be marked as default',
        },
      ],
    },
    preparationTimeMinutes: {
      type: Number,
      default: 15,
      min: [0, 'Preparation time cannot be negative'],
      max: [240, 'Preparation time cannot exceed 240 minutes'],
      validate: {
        validator: Number.isInteger,
        message: 'Preparation time must be an integer number of minutes',
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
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
  },
  {
    timestamps: true,
  },
)

menuItemSchema.pre('validate', function ensureDefaultVariant() {
  if (
    Array.isArray(this.variants) &&
    this.variants.length > 0 &&
    !this.variants.some((variant) => variant.isDefault)
  ) {
    this.variants[0].isDefault = true
  }
})

menuItemSchema.index(
  { restaurantId: 1, categoryId: 1, name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
    name: 'unique_menu_item_name_per_category',
  },
)
menuItemSchema.index(
  { restaurantId: 1, categoryId: 1, isAvailable: 1, displayOrder: 1 },
  { name: 'idx_menu_item_restaurant_category_order' },
)
menuItemSchema.index(
  { restaurantId: 1, dietaryType: 1, isAvailable: 1 },
  { name: 'idx_menu_item_restaurant_dietary' },
)

export { DIETARY_TYPES, SPICE_LEVELS }

const MenuItem =
  mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema)

export default MenuItem
