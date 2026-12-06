import mongoose from 'mongoose'

const foodListingSchema = new mongoose.Schema(
  {
    foodName: {
      type: String,
      required: true,
      trim: true,
    },
    foodCategory: {
      type: String,
      enum: ['Cooked Meal', 'Bakery', 'Vegetarian', 'Packaged Food', 'Produce'],
      required: true,
    },
    donorName: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: String,
      required: true,
      trim: true,
    },
    servingsCount: {
      type: Number,
      required: true,
      default: 40,
    },
    pickupLocation: {
      type: String,
      required: true,
      trim: true,
    },
    pickupDeadline: {
      type: String,
      required: true,
      trim: true,
    },
    freshnessNote: {
      type: String,
      default: 'Prepared today - Safe to share',
    },
    status: {
      type: String,
      enum: ['Available', 'Claimed', 'Completed'],
      default: 'Available',
    },
  },
  {
    timestamps: true,
  }
)

const FoodListing = mongoose.model('FoodListing', foodListingSchema)
export default FoodListing
