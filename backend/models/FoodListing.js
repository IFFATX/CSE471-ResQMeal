import mongoose from 'mongoose'

const foodListingSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    donorName: {
      type: String,
      required: true,
      trim: true,
    },

    title: {
      type: String,
      required: [true, 'Food title is required.'],
      trim: true,
    },

    foodType: {
      type: String,
      enum: ['veg', 'non-veg'],
      required: true,
    },

    servings: {
      type: Number,
      required: true,
      min: 1,
    },

    pickupWindow: {
      type: String,
      required: true,
      trim: true,
    },

    expiryTime: {
      type: Date,
      required: true,
    },

    address: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ['available', 'claimed', 'picked_up', 'delivered', 'expired', 'cancelled'],
      default: 'available',
    },

    // GeoJSON Point: coordinates MUST be [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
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

// Geospatial index for fast radius queries
foodListingSchema.index({ location: '2dsphere' })

const FoodListing = mongoose.model('FoodListing', foodListingSchema)

export default FoodListing
