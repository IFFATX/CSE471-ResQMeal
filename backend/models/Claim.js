import mongoose from 'mongoose'

const claimSchema = new mongoose.Schema(
  {
    foodListingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodListing',
      required: true,
    },
    ngoUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ngoName: {
      type: String,
      required: true,
      trim: true,
    },
    claimReference: {
      type: String,
      required: true,
      unique: true,
    },
    requestedServings: {
      type: Number,
      required: true,
    },
    notes: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Rejected', 'Cancelled'],
      default: 'Pending',
    },
  },
  {
    timestamps: true,
  }
)

const Claim = mongoose.model('Claim', claimSchema)
export default Claim
