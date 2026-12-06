import mongoose from 'mongoose'

const foodListingSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    foodName: {
      type: String,
      trim: true,
    },
    foodCategory: {
      type: String,
      enum: ['Cooked Meal', 'Bakery', 'Vegetarian', 'Packaged Food', 'Produce'],
    },
    donorName: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
    },
    foodType: {
      type: String,
      enum: ['veg', 'non-veg'],
    },
    servings: {
      type: Number,
      min: 1,
    },
    servingsCount: {
      type: Number,
      min: 1,
    },
    quantity: {
      type: String,
      trim: true,
    },
    pickupLocation: {
      type: String,
      trim: true,
    },
    pickupWindow: {
      type: String,
      trim: true,
    },
    pickupDeadline: {
      type: String,
      trim: true,
    },
    expiryTime: {
      type: Date,
    },
    address: {
      type: String,
      trim: true,
    },
    freshnessNote: {
      type: String,
      default: 'Prepared today - Safe to share',
    },
    status: {
      type: String,
      enum: [
        'available',
        'claimed',
        'picked_up',
        'delivered',
        'expired',
        'cancelled',
        'Available',
        'Claimed',
        'Completed',
      ],
      default: 'Available',
    },

    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Location coordinates must be [longitude, latitude].',
        },
      },
    },
  },
  {
    timestamps: true,
  }
)

foodListingSchema.index({ location: '2dsphere' })

const FoodListing = mongoose.model('FoodListing', foodListingSchema)

export default FoodListing
