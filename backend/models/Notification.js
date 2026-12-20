import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipientRole: {
      type: String,
      enum: ['donor', 'ngo', 'admin', 'all'],
      required: true,
      default: 'all',
    },
    recipientName: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: [
        'claim_new',
        'claim_confirmed',
        'claim_rejected',
        'claim_cancelled',
        'smart_match',
        'system_test',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null,
    },
    foodListingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodListing',
      default: null,
    },
    claimReference: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    pushSentCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
)

notificationSchema.index({ recipientUserId: 1, createdAt: -1 })
notificationSchema.index({ recipientRole: 1, createdAt: -1 })

const Notification = mongoose.model('Notification', notificationSchema)
export default Notification
