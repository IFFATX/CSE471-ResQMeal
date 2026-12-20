import mongoose from 'mongoose'

const pushSubscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    userName: {
      type: String,
      trim: true,
      default: '',
    },
    userRole: {
      type: String,
      enum: ['donor', 'ngo', 'volunteer', 'admin', 'guest'],
      default: 'guest',
    },
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
)

const PushSubscription = mongoose.model('PushSubscription', pushSubscriptionSchema)
export default PushSubscription
