import mongoose from "mongoose";

const deliverySchema = new mongoose.Schema(
  {
    // Links to teammates' features (filled in once they are merged)
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoodListing", // TODO: use the exact model name from Tithi's listing file
      default: null,
    },

    claim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Claim", // TODO: use the exact model name from Shaw's claim file
      default: null,
    },

    // Food information
    foodName: {
      type: String,
      required: true,
      trim: true,
    },

    foodType: {
      type: String,
      enum: ["veg", "non-veg"],
      default: "veg",
    },

    servings: {
      type: Number,
      required: true,
      min: 1,
    },

    quantityKg: {
      type: Number,
      required: true,
      min: 0.1,
    },

    // CO2 savings
    co2AvoidedKg: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Donor, NGO and volunteer
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    ngo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    volunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Pickup and drop-off information
    pickupAddress: {
      type: String,
      required: true,
      trim: true,
    },

    // Area name used to match volunteers' service area, e.g. "Mohakhali"
    pickupArea: {
      type: String,
      trim: true,
      default: "",
    },

    dropoffAddress: {
      type: String,
      trim: true,
      default: "",
    },

    pickupDeadline: {
      type: Date,
      required: true,
    },

    // Delivery progress
    status: {
      type: String,
      enum: ["requested", "assigned", "picked_up", "delivered", "cancelled"],
      default: "requested",
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    // Food safety: what the food is, when it was cooked and how it's stored
    foodCategory: { type: String, trim: true, default: "" },
    cookedAt: { type: Date, default: null },
    storageCondition: {
      type: String,
      enum: ["room", "hot", "cold"],
      default: "room",
    },

    // Live tracking: the volunteer's latest location during an active delivery
    volunteerLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },

    // Map points for the pickup and drop-off addresses (found once, then kept)
    pickupPoint: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },

    dropoffPoint: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },

    // OTP verification (hashes are never sent in responses)
    pickupOtpHash: {
      type: String,
      default: null,
      select: false,
    },

    handoverOtpHash: {
      type: String,
      default: null,
      select: false,
    },

    pickupOtpExpiresAt: {
      type: Date,
      default: null,
    },

    handoverOtpExpiresAt: {
      type: Date,
      default: null,
    },

    // Wrong OTP attempts for the current code
    otpAttempts: {
      type: Number,
      default: 0,
    },

    pickupVerifiedAt: {
      type: Date,
      default: null,
    },

    handoverVerifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const Delivery = mongoose.model("Delivery", deliverySchema);

export default Delivery;
