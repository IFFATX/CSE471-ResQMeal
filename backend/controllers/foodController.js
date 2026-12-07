import mongoose from "mongoose";
import FoodListing from "../models/FoodListing.js";

// API 1: POST /api/food  -> donor posts a surplus food listing
export const createFoodListing = async (req, res) => {
  try {
    const { foodName, foodType, servings, pickupStart, pickupEnd, expiryTime, description, pickupAddress } =
      req.body;

    if (!foodName || !foodType || !servings || !pickupStart || !pickupEnd || !expiryTime) {
      return res.status(400).json({
        message: "foodName, foodType, servings, pickupStart, pickupEnd and expiryTime are required",
      });
    }

    const type = String(foodType).toLowerCase();
    if (!["veg", "non-veg"].includes(type)) {
      return res.status(400).json({ message: "foodType must be 'veg' or 'non-veg'" });
    }

    const servingCount = Number(servings);
    if (!Number.isInteger(servingCount) || servingCount < 1) {
      return res.status(400).json({ message: "servings must be a whole number of at least 1" });
    }

    const start = new Date(pickupStart);
    const end = new Date(pickupEnd);
    const expiry = new Date(expiryTime);
    if ([start, end, expiry].some((d) => isNaN(d.getTime()))) {
      return res.status(400).json({ message: "Dates must be valid, e.g. 2026-11-20T18:00" });
    }
    if (end <= start) {
      return res.status(400).json({ message: "pickupEnd must be after pickupStart" });
    }
    if (expiry < end) {
      return res.status(400).json({ message: "expiryTime must be on or after pickupEnd" });
    }
    if (expiry <= new Date()) {
      return res.status(400).json({ message: "expiryTime must be in the future" });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "Please upload at least one food photo" });
    }
    const photos = req.files.map((file) => `/uploads/food/${file.filename}`);

    const listing = await FoodListing.create({
      donor: req.user._id,
      donorName: req.user.name,
      foodName,
      foodType: type,
      servings: servingCount,
      pickupStart: start,
      pickupEnd: end,
      expiryTime: expiry,
      photos,
      description,
      pickupAddress,
    });

    res.status(201).json({ message: "Food listing posted successfully", listing });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 2: GET /api/food  -> all available (not expired) listings
export const getAvailableListings = async (req, res) => {
  try {
    const listings = await FoodListing.find({ status: { $in: ["available", "Available"] }, expiryTime: { $gt: new Date() } })
      .populate("donor", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({ count: listings.length, listings });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 3: GET /api/food/my-listings  -> listings posted by the logged-in donor
export const getMyListings = async (req, res) => {
  try {
    const listings = await FoodListing.find({ donor: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({ count: listings.length, listings });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 4: GET /api/food/:id  -> details of one listing
export const getListingById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid listing id" });
    }

    const listing = await FoodListing.findById(req.params.id).populate("donor", "name email");
    if (!listing) {
      return res.status(404).json({ message: "Food listing not found" });
    }

    res.status(200).json({ listing });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
