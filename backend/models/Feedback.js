import mongoose from 'mongoose'

const { Schema } = mongoose

function optionalRatingField(label) {
  return {
    type: Number,
    default: null,
    min: [1, `${label} must be between 1 and 5`],
    max: [5, `${label} must be between 1 and 5`],
    validate: {
      validator: (value) => value === null || Number.isInteger(value),
      message: `${label} must be an integer between 1 and 5`,
    },
  }
}

const feedbackSchema = new Schema(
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
      default: null,
    },
    overallRating: {
      type: Number,
      required: [true, 'overallRating is required'],
      min: [1, 'overallRating must be between 1 and 5'],
      max: [5, 'overallRating must be between 1 and 5'],
      validate: {
        validator: Number.isInteger,
        message: 'overallRating must be an integer between 1 and 5',
      },
    },
    foodRating: optionalRatingField('foodRating'),
    serviceRating: optionalRatingField('serviceRating'),
    ambienceRating: optionalRatingField('ambienceRating'),
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'comment cannot exceed 1000 characters'],
      default: '',
    },
    guestName: {
      type: String,
      trim: true,
      maxlength: [100, 'guestName cannot exceed 100 characters'],
      default: '',
    },
    isAnonymous: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
)

feedbackSchema.index(
  { restaurantId: 1, diningSessionId: 1 },
  { unique: true, name: 'unique_feedback_per_session' },
)
feedbackSchema.index(
  { restaurantId: 1, tableId: 1, createdAt: -1 },
  { name: 'idx_feedback_restaurant_table_created' },
)
feedbackSchema.index(
  { restaurantId: 1, overallRating: 1, createdAt: -1 },
  { name: 'idx_feedback_restaurant_rating_created' },
)
feedbackSchema.index(
  { restaurantId: 1, createdAt: -1 },
  { name: 'idx_feedback_restaurant_created' },
)

const Feedback =
  mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema)

export default Feedback
