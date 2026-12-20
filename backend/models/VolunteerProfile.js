import mongoose from 'mongoose'

const volunteerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      trim: true,
      index: true,
    },
    volunteerName: {
      type: String,
      trim: true,
      default: '',
    },
    age: {
      type: Number,
      min: 16,
      max: 100,
    },
    gender: {
      type: String,
      enum: ['', 'Male', 'Female', 'Other', 'Prefer not to say'],
      default: '',
    },
    homeLocation: {
      type: String,
      trim: true,
      default: '',
    },
    serviceArea: {
      type: String,
      required: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      enum: ['Cycle', 'Bike', 'Van', 'Others'],
      required: true,
    },
    availableHours: {
      type: Number,
      min: 0,
      max: 168,
    },
    carryCapacity: {
      type: String,
      trim: true,
      default: '',
    },
    maxTravelDistance: {
      type: String,
      trim: true,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
)

const VolunteerProfile = mongoose.model('VolunteerProfile', volunteerProfileSchema)
export default VolunteerProfile
