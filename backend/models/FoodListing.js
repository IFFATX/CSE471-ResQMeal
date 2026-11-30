import mongoose from "mongoose";

const foodListingSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    foodName: { type: String, required: true, trim: true },
    foodType: { type: String, enum: ["veg", "non-veg"], required: true },
    servings: { type: Number, required: true, min: 1 },
    pickupStart: { type: Date, required: true },
    pickupEnd: { type: Date, required: true },
    expiryTime: { type: Date, required: true },
    photos: [{ type: String }],
    description: { type: String, trim: true, default: "" },
    pickupAddress: { type: String, trim: true, default: "" },

    // Updated later by the claim / delivery features of other modules
    status: {
      type: String,
      enum: ["available", "claimed", "picked_up", "delivered", "expired"],
      default: "available",
    },
    volunteer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const FoodListing = mongoose.model("FoodListing", foodListingSchema);
export default FoodListing;
