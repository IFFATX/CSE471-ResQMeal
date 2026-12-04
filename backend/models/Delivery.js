import mongoose from "mongoose";

const deliverySchema = new mongoose.Schema(
  {
    // Food information
    foodName: {
      type: String,
      required: true,
      trim: true,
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

    // Pickup information
    pickupAddress: {
      type: String,
      required: true,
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

    // OTP verification
    pickupOtpHash: {
      type: String,
      default: null,
    },

    handoverOtpHash: {
      type: String,
      default: null,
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
