import mongoose from 'mongoose'

const ngoProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    organizationName: {
      type: String,
      required: [true, 'Organization name is required.'],
      trim: true,
      maxlength: [150, 'Organization name cannot exceed 150 characters.'],
    },

    address: {
      type: String,
      required: [true, 'Organization address is required.'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters.'],
    },

    peopleServed: {
      type: Number,
      required: [true, 'Number of people served is required.'],
      min: [1, 'Number of people served must be at least 1.'],
    },

    foodPreference: {
      type: String,
      enum: {
        values: ['veg', 'non-veg', 'both'],
        message: 'Food preference must be veg, non-veg, or both.',
      },
      required: [true, 'Food preference is required.'],
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
  },
  {
    timestamps: true,
  }
)

ngoProfileSchema.index({ location: '2dsphere' })

const NgoProfile = mongoose.model('NgoProfile', ngoProfileSchema)

export default NgoProfile
